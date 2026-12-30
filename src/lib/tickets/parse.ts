/**
 * Convierte las cajas de texto del lector en un ticket. Se guía por columnas, encabezados y
 * aritmética (cantidad x precio = importe, suma = total), no por una plantilla de cada tienda.
 */
import { cents, sumMatches, fitsArithmetic } from './math'
import { findChain, findDate, findStore, storeKeys } from './header'
import { CHARGE, documentKind, type Kind } from './kind'
import { findCity } from './place'
import type { Layout } from './stores/profile'
import { UNNAMED } from './learning'
import { promoIn } from '../promos'
import type { ParsedTicket, TicketItem } from './types'

export interface TextBox {
    text: string
    confidence: number
    box: { x: number; y: number; width: number; height: number }
}

export type NumberField = 'quantity' | 'unitPrice' | 'regularPrice' | 'total'

/** Por qué no se pudo comprobar un producto. */
export type Reason =
    | { kind: 'name' }
    | { kind: 'blurry'; fields: NumberField[] }
    | { kind: 'amount' }
    | { kind: 'unchecked' }
    | { kind: 'offer' }
    | { kind: 'maybeOffer'; price: number }
    | { kind: 'discount'; before: number }
    /** `loose`: venía en un renglón aparte y no se sabe de qué producto es. */
    | { kind: 'times'; quantity: number; price: number; loose?: true }
    | { kind: 'unclear' }
    | { kind: 'weight'; weight: number }
    /** Sin `other` no se supo cuál de los productos del mismo nombre es su pareja. */
    | { kind: 'differs'; field: NumberField; other?: number | null }
    | { kind: 'learned'; read: string }

/** Dónde está el renglón de un producto, en píxeles de la foto y con su inclinación. */
export interface Region {
    x: number
    y: number
    width: number
    height: number
    angle: number
    frameWidth: number
    frameHeight: number
    /** De cuál de las fotos del ticket es; sin decir, la primera. */
    photo?: number
}

export interface Reading {
    ticket: ParsedTicket
    /** Señas de la tienda (RFC de empresa, sucursal, nombre) para aplicar lo aprendido. */
    storeKeys: string[]
    /** Motivos propios de cada producto, en el orden de ticket.items. */
    reasons: Reason[][]
    /** El renglón de cada producto en la foto; null si la posición no es fiable. */
    regions: (Region | null)[]
    /** Los renglones pudieron recorrerse: la duda es de todo el ticket. */
    shifted: boolean
    /** Hay otro ticket más abajo que no se pudo separar; solo se leyó el primero. */
    several: boolean
    /** El ahorro impreso no comprueba los precios normales. */
    savingsDoubt: boolean
    /** Los precios no traen el impuesto: el ticket lo suma al final. */
    taxApart: number | null
    /** El ticket es de otro país o moneda: la app solo compara pesos mexicanos. */
    foreign: boolean
    kind: Kind
    /** Dónde está la tienda, solo si el ticket lo dice. */
    city: string | null
    /** Tiendas entre las que está la duda: la persona elige. */
    maybeStores: string[]
    /** La cadena reconocida y si se leyó con su formato o con el lector genérico. */
    chain?: { name: string; verified: number; layout: boolean }
    /** Otro ticket completo de la misma foto. */
    next?: Reading
    /** Cuántas fotos se unieron para leerlo. */
    photos?: number
}

interface Word {
    text: string
    confidence: number
    x: number
    right: number
}

export interface Row {
    words: Word[]
    text: string
    top: number
    bottom: number
}

const median = (values: number[]) => values.toSorted((a, b) => a - b)[values.length >> 1] ?? 0

/** Inclinación que mejor alinea las cajas en renglones. */
function findSlope(boxes: TextBox[], height: number) {
    let best = 0
    let bestScore = 0
    for (let step = -30; step <= 30; step++) {
        const slope = step * 0.005
        // Inclinar se paga por cada caja: si no, con renglones parejos gana una pendiente falsa
        // que junta cada nombre con el importe del renglón vecino.
        let score = -Math.abs(slope) * boxes.length
        for (let i = 0; i < boxes.length; i++) {
            for (let j = i + 1; j < boxes.length; j++) {
                const [a, b] = [boxes[i].box, boxes[j].box]
                const dx = b.x + b.width / 2 - a.x - a.width / 2
                if (Math.abs(dx) < (a.width + b.width) / 2.5) continue
                const dy = b.y + b.height / 2 - a.y - a.height / 2 - slope * dx
                score += Math.max(0, 1 - Math.abs(dy) / (height * 0.4))
            }
        }
        if (score > bestScore) [best, bestScore] = [slope, score]
    }
    return best
}

/** Agrupa las cajas en renglones encadenando vecinas, para aguantar papel curvo. */
export function toRows(boxes: TextBox[]): Row[] {
    const usable = boxes.filter((b) => b.text.trim() && b.box.width > 0 && b.box.height > 0)
    if (usable.length === 0) return []
    const height = median(usable.map((b) => b.box.height))
    const slope = findSlope(usable, height)
    const level = (b: TextBox) => b.box.y + b.box.height / 2 - slope * (b.box.x + b.box.width / 2)

    const rows: { boxes: TextBox[] }[] = []
    for (const box of usable.toSorted((a, b) => a.box.x - b.box.x)) {
        let target: { boxes: TextBox[] } | undefined
        let gap = height * 0.55
        for (const row of rows) {
            const last = row.boxes[row.boxes.length - 1]
            const overlap = last.box.x + last.box.width - box.box.x
            if (overlap > Math.min(last.box.width, box.box.width) * 0.5) continue
            const distance = Math.abs(level(box) - level(last))
            if (distance < gap) [target, gap] = [row, distance]
        }
        if (target) target.boxes.push(box)
        else rows.push({ boxes: [box] })
    }

    return rows
        .toSorted((a, b) => median(a.boxes.map(level)) - median(b.boxes.map(level)))
        .map(({ boxes: inRow }) => {
            const words = inRow.flatMap(toWords)
            return {
                words,
                text: words.map((w) => w.text).join(' '),
                top: Math.min(...inRow.map((b) => b.box.y)),
                bottom: Math.max(...inRow.map((b) => b.box.y + b.box.height)),
            }
        })
}

const blank = (text: string) => ' '.repeat(text.length)

/** Una caja puede traer varias columnas ("39.90 OFERTA 21.90"): se reparte su ancho por letra. */
function toWords({ text, confidence, box }: TextBox): Word[] {
    // Los caracteres asiáticos sueltos son ruido del lector.
    const clean = text
        .replace(/[^\u0020-\u024f]/g, ' ')
        // "MX$18.50", "$ 18.50" y "18.50 M.N." son pesos: queda el número, en su mismo lugar.
        .replace(/(?<![A-Z\d])(MXN? ?\$?|\$)(?= ?\d[\d,]*[.,]\d{2}(?!\d))/gi, blank)
        .replace(/(?<=\d[.,]\d{2}) ?(MXN|MXP|M\.?N\.?|PESOS)(?![A-Z])/gi, blank)
        .replace(/^ *(MXN|MXP|M\.N\.?) *$/i, blank)
    const perChar = box.width / Math.max(clean.length, 1)
    return [...clean.matchAll(/\S+/g)].map((match) => ({
        text: match[0],
        confidence,
        x: box.x + match.index * perChar,
        right: box.x + (match.index + match[0].length) * perChar,
    }))
}

const digitsOnly = (text: string) =>
    text.replace(/[Oo]/g, '0').replace(/(?<=\d)[lI|](?=[\d.,])/g, '1')

/** Importe con dos decimales, con o sin signo de pesos (a veces leído como S) y letra de IVA. */
export function parseMoney(text: string): number | null {
    const match = digitsOnly(text).match(
        /^(-)?[$S§]?\s?(-)?((?:\d{1,3}(?:,\d{3})+|\d+)[.,]\d{2})[$]?(-)?[ABDEGNT]?$/,
    )
    if (!match) return null
    const value = Number(match[3].replace(/,(?=\d{3})/g, '').replace(',', '.'))
    return match[1] || match[2] || match[4] ? -value : value
}

const parseQuantity = (text: string) => {
    const match = digitsOnly(text).match(/^(\d{1,4}(?:[.,]\d{1,4})?)$/)
    return match ? Number(match[1].replace(',', '.')) : null
}

const plain = (text: string) =>
    text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()

const HEADER =
    /\bCANT(IDAD)?\b|DESCRIP|\bIMPORTE\b|P\.? ?UNIT|P\.? ?NETO|\bPRECIO\b.*\bIMPORTE\b|\bARTICULO\b.*\b(PRECIO|TOTAL)\b/
const TOTAL = /(?<![A-Z])T[O0]TA[L1I](?![A-Z])/
const SUBTOTAL = /SUB ?-?T[O0]TA/
/** "AHORRA" en letra delgada suele perder una letra: AHRRA, AORRA, AHORA. */
const SAVINGS = /(USTED ?|(?<![A-Z]))A(H[O0]?|[O0])RR?[AO]/
const PAYMENT =
    /TARJETA|EFECTIVO|RECIBIDO|SU PAGO|CAMBIO|\bPAGO\b(?! (DE )?(SERV|CFE|TELMEX|AGUA|LUZ|GAS|IZZI|TOTALPLAY|MEGACABLE|INFONAVIT|TELEVIA))|VALES|DEBITO|CREDITO/
/** Datos de quien compra o de quien cobra: no se guardan ni como producto. */
const PERSONAL =
    /^\W*(CLIENTE|SOCIO|MEMBRESIA|TEL|CEL|TELEFONO|RFC|CAJER[OA]|(LE |LO )?ATENDIO|NOMBRE)\b/
const NOT_ITEM = /\bIVA\b|\bIEPS\b|AHORR|PUNTOS|DESCUENTO|CUPON|PROPINA|REDONDEO|SALDO|MONEDERO/
const TOTAL_EXCLUDED = /ARTIC|\bARTS\b|AHORR|PUNTOS|\bIVA\b|\bIEPS\b|DESCUENTO/
/** Razón social, RFC y domicilio. */
const HEADING =
    /\bS ?\.?A\.?( ?P\.?I\.?)? DE C|\bS\.? DE R|\bRFC\b|\b[A-Z&]{3,4}\d{6}[A-Z0-9]{3}\b|^\W*(SUC|AV|CALLE|COL|BLVD|CP|C\.P|LOCAL)\b/
/** Los tickets de frontera también imprimen el total en dólares. */
const OTHER_CURRENCY = /(?<![A-Z])(USD|US ?\$|DLLS?|DLS|DOLAR(ES)?|EUR|EUROS?)(?![A-Z])/
const EXCHANGE_RATE = /TIPO DE CAMBIO|\bT\.? ?C\.? /
/** Lo que puede ir antes de una etiqueta: "GRAN TOTAL", "SU PAGO", "IMPORTE TOTAL". */
const LABEL_LEAD =
    /^(SUS?|TUS?|MIS?|DEL?|LOS|LAS|CON|POR|GRAN|IMPORTE|IMP|VENTA|COMPRA|NETO|MONTO|VALOR|FORMA|USTED|UDS?|HOY|ESTE|DIA|INCLUYE)$/
/** Un contenido como 75ML o 1.5L solo aparece en productos. */
const SIZE = /(?<![A-Z0-9.,$])\d{1,4}([.,]\d)?(ML|G|GR|GRS|KG|L|LT|LTS)(?![A-Z0-9])/
/** La etiqueta abre el renglón: en "COLGATE TOTAL" o "GEL EFECTIVO" es parte del producto. */
const isLabel = (text: string, ...labels: RegExp[]) =>
    !SIZE.test(text) &&
    labels.some((label) => {
        const at = text.search(label)
        if (at < 0) return false
        const before = text.slice(0, at).match(/[A-Z]{3,}/g) ?? []
        return before.every(
            (word) =>
                LABEL_LEAD.test(word) ||
                [SUBTOTAL, TOTAL, PAYMENT, NOT_ITEM].some((other) => other.test(word)),
        )
    })
/** "2 X $15.00", "0.455 kg X $39.90/kg" o "2@15.00": cantidad y precio por unidad. */
const TIMES =
    /(?<![\d.,A-Z])(\d{1,3}(?:[.,]\d{1,3})?) ?(?:KGS?|PZAS?|PZS?|LTS?)? ?(?:[X×]|@) ?[$S§]? ?(\d{1,6}[.,]\d{2})(?!\d)(?: ?\/ ?(?:KG|PZA?|LT))?/i
/** Un peso impreso debe terminar siendo la cantidad. */
const WEIGHT = /(\d{1,3}[.,]\d{3}) ?KG/i
/** La etiqueta sola en su renglón: "TOTAL DE ARTICULOS" o "PAGO EN UNA EXHIBICION" no lo son. */
const BARE_LABEL = /^(GRAN |SU )?(T[O0]TA[L1I]|PAGO|TARJETA|EFECTIVO|CAMBIO)\W*$/
/** Ajustes de todo el ticket: no son el descuento de un producto. */
const TICKET_WIDE = /REDONDEO|EMPLEADO|CUPON|MONEDERO|GENERAL|TOTAL/
const UNIT_WORDS = /^(PZ|PZA|PZAS|PIEZA|PAQ|KG|KGS|GR|LT|LTS|ML|CJA|CAJA|BOL|UN|UNI|W|X|OFERTA)$/

const isDescription = (word: string) => {
    const bare = plain(word).replace(/[^A-Z]/g, '')
    // Un código como 8177W no es parte de la descripción.
    return bare.length >= 3 && !UNIT_WORDS.test(bare) && !/^\d+[A-Z]{1,2}\W*$/i.test(word)
}

/** Al menos una palabra con vocal y sin números: "0142W *VWV*" no le dice nada a nadie. */
const isReadable = (name: string) =>
    /(?<![A-Z0-9])(?=[A-Z]*[AEIOU])[A-Z]{3,}(?![A-Z0-9])/.test(plain(name))

const hasDescription = (words: Word[]) => words.some((w) => isDescription(w.text))

function cleanName(words: Word[]) {
    let name = words.map((w) => w.text).join(' ')
    name = name
        // Cantidad, clave o ruido antes de la descripción.
        .replace(/^(?:(?:\d+(?:[.,]\d+)?|[^\s\d]|[a-z])\s+)+(?=\S{2})/u, '')
        .replace(/^\d{5,}\s*/, '')
        // Código de barras en cualquier parte.
        .replace(/(?<![\p{L}\d/])\d{8,}(?![\p{L}\d])/gu, '')
        .replace(/^[A-Z]{1,4}\d{2,}\s*[-–—]\s*/i, '')
        .replace(/^[^\p{L}\d]+/u, '')
        .replace(/\s+/g, ' ')
        .trim()
    return name.slice(0, 80)
}

const decimal = (text: string) => Number(text.replace(',', '.'))

/** Separa del renglón la "cantidad x precio", si la trae. */
function takeTimes(row: Row) {
    const match = row.text.match(TIMES)
    if (!match) return null
    const [from, to] = [match.index!, match.index! + match[0].length]
    let at = 0
    const words = row.words.filter((word) => {
        const start = at
        at += word.text.length + 1
        return start + word.text.length <= from || start >= to
    })
    return {
        quantity: decimal(match[1]),
        price: decimal(match[2]),
        rest: { ...row, words, text: words.map((w) => w.text).join(' ') },
    }
}

type Times = NonNullable<ReturnType<typeof takeTimes>>

/** Aplica la "cantidad x precio" impresa; si no da el importe, la persona lo revisa. */
function applyTimes(candidate: Candidate, { quantity, price }: Times) {
    if (!fitsArithmetic(quantity, price, candidate.item.total)) {
        candidate.reasons.push({ kind: 'times', quantity, price })
        return
    }
    Object.assign(candidate.item, { quantity, unitPrice: price })
    Object.assign(candidate, { checked: true, prices: 2 })
}

/** Si el descuento deja el importe en cero o menos no se aplica: la suma no cuadrará. */
function applyDiscount(candidate: Candidate, discount: number, label: string) {
    const { item } = candidate
    const total = (cents(item.total) + cents(discount)) / 100
    if (total <= 0) return
    candidate.reasons.push({ kind: 'discount', before: item.total })
    item.regularPrice ??= item.unitPrice
    item.unitPrice = Math.round((total / item.quantity) * 100) / 100
    item.total = total
    const promo = promoIn(label)
    if (promo) item.promo = promo
}

interface Candidate {
    item: TicketItem
    prices: number
    /** Cantidad x precio coincide con lo leído. */
    checked: boolean
    exact: boolean
    reasons: Reason[]
    /** Renglones de la foto de donde salió. */
    rows: Row[]
}

interface PriceRow {
    /** Palabras antes de la primera columna de precios. */
    lead: Word[]
    money: { value: number; word: Word }[]
    /** Números sueltos a la izquierda del precio: pueden ser la cantidad. */
    numbers: number[]
    /** Los que van antes de la descripción: los de "ETAPA 4" o "6 PACK" son del nombre. */
    leading: number[]
    offer: boolean
}

function asPriceRow(row: Row, rightEdge: number, width: number): PriceRow | null {
    const money: PriceRow['money'] = []
    row.words.forEach((word) => {
        const value = parseMoney(word.text)
        if (value !== null) money.push({ value, word })
    })
    const last = money.at(-1)
    // El importe vive en la columna derecha; "2.50 LT" dentro de un nombre no cuenta.
    if (!last || last.word.right < rightEdge - width * 0.3) return null
    const after = row.words.slice(row.words.indexOf(last.word) + 1)
    if (after.some((w) => w.text.length > 2)) return null

    const offer = row.words.some((w) => /[O0Q]?F[E£]RT/i.test(w.text))
    // Una cantidad como "13.54" tiene forma de dinero: a la izquierda de la descripción no es precio.
    const firstDescription = row.words.findIndex((w) => isDescription(w.text))
    const prices = money.filter(
        ({ word }) => firstDescription < 0 || row.words.indexOf(word) > firstDescription,
    )
    if (prices.length === 0) return null
    const priceWords = new Set(prices.map((m) => m.word))
    // Cantidad x precio es conmutativo: sin mirar la posición, se podrían invertir.
    const unitAt = prices.length > 1 ? prices[prices.length - 2].word.x : prices[0].word.x
    const firstPrice = row.words.indexOf(prices[0].word)
    const quantities = (words: Word[]) =>
        words
            .map((w) => parseQuantity(w.text.replace(/^[xX]|[xX]$/g, '')))
            .filter((n): n is number => n !== null && n > 0)
    const numbers = quantities(
        row.words.filter((w) => w.x < unitAt && (!priceWords.has(w) || w.x < prices[0].word.x)),
    )
    const leading = quantities(
        row.words.slice(0, firstDescription < 0 ? firstPrice : firstDescription),
    )
    return { lead: row.words.slice(0, firstPrice), money: prices, numbers, leading, offer }
}

/** `layout` dice qué columna es cada número; sin él, solo la aritmética. */
function toCandidate(
    name: string,
    row: PriceRow,
    nameConfidence: number,
    layout?: Layout,
): Candidate {
    const total = row.money.at(-1)!.value
    const before = row.money.slice(0, -1)
    const unit = before.at(-1)?.value ?? null
    const third = before.at(-2)?.value ?? null
    // "OFERTA" puede no leerse, pero si la cadena siempre imprime el precio normal ahí, eso es.
    const offered = row.offer || (!!layout?.offerColumns && third !== null && third > (unit ?? 0))
    const regular = offered ? third : null

    let quantity: number | null = null
    let checked = false
    if (unit !== null && unit > 0) {
        // De derecha a izquierda: la cantidad está más cerca de los precios que el código.
        const numbers =
            layout?.quantity === 'first'
                ? row.leading.slice(0, 1)
                : layout?.quantity === 'beforePrice'
                  ? row.numbers.slice(-1)
                  : row.numbers.toReversed()
        const fit = numbers.find((n) => fitsArithmetic(n, unit, total))
        if (fit !== undefined) [quantity, checked] = [fit, true]
        else if (cents(unit) === cents(total)) [quantity, checked] = [1, true]
    }
    if (quantity === null) {
        if (unit !== null && unit > 0) {
            const inferred = Math.round((total / unit) * 1000) / 1000
            // Sin cantidad legible no hay comprobación: se propone y la persona la revisa.
            quantity = fitsArithmetic(Math.round(inferred), unit, total)
                ? Math.round(inferred)
                : inferred
        } else {
            const read = row.leading.at(-1)
            quantity = read !== undefined && Number.isInteger(read) && read < 100 ? read : 1
        }
    }

    const unitPrice = unit ?? Math.round((total / quantity) * 100) / 100
    const used = row.money.slice(-(regular === null ? 2 : 3))
    const reasons: Reason[] = []
    if (total <= 0 || unitPrice <= 0 || quantity <= 0) reasons.push({ kind: 'amount' })
    if (nameConfidence < 0.75 || !isReadable(name)) reasons.push({ kind: 'name' })
    const blurry = used.flatMap((m, i): NumberField[] => {
        if (m.word.confidence >= 0.85) return []
        const fromEnd = used.length - 1 - i
        return [fromEnd === 0 ? 'total' : fromEnd === 1 ? 'unitPrice' : 'regularPrice']
    })
    if (blurry.length) reasons.push({ kind: 'blurry', fields: blurry })
    if (row.offer && (regular === null || regular <= unitPrice)) reasons.push({ kind: 'offer' })
    // Un precio mayor antes del pagado, sin la palabra OFERTA: puede ser una oferta mal leída.
    if (!offered && third !== null && third > unitPrice)
        reasons.push({ kind: 'maybeOffer', price: third })
    return {
        item: {
            name: name || UNNAMED,
            quantity,
            unitPrice,
            regularPrice: regular,
            total,
            needsReview: false,
        },
        prices: row.money.length,
        checked,
        exact: checked && Math.abs(quantity * unitPrice - total) < 0.011,
        reasons,
        rows: [],
    }
}

/** Importes impresos junto a una etiqueta; el importe puede quedar en el renglón de al lado. */
function amountsFor(rows: Row[], matches: (text: string) => boolean) {
    return rows.flatMap((row, index) => {
        if (!matches(plain(row.text))) return []
        const read = (r: Row | undefined) =>
            (r?.words ?? []).map((w) => parseMoney(w.text)).filter((v): v is number => v !== null)
        let values = read(row)
        const next = rows[index + 1]
        if (values.length === 0 && next && !hasDescription(next.words)) values = read(next)
        return values.length ? [values.at(-1)!] : []
    })
}

/** Dónde termina el primer ticket: un encabezado después de un total es de otro. */
function findTickets(rows: Row[], layout?: Layout) {
    const headers = rows.flatMap((r, i) =>
        HEADER.test(plain(r.text)) || layout?.header.test(plain(r.text)) ? [i] : [],
    )
    const totalAt = rows.findIndex(
        (r) => isLabel(plain(r.text), TOTAL) && r.words.some((w) => parseMoney(w.text) !== null),
    )
    return {
        headerAt: headers.find((i) => totalAt < 0 || i < totalAt) ?? -1,
        totalAt,
        secondAt: totalAt < 0 ? -1 : (headers.find((i) => i > totalAt) ?? -1),
    }
}

/** La altura que separa al primer ticket del que está abajo, en el hueco más grande; o null. */
export function secondTicketAt(boxes: TextBox[]): number | null {
    const rows = toRows(boxes)
    const { totalAt, secondAt } = findTickets(rows)
    if (secondAt < 0) return null
    const gaps = rows
        .slice(totalAt, secondAt)
        .map((row, i) => ({ from: row.bottom, to: rows[totalAt + i + 1].top }))
    const widest = gaps.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a))
    return (widest.from + widest.to) / 2
}

/**
 * Con el formato de la cadena y con el lector genérico: se queda el que cuadre con el total. Si
 * ninguno cuadra, todo queda por revisar.
 */
export function parseBoxes(boxes: TextBox[]): Reading {
    const rows = toRows(boxes)
    const generic = parseRows(boxes, rows)
    const { headerAt } = findTickets(rows)
    const top = rows.slice(0, headerAt >= 0 ? headerAt : Math.min(rows.length, 15))
    const { profile, maybe } = findChain(top.map((r) => r.text))
    const layout = profile?.layout
    const own = layout ? parseRows(boxes, rows, layout) : null
    const doubts = ({ ticket }: Rows) => ticket.items.filter((i) => i.needsReview).length
    // Primero el que cuadra; si los dos cuadran o ninguno, el que deja menos dudas.
    const useOwn =
        !!own &&
        (own.ticket.totalMatches === generic.ticket.totalMatches
            ? doubts(own) <= doubts(generic)
            : own.ticket.totalMatches)
    const reading = useOwn ? own : generic
    const lines = rows.map((r) => plain(r.text))
    const { items, total } = reading.ticket
    const kind = documentKind(lines, {
        items: items.map((item) => plain(item.name)),
        total,
        foreign: reading.foreign,
    })
    return {
        ...reading,
        kind,
        foreign: kind === 'foreign',
        city: kind === 'online' ? null : findCity(lines, !!profile && !layout),
        maybeStores: maybe,
        ...(profile && {
            chain: { name: profile.name, verified: profile.verified, layout: useOwn },
        }),
    }
}

type Rows = Omit<Reading, 'kind' | 'city' | 'maybeStores' | 'chain'>

function parseRows(boxes: TextBox[], rows: Row[], layout?: Layout): Rows {
    const words = rows.flatMap((r) => r.words)
    const rightEdge = words.map((w) => w.right).toSorted((a, b) => a - b)[
        Math.floor(words.length * 0.97)
    ]
    const leftEdge = words.map((w) => w.x).toSorted((a, b) => a - b)[
        Math.floor(words.length * 0.03)
    ]
    const width = rightEdge - leftEdge

    const { headerAt, secondAt } = findTickets(rows, layout)
    const several = secondAt >= 0
    const candidates: Candidate[] = []
    let name: { text: string; confidence: number; row: Row } | null = null
    let end = rows.length
    /** Importes de la lista que no quedaron en ningún producto. */
    let orphan = false
    /** "Cantidad x precio" en renglón aparte, con el número de productos leídos antes. */
    const loose: (Times & { at: number })[] = []
    for (let i = headerAt + 1; i < rows.length; i++) {
        let row = rows[i]
        let times = takeTimes(row)
        let unclear = false
        if (times) {
            const ownAmount = times.rest.words.some((w) => parseMoney(w.text) !== null)
            // "REFRESCO 2X 25.00" con el precio en la columna del importe: no se sabe qué es.
            if (!ownAmount && hasDescription(times.rest.words) && asPriceRow(row, rightEdge, width))
                [times, unclear] = [null, true]
            else {
                row = times.rest
                if (!ownAmount) {
                    loose.push({ ...times, at: candidates.length })
                    times = null
                }
            }
        }
        const text = plain(row.text)
        const priceRow = asPriceRow(row, rightEdge, width)
        const isTotal = isLabel(text, SUBTOTAL, TOTAL, PAYMENT) || !!layout?.end.test(text)
        // Un importe negativo es un descuento del producto de arriba.
        const discount = priceRow?.money.at(-1)!.value ?? 0
        if (discount < 0 && !isTotal && !SAVINGS.test(text)) {
            const previous = candidates.at(-1)
            // La etiqueta del ajuste puede venir en el renglón de arriba.
            const label = hasDescription(priceRow!.lead)
                ? text
                : `${plain(rows[i - 1].text)} ${text}`
            if (previous && !TICKET_WIDE.test(label)) applyDiscount(previous, discount, label)
            name = null
            continue
        }
        // Sin encabezado, palabras como "TOTAL" antes del primer producto no cierran la lista.
        if (isTotal && candidates.length > 0) {
            end = i
            break
        }
        if (
            isTotal ||
            isLabel(text, NOT_ITEM) ||
            PERSONAL.test(text) ||
            layout?.ignore?.test(text)
        ) {
            name = null
            continue
        }
        if (!priceRow) {
            // El encabezado no es el nombre del primer producto aunque el suyo no se lea.
            const heading =
                candidates.length === 0 && (HEADING.test(text) || findStore([row.text]) !== null)
            if (hasDescription(row.words) && !heading) {
                const confidence = Math.min(...row.words.map((w) => w.confidence))
                name = { text: cleanName(row.words), confidence, row }
            }
            continue
        }
        const own = hasDescription(priceRow.lead) && !(layout?.nameAbove && name)
        if (!own && !name) {
            // Un importe suelto igual a la suma es el total con la etiqueta ilegible.
            const amount = priceRow.money.at(-1)!.value
            const sum = candidates.reduce((s, c) => s + c.item.total, 0)
            if (candidates.length > 0 && Math.abs(amount - sum) < 0.02) {
                end = i
                break
            }
            if (priceRow.money.length < 2 && !times) {
                orphan ||= candidates.length > 0 && amount > 0
                continue
            }
        }
        const description = own
            ? {
                  text: cleanName(priceRow.lead),
                  confidence: Math.min(...priceRow.lead.map((w) => w.confidence)),
              }
            : (name ?? { text: '', confidence: 0, row: null })
        const candidate = toCandidate(description.text, priceRow, description.confidence, layout)
        candidate.rows = !own && name?.row ? [name.row, rows[i]] : [rows[i]]
        // Si la columna de cantidad va después del nombre, no forma parte de él.
        const last = own ? priceRow.lead.at(-1) : undefined
        if (last && candidate.checked && parseQuantity(last.text) === candidate.item.quantity) {
            const { name: full } = candidate.item
            if (full.endsWith(` ${last.text}`))
                candidate.item.name = full.slice(0, -last.text.length - 1)
        }
        if (times) applyTimes(candidate, times)
        const weight = `${candidate.item.name} ${row.text}`.match(WEIGHT)
        if (unclear) candidate.reasons.push({ kind: 'unclear' })
        if (weight && decimal(weight[1]) !== candidate.item.quantity)
            candidate.reasons.push({ kind: 'weight', weight: decimal(weight[1]) })
        candidates.push(candidate)
        name = null
    }

    // El renglón aparte es del producto de arriba o del de abajo: del único donde cuadre.
    for (const times of loose) {
        const near = candidates.slice(Math.max(times.at - 1, 0), times.at + 1)
        const said = (c: Candidate) =>
            c.item.quantity === times.quantity && c.item.unitPrice === times.price
        if (near.some((c) => c.checked && said(c))) continue
        const fits = near.filter(
            (c) => !c.checked && fitsArithmetic(times.quantity, times.price, c.item.total),
        )
        if (fits.length === 1) applyTimes(fits[0], times)
        else {
            const { quantity, price } = times
            near.forEach((c) => c.reasons.push({ kind: 'times', quantity, price, loose: true }))
        }
    }

    const footer = rows.slice(Math.min(end, rows.length))
    const listed = candidates.reduce((sum, c) => sum + c.item.total, 0)
    let total = chooseTotal(footer, listed)
    // Redondeo, donativo o envío: si es justo lo que falta, es un cargo más del ticket.
    const charges = rows.slice(headerAt + 1).flatMap((row) => {
        const text = plain(row.text)
        if (!CHARGE.test(text) && !isLabel(text, /REDONDEO|DONATIVO|PROPINA/)) return []
        const amount = row.words.map((w) => parseMoney(w.text)).findLast((v) => v !== null)
        const known = candidates.some((c) => c.rows.includes(row))
        return amount && amount > 0 && !known ? [{ row, amount }] : []
    })
    const [first] = charges
    const extra = charges.reduce((sum, c) => sum + c.amount, 0)
    if (first && candidates.length > 0 && !sumMatches([{ total: listed }], total)) {
        const withCharges = chooseTotal(footer, listed + extra)
        if (withCharges !== null && sumMatches([{ total: listed + extra }], withCharges)) {
            total = withCharges
            for (const { row, amount } of charges) {
                const label = cleanName(row.words.filter((w) => parseMoney(w.text) === null))
                const item = { name: label, quantity: 1, unitPrice: amount, total: amount }
                candidates.push({
                    item: { ...item, regularPrice: null, needsReview: false },
                    prices: 2,
                    checked: true,
                    exact: true,
                    reasons: [],
                    rows: [row],
                })
            }
        }
    }
    const totalMatches = sumMatches(
        candidates.map((c) => c.item),
        total,
    )
    // Renglones corridos: la etiqueta de total o pago se queda sin importe, o se junta con el
    // código de barras de un producto. La suma puede cuadrar igual, así que se revisa todo.
    const paid = (row: Row | undefined) => !!row?.words.some((w) => parseMoney(w.text) !== null)
    const shifted =
        orphan ||
        /\d{8}/.test(footer[0]?.text ?? '') ||
        footer.some(
            (row, i) => BARE_LABEL.test(plain(row.text)) && !paid(row) && !paid(footer[i + 1]),
        )
    const unitColumn = candidates.filter((c) => c.prices >= 2).length > candidates.length / 2
    const items = candidates.map((c) => {
        // Con un solo importe por renglón, la suma del ticket es la única comprobación posible,
        // y no dice nada de cuántas piezas fueron.
        const trusted = c.checked || (!unitColumn && c.prices === 1 && c.item.quantity === 1)
        // Si la suma no cuadra no se sabe cuál está mal: se revisan todos.
        // Si otro motivo ya habla de la cantidad, no hace falta repetirlo.
        const said = c.reasons.some((r) => ['times', 'unclear', 'weight'].includes(r.kind))
        if (!trusted && !said) c.reasons.push({ kind: 'unchecked' })
        return {
            ...c.item,
            needsReview: c.reasons.length > 0 || !totalMatches || shifted || several,
        }
    })

    // El precio normal no entra en la suma: solo el ahorro impreso lo puede comprobar.
    const offers = items.filter((i) => i.regularPrice !== null)
    const saved = offers.reduce((s, i) => s + (i.regularPrice! - i.unitPrice) * i.quantity, 0)
    const savingsMatch = amountsFor(rows, (t) => SAVINGS.test(t)).some(
        // Cada renglón puede redondear un centavo.
        (v) => Math.abs(Math.abs(v) - saved) <= offers.length * 0.01 + 0.001,
    )
    const savingsDoubt = !savingsMatch && offers.length > 0
    if (savingsDoubt) offers.forEach((i) => (i.needsReview = true))

    const headerRows = rows.slice(0, headerAt >= 0 ? headerAt : Math.min(rows.length, 15))
    const store = findStore(headerRows.map((r) => r.text))
    return {
        ticket: {
            store,
            date: findDate(rows.map((r) => r.text)),
            items,
            total,
            totalMatches,
        },
        storeKeys: storeKeys(
            headerRows.map((r) => r.text),
            store,
        ),
        reasons: candidates.map((c) => c.reasons),
        regions: candidates.map((c) =>
            shifted ? null : regionOf(c.rows, median(boxes.map((b) => b.box.height))),
        ),
        shifted,
        several,
        savingsDoubt,
        taxApart: totalMatches
            ? null
            : findTaxApart(
                  footer,
                  candidates.reduce((sum, c) => sum + c.item.total, 0),
                  total,
              ),
        foreign: isForeign(rows.map((r) => plain(r.text))),
    }
}

/** El impuesto impreso es justo lo que le falta a la suma (con dos centavos de redondeo). */
function findTaxApart(footer: Row[], sum: number, total: number | null) {
    const missing = cents(total ?? 0) - cents(sum)
    if (missing <= 0) return null
    const taxes = amountsFor(footer, (t) => /\bI\.?V\.?A\b|\bIEPS\b/.test(t))
    const all = taxes.reduce((s, tax) => s + tax, 0)
    return [...taxes, all].some((tax) => Math.abs(cents(tax) - missing) <= 2) ? missing / 100 : null
}

/** Declara otra moneda, o ningún total está en pesos. */
function isForeign(lines: string[]) {
    if (lines.some((l) => /^MONEDA\b/.test(l) && OTHER_CURRENCY.test(l))) return true
    const totals = lines.filter(
        (l) => isLabel(l, TOTAL) && !SUBTOTAL.test(l) && !TOTAL_EXCLUDED.test(l),
    )
    return totals.length > 0 && totals.every((l) => OTHER_CURRENCY.test(l))
}

/** La caja del renglón en la imagen leída; `read.ts` la regresa a la foto original. */
function regionOf(rows: Row[], line: number): Region | null {
    const words = rows.flatMap((r) => r.words)
    const top = Math.min(...rows.map((r) => r.top))
    const bottom = Math.max(...rows.map((r) => r.bottom))
    // Más alto que sus renglones: se juntó algo ajeno y el recorte confundiría.
    if (words.length === 0 || bottom - top > line * Math.min(rows.length + 1.5, 3)) return null
    const left = Math.min(...words.map((w) => w.x))
    const right = Math.max(...words.map((w) => w.right))
    return {
        x: (left + right) / 2,
        y: (top + bottom) / 2,
        width: right - left + line,
        height: bottom - top + line * 0.6,
        angle: 0,
        frameWidth: 0,
        frameHeight: 0,
    }
}

/**
 * El total impreso manda. Solo se prefiere otro importe impreso (pago, subtotal más impuestos)
 * cuando difiere por centavos y coincide con la suma: es un dígito mal leído en el total.
 */
function chooseTotal(all: Row[], sum: number) {
    const footer = all.filter(({ text }) => {
        const line = plain(text)
        return !OTHER_CURRENCY.test(line) && !EXCHANGE_RATE.test(line)
    })
    const totals = amountsFor(
        footer,
        (t) => TOTAL.test(t) && !SUBTOTAL.test(t) && !TOTAL_EXCLUDED.test(t),
    )
    const paid = amountsFor(footer, (t) => /TARJETA|EFECTIVO|SU PAGO|\bPAGO\b|DEBITO/.test(t))
    const [received] = amountsFor(footer, (t) => /RECIBIDO|EFECTIVO|SU PAGO/.test(t))
    const [change] = amountsFor(footer, (t) => /CAMBIO/.test(t))
    if (received !== undefined && change !== undefined) paid.push(received - change)

    const printed = totals[0] ?? null
    if (printed === null) {
        // En papel curvo el importe cae un renglón abajo de su etiqueta; vale solo si cuadra.
        const label = footer.findIndex((r) => TOTAL.test(plain(r.text)))
        const below = label < 0 ? [] : (footer[label + 1]?.words ?? [])
        if (below.some((w) => cents(parseMoney(w.text) ?? -1) === cents(sum))) paid.push(sum)
    }
    const matching = [...totals, ...paid].find(
        (v) => Math.abs(v - sum) < 0.005 && (printed === null || Math.abs(v - printed) <= 0.051),
    )
    const chosen = matching ?? printed
    return chosen === null ? null : cents(chosen) / 100
}
