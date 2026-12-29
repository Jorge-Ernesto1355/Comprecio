/** El ticket mientras la persona lo corrige: los números son texto para poder teclear a medias. */
import { cents, fitsArithmetic, sumOf } from './math'
import { isRealDate } from './header'
import type { ParsedTicket } from './types'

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
    total: string
    needsReview: boolean
}

export interface Draft {
    store: string
    date: string
    total: string
    items: DraftItem[]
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

export function toDraft(read: ParsedTicket, shown: ParsedTicket): Draft {
    return {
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
            total: showMoney(item.total),
            needsReview: item.needsReview,
        })),
    }
}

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
})

export function draftSum(draft: Draft) {
    return sumOf(draft.items.map((i) => ({ total: parseAmount(i.total) ?? 0 })))
}

export function draftMatches(draft: Draft) {
    const total = parseAmount(draft.total)
    return total !== null && draft.items.length > 0 && cents(draftSum(draft)) === cents(total)
}

export function arithmeticFails(item: DraftItem) {
    const [q, u, t] = [item.quantity, item.unitPrice, item.total].map(parseAmount)
    return q !== null && u !== null && t !== null && !fitsArithmetic(q, u, t)
}

/** Primer problema que impide guardar, con el id del campo que hay que corregir. */
export function findProblem(draft: Draft): { field: string; message: string } | null {
    const positive = (text: string) => (parseAmount(text) ?? 0) > 0
    if (draft.date && !isRealDate(draft.date))
        return { field: 'date', message: 'Revisa la fecha o déjala vacía.' }
    if (draft.items.length === 0) return { field: 'add', message: 'Agrega al menos un producto.' }
    for (const [index, item] of draft.items.entries()) {
        const problem = (field: string, message: string) => ({
            field: `${field}-${item.id}`,
            message: `Producto ${index + 1}: ${message}`,
        })
        if (!item.name.trim()) return problem('name', 'escribe el nombre.')
        if (!positive(item.quantity)) return problem('quantity', 'la cantidad debe ser mayor a 0.')
        if (!positive(item.unitPrice)) return problem('unitPrice', 'escribe el precio.')
        if (item.regularPrice && !positive(item.regularPrice))
            return problem('regularPrice', 'revisa el precio normal o déjalo vacío.')
        if (!positive(item.total)) return problem('total', 'escribe el importe.')
    }
    if (!positive(draft.total)) return { field: 'total', message: 'Escribe el total del ticket.' }
    return null
}

export function toResult(draft: Draft) {
    return {
        store: draft.store.trim() || null,
        date: draft.date || null,
        total: parseAmount(draft.total),
        totalMatches: draftMatches(draft),
        items: draft.items.map((item) => ({
            name: item.name.trim(),
            quantity: parseAmount(item.quantity)!,
            unitPrice: parseAmount(item.unitPrice)!,
            regularPrice: parseAmount(item.regularPrice),
            total: parseAmount(item.total)!,
            needsReview: item.needsReview,
        })),
    }
}
