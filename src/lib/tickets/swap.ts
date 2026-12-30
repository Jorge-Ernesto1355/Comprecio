/** Dos precios que la lectura pudo cambiar de lugar: la suma cuadra igual y solo se nota al comparar. */
import * as z from 'zod/mini'
import { deviceToken, request } from '../api'
import type { SavedTicket } from './storage'
import type { TicketItem } from './types'

const swap = z.object({
    /** Dónde están los dos renglones. */
    items: z.tuple([z.number(), z.number()]),
    /** Se cambió el renglón entero (cantidad, precio e importe) y no solo el importe. */
    whole: z.boolean(),
})
export type Swap = z.infer<typeof swap>

const schema = z.object({ data: z.object({ swaps: z.array(swap) }) })

/** Se pregunta después de guardar, cuando el ticket de todos modos se comparte. Nunca falla. */
export async function findSwaps({ items }: SavedTicket): Promise<Swap[]> {
    try {
        const response = await request('/tickets/check', {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-device-token': deviceToken() },
            body: JSON.stringify({
                items: items.map(({ name, quantity, unitPrice, total }) => ({
                    name,
                    quantity,
                    unitPrice,
                    total,
                })),
            }),
        })
        const { swaps } = schema.parse(response).data
        return swaps.filter((found) => found.items.every((i) => items[i]))
    } catch {
        // Sin internet no hay con qué comparar; el servidor los revisa otra vez al recibirlos.
        return []
    }
}

const take = (item: TicketItem, other: TicketItem, whole: boolean): TicketItem => {
    const { total } = other
    const quantity = whole ? other.quantity : item.quantity
    const unitPrice = whole ? other.unitPrice : Math.round((total / quantity) * 100) / 100
    const offer = item.regularPrice !== null && item.regularPrice > unitPrice
    return {
        ...item,
        quantity,
        total,
        unitPrice,
        regularPrice: offer ? item.regularPrice : null,
        // La condición de la oferta era del otro precio.
        promo: undefined,
    }
}

/** Cada importe pasa al otro renglón: la suma del ticket no cambia. */
export function swapItems(items: TicketItem[], swaps: Swap[]): TicketItem[] {
    const next = [...items]
    for (const {
        items: [a, b],
        whole,
    } of swaps) {
        next[a] = take(items[a], items[b], whole)
        next[b] = take(items[b], items[a], whole)
    }
    return next
}
