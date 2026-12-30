/**
 * Compara lo que quedó en la base con las respuestas correctas.
 *
 *   RONDAS_DB=postgresql://…/comprecio_rondas_test npx tsx scripts/rondas/medir.ts <ronda> [--detalle caso]
 *
 * Del 20 % apartado solo se imprimen totales; el detalle es siempre del 80 % restante.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { plain } from '../../src/lib/tickets/header'
import { CHARGE } from '../../src/lib/tickets/kind'
import { crearAzar } from './azar'
import { API, carpeta, tokenDe, type Salida } from './correr'
import type { RenglonReal, Respuesta } from './generar'

const ronda = Number(process.argv[2])
const detalle = process.argv.includes('--detalle')
    ? process.argv[process.argv.indexOf('--detalle') + 1]
    : null
const dir = carpeta(ronda)
const lee = <T>(nombre: string): T => JSON.parse(readFileSync(path.join(dir, nombre), 'utf8'))
const respuestas = lee<Respuesta[]>('respuestas.json')
const salidas = new Map(lee<Salida[]>('salida.json').map((s) => [s.id, s]))

const base = process.env.RONDAS_DB ?? ''
if (!/^postgresql:\/\/[^/]*@?(localhost|127\.0\.0\.1)(:\d+)?\/\w+_test$/.test(base))
    throw new Error('RONDAS_DB debe ser una base local terminada en _test. No hice nada.')
const psql = process.env.PSQL ?? 'psql'
const consulta = <T>(sql: string): T[] =>
    JSON.parse(
        execFileSync(
            psql,
            [base, '-At', '-c', `SELECT coalesce(json_agg(q), '[]') FROM (${sql}) q`],
            {
                encoding: 'utf8',
                maxBuffer: 1 << 28,
            },
        ),
    )

interface Guardado {
    ticket: string
    item: string
    name: string
    productId: string | null
    quantity: number
    unitPrice: number
    regularPrice: number | null
    total: number
    needsReview: boolean
    storeKey: string | null
    promo: string | null
}
const filas = consulta<Guardado>(`
    SELECT t."clientId" AS ticket, i.id AS item, i.name, i."productId", i.quantity, i."unitPrice",
        i."regularPrice", i.total, i."needsReview", t."storeKey",
        to_jsonb(i)->>'promo' AS promo
    FROM "TicketItem" i JOIN "Ticket" t ON t.id = i."ticketId"
    WHERE t."clientId" LIKE 'r${ronda}-%' ORDER BY i.id`)
const enBase = Map.groupBy(filas, (f) => f.ticket)
const ticketsEnBase = new Set(
    consulta<{ id: string }>(
        `SELECT "clientId" AS id FROM "Ticket" WHERE "clientId" LIKE 'r${ronda}-%'`,
    ).map((t) => t.id),
)

const simple = (s: string) =>
    s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/0/g, 'O')
        .replace(/5/g, 'S')
        .replace(/[^A-Z0-9]/g, '')
function parecido(a: string, b: string) {
    const [x, y] = [simple(a).slice(0, 80), simple(b).slice(0, 80)]
    if (x === y) return 1
    let fila = Array.from({ length: y.length + 1 }, (_, i) => i)
    for (let i = 1; i <= x.length; i++) {
        const otra = [i]
        for (let j = 1; j <= y.length; j++)
            otra[j] = Math.min(
                otra[j - 1] + 1,
                fila[j] + 1,
                fila[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1),
            )
        fila = otra
    }
    return 1 - fila[y.length] / Math.max(x.length, y.length, 1)
}
const igual = (a: number | null, b: number | null) =>
    a === null || b === null ? a === b : Math.abs(a - b) < 0.0051

/** Empareja cada renglón guardado con el real que más se le parece. */
function empareja(guardados: Guardado[], reales: RenglonReal[]) {
    const pares = guardados
        .flatMap((g) =>
            reales.map((r) => ({
                g,
                r,
                // «CC S/A» no se parece en letras: el importe y el orden también cuentan.
                nota: parecido(g.name, r.texto) + (igual(g.total, r.importe) ? 0.5 : 0),
            })),
        )
        .filter((p) => p.nota >= 0.6)
        .sort((a, b) => b.nota - a.nota)
    const usados = new Set<unknown>()
    const hechos = new Map<Guardado, RenglonReal>()
    for (const { g, r } of pares) {
        if (usados.has(g) || usados.has(r)) continue
        usados.add(g).add(r)
        hechos.set(g, r)
    }
    return hechos
}

interface Fila {
    g: Guardado
    real: RenglonReal | null
    respuesta: Respuesta
    /** Es uno de los cargos o datos que no son productos. */
    ajeno: boolean
}
const todas: Fila[] = respuestas.flatMap((respuesta) => {
    const guardados = enBase.get(respuesta.id) ?? []
    const pares = empareja(guardados, respuesta.renglones)
    return guardados.map((g) => {
        const real = pares.get(g) ?? null
        const ajeno = !real && respuesta.ajenos.some((a) => parecido(a, g.name) > 0.7)
        return { g, real, respuesta, ajeno }
    })
})
/** Lo que ven los demás: con producto y sin dudas. */
const publicas = todas.filter((f) => f.g.productId && !f.g.needsReview)

/** El producto real de cada ficha: el que más se repite en ella. */
const dueño = new Map<string, string>()
for (const [id, lista] of Map.groupBy(
    publicas.filter((f) => f.real),
    (f) => f.g.productId!,
)) {
    const votos = [...Map.groupBy(lista, (f) => f.real!.producto)].sort(
        (a, b) => b[1].length - a[1].length,
    )
    dueño.set(id, votos[0][0])
}
/** La ficha principal de cada producto real. */
const ficha = new Map<string, string>()
for (const [producto, lista] of Map.groupBy(
    publicas.filter((f) => f.real),
    (f) => f.real!.producto,
)) {
    const votos = [...Map.groupBy(lista, (f) => f.g.productId!)].sort(
        (a, b) => b[1].length - a[1].length,
    )
    ficha.set(producto, votos[0][0])
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 10000) / 100 : 100)

/** Cómo guarda la app cada condición impresa. */
const CONDICION: Record<string, string> = {
    '2X1': '2x1',
    '3X2': '3x2',
    '4X3': '4x3',
    '2DO A MITAD': 'segundo',
    'PRECIO SOCIO': 'socio',
    MAYOREO: 'mayoreo',
    COMBO: 'combo',
}

/** Un cargo impreso en el papel (redondeo, bolsa) que la app anotó aparte y no publica. */
const cargo = (i: { name: string; needsReview: boolean }) =>
    i.needsReview && CHARGE.test(plain(i.name))
const leidoBien = (r: Respuesta, s: Salida) => {
    const importes = (lista: number[]) => lista.toSorted((a, b) => a - b).join()
    return (
        igual(s.resultado!.total, r.total) &&
        importes(s.resultado!.items.filter((i) => !cargo(i)).map((i) => i.total)) ===
            importes(r.renglones.map((i) => i.importe))
    )
}

function metricas(incluye: (r: Respuesta) => boolean) {
    const rs = respuestas.filter((r) => incluye(r) && salidas.has(r.id))
    const pub = publicas.filter((f) => incluye(f.respuesta))
    const conReal = pub.filter((f) => f.real)
    // Una ficha con un solo renglón no unió nada.
    const tamaño = Map.groupBy(publicas, (f) => f.g.productId!)
    const unidas = conReal.filter((f) => tamaño.get(f.g.productId!)!.length > 1)
    const buenas = unidas.filter((f) => dueño.get(f.g.productId!) === f.real!.producto)
    const legibles = conReal.filter((f) => f.respuesta.legible)
    const precios = legibles.filter((f) => igual(f.g.unitPrice, f.real!.precio))
    const descuadres = rs.filter((r) => r.descuadre)
    const avisados = descuadres.filter((r) => {
        const s = salidas.get(r.id)!
        return s.final !== 'guardado' || (!s.resultado!.totalMatches && s.avisos > 0)
    })
    const parciales = rs.filter((r) => {
        const s = salidas.get(r.id)!
        const n = enBase.get(r.id)?.length ?? 0
        return s.final === 'guardado' ? n !== s.resultado!.items.length : ticketsEnBase.has(r.id)
    })
    const copias = rs.filter(
        (r) =>
            r.copiaDe &&
            r.caso !== 'J-otro-telefono' &&
            salidas.get(r.copiaDe)?.final === 'guardado',
    )
    const promos = conReal.filter((f) => f.real!.condicion)
    // Una promoción leída espera la revisión de la persona: se mide también antes de publicarse.
    const conCondicion = todas.filter(
        (f) => incluye(f.respuesta) && f.g.regularPrice && CONDICION[f.real?.condicion ?? ''],
    )
    return {
        tickets: rs.length,
        caidas: rs.filter((r) => salidas.get(r.id)!.final === 'caida').length,
        guardadosParciales: parciales.length,
        cargosPublicados: pub.filter((f) => f.ajeno).length,
        inventadosPublicados: pub.filter((f) => !f.real && !f.ajeno).length,
        unionesCorrectas: pct(buenas.length, unidas.length),
        unionesMalas: unidas.length - buenas.length,
        sinUnir: pct(
            conReal.filter((f) => ficha.get(f.real!.producto) !== f.g.productId).length,
            conReal.length,
        ),
        preciosCorrectos: pct(precios.length, legibles.length),
        preciosMalos: legibles.length - precios.length,
        /** También los tickets ilegibles o con el precio del vecino, que la meta no cuenta. */
        preciosCorrectosEnTodo: pct(
            conReal.filter((f) => igual(f.g.unitPrice, f.real!.precio)).length,
            conReal.length,
        ),
        preciosMalosEnTodo: conReal.filter((f) => !igual(f.g.unitPrice, f.real!.precio)).length,
        renglonesPublicados: pct(
            conReal.length,
            rs.reduce((s, r) => s + r.renglones.length, 0),
        ),
        descuadresDetectados: pct(avisados.length, descuadres.length),
        descuadres: descuadres.length,
        /** Sin aviso y con algún número mal. Los demás sin aviso se leyeron bien pese al daño. */
        descuadresMalosSinAviso: descuadres.filter(
            (r) => !avisados.includes(r) && !leidoBien(r, salidas.get(r.id)!),
        ).length,
        repetidosContados: copias.filter((r) => salidas.get(r.id)!.final === 'guardado').length,
        repetidos: copias.length,
        promosComoNormal: promos.filter((f) => !(f.g.regularPrice! > f.g.unitPrice)).length,
        promos: promos.length,
        condicionCorrecta: pct(
            conCondicion.filter((f) => f.g.promo === CONDICION[f.real!.condicion!]).length,
            conCondicion.length,
        ),
        tiendaCorrecta: pct(
            rs.filter(
                (r) =>
                    r.tienda &&
                    salidas.get(r.id)!.resultado &&
                    parecido(salidas.get(r.id)!.resultado!.store ?? '', r.tienda) > 0.8,
            ).length,
            rs.filter((r) => r.tienda && salidas.get(r.id)!.resultado).length,
        ),
        fechaCorrecta: pct(
            rs.filter(
                (r) =>
                    salidas.get(r.id)!.resultado && salidas.get(r.id)!.resultado!.date === r.fecha,
            ).length,
            rs.filter((r) => salidas.get(r.id)!.resultado).length,
        ),
    }
}

async function busquedas() {
    const azar = crearAzar(ronda)
    const textos = [...new Set(todas.map((f) => f.g.name))]
    const tiempos: number[] = []
    for (let i = 0; i < 300; i++) {
        const nombre = azar.elige(textos).slice(0, 60)
        const q = azar.elige([
            nombre,
            nombre.split(' ')[0],
            nombre.slice(0, 4),
            nombre.split(' ').slice(0, 2).join(' '),
            nombre.replace(/[AEIO]/, ''),
        ])
        const inicio = performance.now()
        const r = await fetch(`${API}/products/search?q=${encodeURIComponent(q || 'leche')}`, {
            headers: { 'x-forwarded-for': `10.8.0.${i % 200}` },
        })
        await r.text()
        if (r.status >= 500) throw new Error(`búsqueda ${r.status}: ${q}`)
        tiempos.push(performance.now() - inicio)
    }
    tiempos.sort((a, b) => a - b)
    return {
        p50: Math.round(tiempos[150]),
        p95: Math.round(tiempos[285]),
        max: Math.round(tiempos[299]),
    }
}

const resumen = {
    apartado: metricas((r) => r.apartado),
    abierto: metricas((r) => !r.apartado),
    busqueda: await busquedas(),
}
writeFileSync(
    path.join(dir, `medida-${process.env.ETIQUETA ?? 'ultima'}.json`),
    JSON.stringify(resumen, null, 2),
)
console.table({ apartado: resumen.apartado, abierto: resumen.abierto })
console.log('búsqueda ms', resumen.busqueda)

// Detalle por caso: solo de lo abierto.
const abiertas = respuestas.filter((r) => !r.apartado && salidas.has(r.id))
if (!detalle) {
    const tabla = [...Map.groupBy(abiertas, (r) => r.caso)].map(([caso, rs]) => {
        const ids = new Set(rs.map((r) => r.id))
        const pub = publicas.filter((f) => ids.has(f.respuesta.id))
        const finales = Object.entries(Object.groupBy(rs, (r) => salidas.get(r.id)!.final)).map(
            ([k, v]) => `${k}:${v!.length}`,
        )
        return {
            caso,
            n: rs.length,
            finales: finales.join(' '),
            avisa: rs.filter(
                (r) => salidas.get(r.id)!.avisos > 0 || salidas.get(r.id)!.final !== 'guardado',
            ).length,
            falsos: pub.filter((f) => !f.real).length,
            precioMal: pub.filter((f) => f.real && !igual(f.g.unitPrice, f.real.precio)).length,
            unionMal: pub.filter((f) => f.real && dueño.get(f.g.productId!) !== f.real.producto)
                .length,
        }
    })
    console.table(tabla.sort((a, b) => a.caso.localeCompare(b.caso)))
} else if (detalle === 'uniones') {
    for (const [id, lista] of Map.groupBy(
        publicas.filter((f) => f.real && !f.respuesta.apartado),
        (f) => f.g.productId!,
    )) {
        const reales = [...new Set(lista.map((f) => f.real!.producto))]
        if (reales.length > 1)
            console.log(
                id.slice(-5),
                reales.join('  ≠  '),
                '<=',
                [...new Set(lista.map((f) => f.g.name))].join(' / '),
            )
    }
} else if (detalle === 'separados') {
    for (const [p, lista] of [
        ...Map.groupBy(
            publicas.filter((f) => f.real && f.real.clase !== 'pobre' && !f.respuesta.apartado),
            (f) => f.real!.producto,
        ),
    ]) {
        const grupos = [...Map.groupBy(lista, (f) => f.g.productId!).values()]
        if (grupos.length > 1)
            console.log(
                p,
                '=>',
                grupos.map((g) => [...new Set(g.map((f) => f.g.name))].join(' / ')).join('  ||  '),
            )
    }
} else {
    for (const r of abiertas.filter((r) => r.caso === detalle).slice(0, 6)) {
        const s = salidas.get(r.id)!
        console.log(
            `\n${r.id} ${s.final} ${s.detalle ?? ''} avisos=${s.avisos} total=${s.resultado?.total}/${r.total} fecha=${s.resultado?.date}/${r.fecha} tienda=${s.resultado?.store}/${r.tienda}`,
        )
        for (const f of todas.filter((f) => f.respuesta === r))
            if (!f.real || f.g.needsReview || !igual(f.g.unitPrice, f.real.precio))
                console.log(
                    `  ${f.g.needsReview ? 'duda' : 'PUBL'} "${f.g.name}" ${f.g.quantity}x${f.g.unitPrice}=${f.g.total} (${f.g.regularPrice}) | real ${f.real ? `"${f.real.texto}" ${f.real.cantidad}x${f.real.precio}=${f.real.importe}` : f.ajeno ? 'AJENO' : 'INVENTADO'}`,
                )
    }
}
void tokenDe
