/** Dos precios que la lectura pudo cambiar de lugar: la suma cuadra igual y solo se nota al comparar. */
import { z } from 'zod'
import { deviceToken, request } from '../api'
import type { SavedTicket } from './storage'
import type { TicketItem } from './types'

export type Swap = [number, number]

const schema = z.object({
    data: z.object({ swaps: z.array(z.tuple([z.number(), z.number()])) }),
})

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
        return swaps.filter((pair) => pair.every((i) => items[i]))
    } catch {
        // Sin internet no hay con qué comparar; el servidor los revisa otra vez al recibirlos.
        return []
    }
}

const withTotal = (item: TicketItem, total: number): TicketItem => {
    const unitPrice = Math.round((total / item.quantity) * 100) / 100
    const offer = item.regularPrice !== null && item.regularPrice > unitPrice
    return {
        ...item,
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
    for (const [a, b] of swaps) {
        next[a] = withTotal(items[a], items[b].total)
        next[b] = withTotal(items[b], items[a].total)
    }
    return next
}
