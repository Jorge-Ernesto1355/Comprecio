/** Cuándo una lectura no deja ninguna duda y se puede guardar sin preguntar. */
import { findOddDate } from '@/app/tickets/escanear/odd-date'
import { arithmeticFails, draftMatches, findProblem, toResult, type Draft } from './draft'
import { findRepeated } from './duplicate'
import { findOddPrice } from './odd-price'
import type { Reading } from './parse'
import type { SavedTicket } from './storage'

export function isCertain(reading: Reading, draft: Draft, saved: SavedTicket[], now = new Date()) {
    const clean =
        !reading.next &&
        !draft.several &&
        // Cualquier otro documento trae un aviso que la persona debe leer.
        reading.kind === 'ticket' &&
        !!draft.store.trim() &&
        !!reading.ticket.store &&
        !reading.maybeStores.length &&
        !!draft.date &&
        !findOddDate(draft.date, now) &&
        !findProblem(draft) &&
        draftMatches(draft) &&
        !draft.unmatched &&
        !draft.shifted &&
        !draft.savingsDoubt &&
        !draft.taxApart &&
        draft.items.every(
            (item) => !item.needsReview && !item.reasons.length && !arithmeticFails(item),
        )
    if (!clean) return false
    const result = toResult(draft)
    return !findRepeated(result, saved) && !findOddPrice(result.items, saved)
}
