/**
 * Convierte tickets de una ronda en fotos con defectos y las lee con el escáner real (local, sin
 * costo). Máximo 60 por ronda; cada lectura se guarda para no repetirla.
 *
 *   npx tsx scripts/rondas/imagenes.ts <ronda> [--otra-vez]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { joinReadings } from '../../src/lib/tickets/join'
import { isTicket } from '../../src/lib/tickets/read'
import type { Reading } from '../../src/lib/tickets/parse'
import { readTicketFile } from '../scan-ticket-node'
import { crearAzar, type Azar } from './azar'
import { generar, type Linea, type Respuesta } from './generar'

const FONDO = { r: 96, g: 84, b: 74 }
const ANCHO = 1300
const ALTO_LINEA = 46

const escapa = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

export function papel(lineas: Linea[], tinta = '#222'): Promise<Buffer> {
    const alto = 160 + lineas.length * ALTO_LINEA
    const textos = lineas.flatMap((linea, i) =>
        linea.map(
            ([x, texto]) =>
                `<text x="${x}" y="${110 + i * ALTO_LINEA}" xml:space="preserve">${escapa(texto)}</text>`,
        ),
    )
    return sharp(
        Buffer.from(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${alto}"><rect width="100%" height="100%" fill="#f4f2ec"/><g font-family="Menlo, Courier New, monospace" font-size="30" fill="${tinta}">${textos.join('')}</g></svg>`,
        ),
    )
        .png()
        .toBuffer()
}

export const enMesa = (foto: Buffer, margen = 90) =>
    sharp(foto)
        .extend({ top: margen, bottom: margen, left: margen, right: margen, background: FONDO })
        .png()
        .toBuffer()

async function encima(foto: Buffer, dibujo: (w: number, h: number) => string) {
    const { width, height } = await sharp(foto).metadata()
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${dibujo(width!, height!)}</svg>`
    return sharp(foto)
        .composite([{ input: Buffer.from(svg) }])
        .png()
        .toBuffer()
}

type Defecto = (lineas: Linea[], azar: Azar, otras: Linea[]) => Promise<Buffer>
/** El ticket en dos fotos: la segunda repite unos renglones de la primera. */
const EN_DOS = 'en-dos-fotos'
async function enDosFotos(lineas: Linea[]) {
    const corte = Math.ceil(lineas.length * 0.6)
    const partes = [lineas.slice(0, corte), lineas.slice(Math.max(corte - 4, 0))]
    return Promise.all(partes.map(async (parte) => enMesa(await papel(parte))))
}
const DEFECTOS: Record<string, { hace: Defecto; leer: 'bien' | 'avisar' | 'rechazar' }> = {
    limpia: { leer: 'bien', hace: async (l) => enMesa(await papel(l)) },
    inclinada: {
        leer: 'bien',
        hace: async (l, azar) =>
            sharp(await enMesa(await papel(l)))
                .rotate(azar.numero() < 0.5 ? 3 : -3, { background: FONDO })
                .png()
                .toBuffer(),
    },
    oscura: {
        leer: 'bien',
        hace: async (l) =>
            sharp(await enMesa(await papel(l)))
                .linear(0.35, 0)
                .png()
                .toBuffer(),
    },
    desvanecida: { leer: 'bien', hace: async (l) => enMesa(await papel(l, '#a9a6a0')) },
    borrosa: {
        leer: 'avisar',
        hace: async (l) =>
            sharp(await enMesa(await papel(l)))
                .blur(3.2)
                .png()
                .toBuffer(),
    },
    reflejo: {
        leer: 'avisar',
        hace: async (l) =>
            encima(
                await enMesa(await papel(l)),
                (w, h) =>
                    `<defs><radialGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><ellipse cx="${w * 0.72}" cy="${h * 0.45}" rx="${w * 0.28}" ry="${h * 0.12}" fill="url(#g)"/>`,
            ),
    },
    arrugada: {
        leer: 'avisar',
        hace: async (l) =>
            encima(await enMesa(await papel(l)), (w, h) =>
                [0.2, 0.42, 0.63, 0.81]
                    .map(
                        (y, i) =>
                            `<path d="M0 ${h * y} L${w} ${h * (y + (i % 2 ? 0.03 : -0.03))}" stroke="#000" stroke-opacity="0.28" stroke-width="${9 + i * 3}"/>`,
                    )
                    .join(''),
            ),
    },
    'girada-90': {
        leer: 'avisar',
        hace: async (l) =>
            sharp(await enMesa(await papel(l)))
                .rotate(90)
                .png()
                .toBuffer(),
    },
    'de-cabeza': {
        leer: 'avisar',
        hace: async (l) =>
            sharp(await enMesa(await papel(l)))
                .rotate(180)
                .png()
                .toBuffer(),
    },
    'cortada-derecha': {
        leer: 'avisar',
        hace: async (l) => {
            const foto = await papel(l)
            const { height } = await sharp(foto).metadata()
            return sharp(foto)
                .extract({ left: 0, top: 0, width: 1050, height: height! })
                .png()
                .toBuffer()
        },
    },
    'cortada-abajo': {
        leer: 'avisar',
        hace: async (l) => enMesa(await papel(l.slice(0, Math.ceil(l.length * 0.6)))),
    },
    'dos-tickets': {
        leer: 'bien',
        hace: async (l, _, otras) => {
            const [a, b] = await Promise.all([papel(l), papel(otras)])
            const [ma, mb] = await Promise.all([sharp(a).metadata(), sharp(b).metadata()])
            return sharp({
                create: {
                    width: ANCHO * 2 + 200,
                    height: Math.max(ma.height!, mb.height!) + 100,
                    channels: 3,
                    background: FONDO,
                },
            })
                .composite([
                    { input: a, left: 50, top: 50 },
                    { input: b, left: ANCHO + 150, top: 50 },
                ])
                .png()
                .toBuffer()
        },
    },
    'no-es-ticket': {
        leer: 'rechazar',
        hace: async (_, azar) =>
            papel(
                [
                    ['LISTA DE PENDIENTES', 'LLAMAR AL PLOMERO', 'REGAR LAS PLANTAS'],
                    ['BIENVENIDOS', 'HORARIO DE 9 A 18', 'PROHIBIDO FUMAR'],
                ][Math.floor(azar.numero() * 2)].map((t): Linea => [[200, t]]),
            ),
    },
    'sin-texto': {
        leer: 'rechazar',
        hace: async () =>
            sharp({ create: { width: 1200, height: 1600, channels: 3, background: FONDO } })
                .png()
                .toBuffer(),
    },
}

interface Lectura {
    id: string
    /** El otro ticket de la misma foto. */
    otra?: string
    defecto: string
    ms: number
    esTicket: boolean
    lectura: Reading | null
    error?: string
}

const igual = (a: number | null, b: number | null) =>
    a === null || b === null ? a === b : Math.abs(a - b) < 0.0051

function compara(r: Respuesta, { lectura, esTicket }: Pick<Lectura, 'lectura' | 'esTicket'>) {
    const items = esTicket ? (lectura?.ticket.items ?? []) : []
    const libres = [...items]
    let buenos = 0
    for (const real of r.renglones) {
        const i = libres.findIndex(
            (x) =>
                igual(x.total, real.importe) &&
                igual(x.unitPrice, real.precio) &&
                igual(x.quantity, real.cantidad),
        )
        if (i >= 0) {
            buenos++
            libres.splice(i, 1)
        }
    }
    return {
        renglones: r.renglones.length,
        buenos,
        /** Lo más grave: un número mal leído que se publicaría sin aviso. */
        malosSinAviso: libres.filter((x) => !x.needsReview).length,
        total: esTicket && igual(lectura?.ticket.total ?? null, r.total),
        avisa: !esTicket || !lectura!.ticket.totalMatches || items.some((x) => x.needsReview),
    }
}

async function main() {
    const ronda = Number(process.argv[2])
    if (!ronda) throw new Error('Uso: npx tsx scripts/rondas/imagenes.ts <ronda> [--otra-vez]')
    const dir = path.join(import.meta.dirname, '../../.rondas', `ronda-${ronda}`, 'fotos')
    mkdirSync(dir, { recursive: true })
    const guardadas = path.join(dir, 'lecturas.json')
    const previas: Lectura[] =
        existsSync(guardadas) && !process.argv.includes('--otra-vez')
            ? JSON.parse(readFileSync(guardadas, 'utf8'))
            : []

    const { entradas, respuestas } = generar(ronda)
    const real = new Map(respuestas.map((r) => [r.id, r]))
    const normales = entradas.filter((e) => real.get(e.id)!.grupo === 'normal')
    const azar = crearAzar(ronda * 31)
    const nombres = Object.keys(DEFECTOS)
    const una = (defecto: string) => ({
        defecto,
        entrada: normales[Math.floor(azar.numero() * normales.length)],
        otra: normales[Math.floor(azar.numero() * normales.length)],
    })
    const fotos = Array.from({ length: 56 }, (_, i) => una(nombres[i % nombres.length]))
    for (let i = 0; i < 4; i++) fotos.push(una(EN_DOS))

    const lecturas: Lectura[] = []
    for (const [i, { defecto, entrada, otra }] of fotos.entries()) {
        const archivo = path.join(dir, `${String(i).padStart(2, '0')}-${defecto}.jpg`)
        const previa = previas.find((p) => p.id === `${i}-${entrada.id}` && p.defecto === defecto)
        if (previa) {
            lecturas.push(previa)
            continue
        }
        const partes =
            defecto === EN_DOS
                ? await enDosFotos(entrada.lineas)
                : [await DEFECTOS[defecto].hace(entrada.lineas, azar, otra.lineas)]
        const archivos = partes.map((_, n) => (n ? archivo.replace('.jpg', '-b.jpg') : archivo))
        for (const [n, foto] of partes.entries())
            await sharp(foto).jpeg({ quality: 82 }).toFile(archivos[n])
        const inicio = Date.now()
        const base = {
            id: `${i}-${entrada.id}`,
            defecto,
            ...(defecto === 'dos-tickets' && { otra: otra.id }),
        }
        try {
            const leidas: Reading[] = []
            for (const nombre of archivos) leidas.push(await readTicketFile(nombre))
            const lectura = leidas.reduce(joinReadings)
            lecturas.push({
                ...base,
                ms: Date.now() - inicio,
                esTicket: isTicket(lectura),
                lectura,
            })
        } catch (error) {
            lecturas.push({
                ...base,
                ms: Date.now() - inicio,
                esTicket: false,
                lectura: null,
                error: String(error),
            })
        }
    }
    writeFileSync(guardadas, JSON.stringify(lecturas))

    const tabla = [...nombres, EN_DOS].map((defecto) => {
        const suyas = lecturas.filter((l) => l.defecto === defecto)
        const datos = suyas.flatMap((l) => {
            const primero = compara(real.get(l.id.slice(l.id.indexOf('-') + 1))!, l)
            const segunda = l.lectura?.next ?? null
            return l.otra
                ? [
                      primero,
                      compara(real.get(l.otra)!, { lectura: segunda, esTicket: segunda !== null }),
                  ]
                : [primero]
        })
        const suma = (f: (d: (typeof datos)[number]) => number) =>
            datos.reduce((s, d) => s + f(d), 0)
        const leer = defecto === EN_DOS ? 'bien' : DEFECTOS[defecto].leer
        return {
            defecto,
            fotos: suyas.length,
            espera: leer,
            tickets: suyas.filter((l) => l.esTicket).length,
            renglones:
                leer === 'rechazar' ? '-' : `${suma((d) => d.buenos)}/${suma((d) => d.renglones)}`,
            totales: suma((d) => Number(d.total)),
            avisa: suma((d) => Number(d.avisa)),
            malosSinAviso: leer === 'rechazar' ? 0 : suma((d) => d.malosSinAviso),
            errores: suyas.filter((l) => l.error).length,
            segundos: (suyas.reduce((s, l) => s + l.ms, 0) / suyas.length / 1000).toFixed(1),
        }
    })
    console.table(tabla)
}

if (process.argv[1]?.endsWith('imagenes.ts')) {
    await main()
    process.exit(0)
}
