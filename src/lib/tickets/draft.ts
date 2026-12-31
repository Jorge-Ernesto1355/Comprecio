/** El ticket mientras la persona lo corrige: los números son texto para poder teclear a medias. */
import { cents, fitsArithmetic, sumMatches, sumOf } from './math'
import { isRealDate, plain } from './header'
import { CHARGE, SPEND_ONLY } from './kind'
import { UNNAMED } from './learning'
import { tidyCity } from './place'
import type { Reading, Reason, Region } from './parse'
import type { ParsedTicket, TicketItem } from './types'

export interface DraftItem {
    id: number
    /** Lo que leyó la cámara; null en productos agregados a mano. */
    readName: string | null
    /** El nombre tal como se mostró al principio. */
    shownName: string
    name: string
    quantity: string
    unitPrice: string
    regularPrice: string
    promo?: TicketItem['promo']
    total: string
    needsReview: boolean
    reasons: Reason[]
    region?: Region | null
    /** Las cifras que la persona dio por buenas aunque la cuenta no dé. */
    accepted?: string
}

export interface Draft {
    store: string
    date: string
    total: string
    items: DraftItem[]
    /** Dudas de todo el ticket, no de un producto. */
    unmatched: boolean
    shifted: boolean
    savingsDoubt: boolean
    /** Había más de un ticket en la foto. */
    several?: boolean
    /** Impuesto que el ticket suma aparte: con él, la cuenta sí da. */
    taxApart?: number | null
    /** Dónde está la tienda. Vacía si no se sabe: así se guarda. */
    city?: string
    /** Pedido en línea. */
    online?: boolean
    /** Restaurante o gasolina: cuenta como gasto, pero no se compara. */
    spendOnly?: boolean
    /** Tiendas entre las que está la duda. */
    maybeStores?: string[]
    /** Si la primera lectura cuadró sola; no existe en lo que se edita después. */
    readMatched?: boolean
}

export function parseAmount(text: string): number | null {
    // La coma seguida de tres dígitos separa miles, salvo en "0,455": ahí es el punto decimal.
    const clean = text
        .replace(/[$\s]/g, '')
        .replace(/(?<=^[1-9]\d{0,2}(,\d{3})*),(?=\d{3}(\D|$))/g, '')
        .replace(',', '.')
    return /^(\d+\.?\d*|\.\d+)$/.test(clean) ? Number(clean) : null
}

const show = (value: number | null) => (value === null ? '' : String(value))
const showMoney = (value: number | null) => (value === null ? '' : value.toFixed(2))

export function toDraft(
    read: ParsedTicket,
    shown: ParsedTicket,
    doubts?: Pick<Reading, 'reasons' | 'shifted' | 'savingsDoubt'> &
        Partial<
            Pick<Reading, 'regions' | 'several' | 'taxApart' | 'city' | 'kind' | 'maybeStores'>
        >,
): Draft {
    return {
        city: doubts?.city ?? '',
        online: doubts?.kind === 'online',
        spendOnly: !!doubts?.kind && SPEND_ONLY.has(doubts.kind),
        maybeStores: shown.store ? [] : (doubts?.maybeStores ?? []),
        ...(doubts && { readMatched: read.totalMatches }),
        unmatched: !shown.totalMatches,
        shifted: doubts?.shifted ?? false,
        several: doubts?.several ?? false,
        taxApart: doubts?.taxApart ?? null,
        savingsDoubt: doubts?.savingsDoubt ?? false,
        store: shown.store ?? '',
        date: shown.date ?? '',
        total: showMoney(shown.total),
        items: shown.items.map((item, id) => ({
            id,
            readName: read.items[id]?.name ?? null,
            shownName: item.name,
            name: item.name,
            quantity: show(item.quantity),
            unitPrice: showMoney(item.unitPrice),
            regularPrice: showMoney(item.regularPrice),
            promo: item.promo,
            total: showMoney(item.total),
            needsReview: item.needsReview,
            reasons: doubts?.reasons[id] ?? [],
            region: doubts?.regions?.[id],
        })),
    }
}

/** Para corregir un ticket ya guardado. */
export const savedDraft = (
    ticket: ParsedTicket & Pick<Draft, 'city' | 'online' | 'readMatched'>,
): Draft => ({
    ...toDraft(ticket, ticket),
    city: ticket.city ?? '',
    online: ticket.online ?? false,
    readMatched: ticket.readMatched,
    // La suma ya se revisó al guardar: no hubo lectura de la que dudar.
    unmatched: false,
})

export const emptyItem = (id: number): DraftItem => ({
    id,
    readName: null,
    shownName: '',
    name: '',
    quantity: '1',
    unitPrice: '',
    regularPrice: '',
    total: '',
    needsReview: false,
    reasons: [],
})

export function draftSum(draft: Draft) {
    return sumOf(draft.items.map((i) => ({ total: parseAmount(i.total) ?? 0 })))
}

export function draftMatches(draft: Draft) {
    const total = parseAmount(draft.total)
    const sum = cents(draftSum(draft)) + cents(draft.taxApart ?? 0)
    return total !== null && draft.items.length > 0 && sum === cents(total)
}

const positive = (text: string) => (parseAmount(text) ?? 0) > 0

/** Campos de un producto que impiden guardar, con lo que hay que hacer. */
export function invalidFields(item: DraftItem) {
    const checks = [
        ['name', !!item.name.trim(), 'escribe el nombre.'],
        ['quantity', positive(item.quantity), 'la cantidad debe ser mayor a 0.'],
        ['unitPrice', positive(item.unitPrice), 'escribe el precio.'],
        [
            'regularPrice',
            !item.regularPrice || positive(item.regularPrice),
            'revisa el precio normal o déjalo vacío.',
        ],
        ['total', positive(item.total), 'escribe el importe.'],
    ] as const
    return checks.flatMap(([field, ok, message]) => (ok ? [] : [{ field, message }]))
}

export const figures = (item: DraftItem) => `${item.quantity}|${item.unitPrice}|${item.total}`

export function arithmeticFails(item: DraftItem) {
    const [q, u, t] = [item.quantity, item.unitPrice, item.total].map(parseAmount)
    return q !== null && u !== null && t !== null && !fitsArithmetic(q, u, t)
}

/** Primer problema que impide guardar, con el id del campo que hay que corregir. */
export function findProblem(draft: Draft): { field: string; message: string } | null {
    if (draft.date && !isRealDate(draft.date))
        return { field: 'date', message: 'Revisa la fecha o déjala vacía.' }
    if (draft.items.length === 0) return { field: 'add', message: 'Agrega al menos un producto.' }
    for (const [index, item] of draft.items.entries()) {
        const [bad] = invalidFields(item)
        if (bad)
            return {
                field: `${bad.field}-${item.id}`,
                message: `Producto ${index + 1}: ${bad.message}`,
            }
    }
    if (!positive(draft.total)) return { field: 'total', message: 'Escribe el total del ticket.' }
    return null
}

export function toResult(draft: Draft) {
    const total = parseAmount(draft.total)
    // Un precio sin su impuesto no se puede comparar con los demás: se guarda, no se publica.
    const untaxed = !!draft.taxApart && draftMatches(draft)
    const items = draft.items.map((item) => {
        // Lo que leyó la cámara, solo si la persona lo cambió: así aprenden los demás.
        const read = item.readName
        // Lo que ya venía propuesto no es una corrección suya: contaría dos veces.
        const name = item.name.trim()
        const fixed = read && read !== UNNAMED && read !== name && item.shownName !== name
        const unitPrice = parseAmount(item.unitPrice)!
        const regularPrice = parseAmount(item.regularPrice)
        return {
            name: item.name.trim(),
            quantity: parseAmount(item.quantity)!,
            unitPrice,
            regularPrice,
            ...(item.promo && (regularPrice ?? 0) > unitPrice && { promo: item.promo }),
            total: parseAmount(item.total)!,
            needsReview:
                item.needsReview || untaxed || !!draft.spendOnly || CHARGE.test(plain(item.name)),
            ...(fixed && { readName: read }),
        }
    })
    const city = draft.city ? tidyCity(draft.city) : null
    return {
        ...(city && !draft.online && { city }),
        ...(draft.online && { online: true as const }),
        ...(draft.readMatched !== undefined && { readMatched: draft.readMatched }),
        store: draft.store.trim() || null,
        date: draft.date || null,
        total,
        totalMatches: sumMatches(items, total),
        items,
    }
}
