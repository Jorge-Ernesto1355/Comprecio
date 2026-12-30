/**
 * Pasa los tickets de una ronda por la app: lectura de las cajas, borrador, reglas de guardado,
 * aviso de repetido y la API real por HTTP. No abre las respuestas.
 *
 *   npx tsx scripts/rondas/correr.ts <ronda> [normales|sucios|todo]
 *
 * La API de pruebas debe correr con COMPRECIO_ENV=development para que cada teléfono simulado
 * tenga su propia IP (X-Forwarded-For): así se respeta el límite por IP en vez de quitarlo.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { toDraft, findProblem, toResult } from '../../src/lib/tickets/draft'
import { findRepeated } from '../../src/lib/tickets/duplicate'
import { hasItemProblem } from '../../src/lib/tickets/problems'
import { parseBoxes, type TextBox } from '../../src/lib/tickets/parse'
import { isTicket } from '../../src/lib/tickets/read'
import type { SavedTicket } from '../../src/lib/tickets/storage'
import { generar, type Entrada, type Linea } from './generar'

export const API = process.env.RONDAS_API ?? 'http://localhost:4100/api/v1'
if (!['localhost', '127.0.0.1'].includes(new URL(API).hostname))
    throw new Error('Las rondas solo corren contra una API local. No hice nada.')

export const carpeta = (ronda: number) =>
    path.join(import.meta.dirname, '../../.rondas', `ronda-${ronda}`)

/** Token ficticio; `quitar` del backend usa la misma cuenta para borrar solo estos teléfonos. */
export const tokenDe = (usuario: number) =>
    createHash('sha256').update(`comprecio-rondas:usuario-${usuario}`).digest('base64url')
/** Cada ronda, otra red: en la vida real no llegan meses de tickets en el mismo minuto. */
export const ipDe = (usuario: number, ronda: number) => `10.9.${ronda}.${usuario & 255}`

/** Renglones del papel a cajas del lector, con un poco de inclinación y temblor. */
export function cajas(lineas: Linea[], semilla = 0): TextBox[] {
    const pendiente = ((semilla % 5) - 2) * 0.004
    return lineas.flatMap((linea, fila) =>
        linea.map(([x, text], i) => ({
            text,
            confidence: 0.97,
            box: {
                x,
                y: 100 + fila * 60 + pendiente * x + (((semilla + fila * 7 + i * 3) % 5) - 2),
                width: Math.max(text.length, 1) * 18,
                height: 40,
            },
        })),
    )
}

export type Final =
    'guardado' | 'bloqueado' | 'repetido' | 'no-ticket' | 'otra-moneda' | 'api-rechaza' | 'caida'
export interface Salida {
    id: string
    usuario: number
    final: Final
    detalle?: string
    /** Lo que quedó tras leer y revisar, como se mandó. */
    resultado?: ReturnType<typeof toResult>
    /** Alguna duda se mostró a la persona. */
    avisos: number
    guardadoId?: string
}

async function procesa(entrada: Entrada, guardados: Map<number, SavedTicket[]>): Promise<Salida> {
    const { id, usuario } = entrada
    const base = { id, usuario, avisos: 0 }
    try {
        const lectura = parseBoxes(cajas(entrada.lineas, Number(id.slice(-4))))
        if (!isTicket(lectura)) return { ...base, final: 'no-ticket' }
        if (lectura.foreign) return { ...base, final: 'otra-moneda' }
        const borrador = toDraft(lectura.ticket, lectura.ticket, lectura)
        const avisos =
            borrador.items.filter((i) => i.needsReview || hasItemProblem(i, borrador)).length +
            Number(borrador.unmatched)
        const falta = findProblem(borrador)
        const resultado = toResult(borrador)
        if (falta) return { ...base, avisos, final: 'bloqueado', detalle: falta.message, resultado }
        const mios = guardados.get(usuario) ?? []
        if (findRepeated(resultado, mios)) return { ...base, avisos, final: 'repetido', resultado }
        // La persona con prisa guarda todo sin corregir: es el peor caso para los demás.
        const { store, date, total, items } = resultado
        const respuesta = await fetch(`${API}/tickets`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'x-device-token': tokenDe(usuario),
                'x-forwarded-for': ipDe(usuario, Number(id[1])),
            },
            body: JSON.stringify({
                clientId: id,
                savedAt: entrada.savedAt,
                store,
                date,
                total,
                items,
            }),
        })
        const cuerpo = await respuesta.json()
        if (respuesta.status >= 500)
            return { ...base, avisos, final: 'caida', detalle: JSON.stringify(cuerpo) }
        if (!respuesta.ok)
            return {
                ...base,
                avisos,
                final: 'api-rechaza',
                detalle: `${respuesta.status} ${JSON.stringify(cuerpo).slice(0, 200)}`,
                resultado,
            }
        guardados.set(usuario, [...mios, { ...resultado, id, savedAt: entrada.savedAt }])
        return { ...base, avisos, final: 'guardado', resultado }
    } catch (error) {
        return { ...base, final: 'caida', detalle: String((error as Error).stack).slice(0, 500) }
    }
}

async function main() {
    const ronda = Number(process.argv[2])
    const grupo = process.argv[3] ?? 'todo'
    if (!ronda || !['normales', 'sucios', 'todo'].includes(grupo))
        throw new Error('Uso: npx tsx scripts/rondas/correr.ts <ronda> [normales|sucios|todo]')
    const { entradas, respuestas, variantes } = generar(ronda)
    const dir = carpeta(ronda)
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, 'entrada.json'), JSON.stringify(entradas))
    writeFileSync(path.join(dir, 'respuestas.json'), JSON.stringify(respuestas))
    // Solo para elegir qué cargar; el contenido de la respuesta no entra al proceso.
    const normales = new Set(respuestas.filter((r) => r.grupo === 'normal').map((r) => r.id))
    const elegidas = entradas.filter(
        ({ id }) => grupo === 'todo' || normales.has(id) === (grupo === 'normales'),
    )

    const guardados = new Map<number, SavedTicket[]>()
    const salidas: Salida[] = []
    // Cada teléfono va en orden; varios teléfonos a la vez.
    const porUsuario = [...Map.groupBy(elegidas, (e) => e.usuario).values()]
    const inicio = Date.now()
    await Promise.all(
        Array.from({ length: 12 }, async () => {
            for (let lista = porUsuario.pop(); lista; lista = porUsuario.pop())
                for (const entrada of lista) salidas.push(await procesa(entrada, guardados))
        }),
    )
    salidas.sort((a, b) => a.id.localeCompare(b.id))
    writeFileSync(path.join(dir, 'salida.json'), JSON.stringify(salidas))
    const cuenta = Object.fromEntries(
        [...Map.groupBy(salidas, (s) => s.final)].map(([k, v]) => [k, v.length]),
    )
    const renglones = respuestas.reduce((s, r) => s + r.renglones.length, 0)
    console.log(
        `Ronda ${ronda}: ${elegidas.length} tickets, ${renglones} renglones, ${variantes} nombres, ${((Date.now() - inicio) / 1000).toFixed(1)} s`,
    )
    console.log(cuenta)
}

if (process.argv[1]?.endsWith('correr.ts')) await main()
