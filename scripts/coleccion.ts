/** La colección de referencia: tickets reales sin datos personales y su respuesta correcta. */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parseBoxes, parseMoney, toRows, type TextBox } from '../src/lib/tickets/parse'
import { distance, simplify } from '../src/lib/tickets/learning'

export const folder = path.join(import.meta.dirname, '../tests/tickets/coleccion')
/** `ajuste`: se vieron al programar. `medida`: solo dicen qué tal lee; no se ajusta con ellos. */
export const SETS = ['ajuste', 'medida'] as const
export type SetName = (typeof SETS)[number]

export interface Case {
    /** La cadena, o «sin nombre» si el ticket no la dice. */
    chain: string
    /** Con qué lector se sacaron las cajas: si cambia, hay que volver a leer las fotos. */
    model: string
    expected: {
        store: string | null
        date: string | null
        total: number
        /** nombre, cantidad, precio, precio normal, importe */
        items: [string, number, number, number | null, number][]
    }
    boxes: TextBox[]
}

export const load = (set: SetName) =>
    readdirSync(path.join(folder, set))
        .filter((file) => file.endsWith('.json'))
        .sort()
        .map((file) => ({
            id: file.slice(0, -5),
            ...(JSON.parse(readFileSync(path.join(folder, set, file), 'utf8')) as Case),
        }))

/** La versión instalada del lector y el modelo que usa la app. */
export function currentModel() {
    const { dependencies } = JSON.parse(
        readFileSync(path.join(import.meta.dirname, '../package.json'), 'utf8'),
    )
    return `ppu-paddle-ocr ${dependencies['ppu-paddle-ocr']} V6_SMALL`
}

export const FIELDS = [
    'tienda',
    'fecha',
    'producto',
    'cantidad',
    'precio',
    'descuento',
    'total',
] as const
export type Score = Record<(typeof FIELDS)[number], { right: number; of: number }>

const near = (a: string, b: string) => {
    const [x, y] = [simplify(a), simplify(b)]
    return 1 - distance(x, y) / Math.max(x.length, y.length, 1)
}
const same = (a: number | null, b: number | null) =>
    a === null || b === null ? a === b : Math.abs(a - b) < 0.0051

/** Aciertos por campo. Un producto que falta falla en todos los suyos. */
export function grade({ boxes, expected }: Case): Score {
    const { ticket } = parseBoxes(boxes)
    const score = Object.fromEntries(FIELDS.map((f) => [f, { right: 0, of: 0 }])) as Score
    const check = (field: keyof Score, ok: boolean) => {
        score[field].of++
        if (ok) score[field].right++
    }
    check(
        'tienda',
        expected.store === null
            ? ticket.store === null
            : simplify(ticket.store ?? '').includes(simplify(expected.store)),
    )
    check('fecha', ticket.date === expected.date)
    check('total', same(ticket.total, expected.total))
    const left = [...ticket.items]
    for (const [name, quantity, price, regular, total] of expected.items) {
        // Se empareja por importe: es lo que nunca se repite por casualidad con otro nombre.
        const pairs = left.filter((item) => same(item.total, total))
        const found = pairs.toSorted((a, b) => near(b.name, name) - near(a.name, name))[0]
        if (found) left.splice(left.indexOf(found), 1)
        check('producto', !!found && near(found.name, name) >= 0.8)
        check('cantidad', !!found && same(found.quantity, quantity))
        check('precio', !!found && same(found.unitPrice, price))
        check('descuento', !!found && same(found.regularPrice, regular))
    }
    return score
}

export function add(scores: Score[]): Score {
    return Object.fromEntries(
        FIELDS.map((f) => [
            f,
            {
                right: scores.reduce((sum, s) => sum + s[f].right, 0),
                of: scores.reduce((sum, s) => sum + s[f].of, 0),
            },
        ]),
    ) as Score
}

const PERSONAL =
    /CAJER|CLIENTE|ATEND|TARJ|CUENTA|AUTORIZ|\bTEL|NOMBRE|SOCIO|MEMBRESIA|HTTP|WWW|@|# ?WC|TICKET|FOLIO|CONCU/i
const FOOTER = /T[O0]TA[L1I]|IVA|IEPS|AH[O0]?RR?|RECIBIDO|CAMBIO|PAGO|EFECTIVO|ARTIC|ARTS/i
const DATE = /\d{1,2}[/-](?:\d{2}|[A-Z]{3})[/-]\d{2,4}/i

/**
 * Quita lo que identifica a alguien. En el pie solo queda lo que se reconoce; en el encabezado se
 * quita lo que parece persona. Lo que sale se revisa a ojo antes de guardarlo.
 */
export function scrub(boxes: TextBox[]): TextBox[] {
    const rows = toRows(boxes)
    const totalAt = rows.findIndex(
        ({ text }) =>
            /T[O0]TA[L1I]\W/i.test(`${text} `) && /\d|:/.test(text) && !/CANT|DESCRIP/i.test(text),
    )
    const cut = totalAt < 0 ? Infinity : rows[totalAt].top - 1
    const inRow = (box: TextBox, row: (typeof rows)[number]) => {
        const y = box.box.y + box.box.height / 2
        return (
            y >= row.top &&
            y <= row.bottom &&
            row.text.includes(box.text.replace(/[$]/g, ' ').trim().split(' ')[0])
        )
    }
    return boxes.flatMap((box) => {
        const row = rows.find((one) => inRow(box, one))
        const date = box.text.match(DATE)?.[0]
        // Una fecha con hora, caja o nombre se queda en pura fecha.
        if (date)
            return [
                {
                    ...box,
                    text: date,
                    box: { ...box.box, width: (box.box.width * date.length) / box.text.length },
                },
            ]
        const footer = (row?.top ?? box.box.y) >= cut
        if (footer) {
            // De la tarjeta solo queda que se pagó con ella y cuánto.
            if (/TARJ|DEBITO|CREDITO/i.test(row?.text ?? '')) {
                if (parseMoney(box.text) !== null) return [box]
                return /TARJ|DEBITO|CREDITO/i.test(box.text) ? [{ ...box, text: 'TARJETA' }] : []
            }
            const known = FOOTER.test(row?.text ?? '') && !/PARTTOTAL|PUNTOS/i.test(row?.text ?? '')
            return known && !PERSONAL.test(row?.text ?? '') ? [box] : []
        }
        const person =
            /^\W*\d{4,7} ?- ?[A-Z]{5,}|^\W*\d{5,7}\W*$/i.test(box.text) ||
            /\b[A-Z&]{4}\d{6}/.test(box.text)
        return person || PERSONAL.test(box.text) ? [] : [box]
    })
}
