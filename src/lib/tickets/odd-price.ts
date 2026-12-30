/** Avisa de un precio muy distinto al que esta persona ya pagó por lo mismo. */
import { simplify } from './learning'
import { money } from './problems'
import type { SavedTicket } from './storage'
import type { ParsedTicket } from './types'

/** Los mismos límites con los que el servidor deja de comparar un precio. */
const MIN_RATIO = 0.4
const MAX_RATIO = 2.5

const when = (ticket: SavedTicket) => ticket.date ?? ticket.savedAt.slice(0, 10)

/** El aviso del primer precio raro, o null. Se compara con la compra más reciente. */
export function findOddPrice(
    items: ParsedTicket['items'],
    saved: SavedTicket[],
    except?: string,
): string | null {
    const past = saved
        .filter((ticket) => ticket.id !== except)
        .sort((a, b) => when(b).localeCompare(when(a)))
        .flatMap((ticket) => ticket.items)
        .filter((item) => !item.needsReview && item.unitPrice > 0)
    for (const { name, unitPrice } of items) {
        const before = past.find((item) => simplify(item.name) === simplify(name))?.unitPrice
        if (!before) continue
        const ratio = unitPrice / before
        if (ratio < MIN_RATIO || ratio > MAX_RATIO)
            return `${name}: escribiste ${money(unitPrice)} y la última vez pagaste ${money(before)}.`
    }
    return null
}
