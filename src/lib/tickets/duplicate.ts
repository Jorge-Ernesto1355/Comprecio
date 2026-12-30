import { simplify } from './learning'
import { cents } from './math'
import type { SavedTicket } from './storage'
import type { ParsedTicket } from './types'

type Compared = Pick<ParsedTicket, 'store' | 'date' | 'total' | 'items'>

const amounts = (ticket: Compared) =>
    [ticket.total ?? 0, ...ticket.items.map((item) => item.total).sort((a, b) => a - b)]
        .map(cents)
        .join()

const either = (a: string, b: string) => !a || !b || a === b

/** Un producto igual basta: la cámara lee distinto el mismo ticket, pero no todo. */
const sharesItem = (a: Compared, b: Compared) => {
    const key = (item: Compared['items'][number]) => `${cents(item.total)} ${simplify(item.name)}`
    const names = new Set(a.items.map(key))
    return b.items.some((item) => names.has(key(item)))
}

/** Con 3 productos o más, todos iguales, lo raro sería que fuera otra compra. */
const identical = (a: Compared, b: Compared) => {
    const names = (ticket: Compared) =>
        ticket.items
            .map((item) => simplify(item.name))
            .sort()
            .join('|')
    return a.items.length >= 3 && names(a) === names(b)
}

/**
 * El ticket ya guardado que parece el mismo: mismos importes, algún producto igual y, si se
 * saben, misma tienda y fecha. La fecha puede cambiar si todo lo demás es idéntico.
 */
export function findRepeated(ticket: Compared, saved: SavedTicket[], except?: string) {
    return saved.find(
        (other) =>
            other.id !== except &&
            amounts(other) === amounts(ticket) &&
            sharesItem(other, ticket) &&
            either(simplify(other.store ?? ''), simplify(ticket.store ?? '')) &&
            (either(other.date ?? '', ticket.date ?? '') || identical(other, ticket)),
    )
}
