import type { TicketItem } from './types'

export const cents = (amount: number) => Math.round(amount * 100)

/** Cantidad x precio = importe, con el redondeo que hacen las cajas registradoras. */
export function fitsArithmetic(quantity: number, unitPrice: number, total: number) {
    // El precio impreso viene redondeado, así que el error crece con la cantidad.
    const tolerance = quantity === 1 ? 0.001 : quantity * 0.005 + 0.011
    return Math.abs(quantity * unitPrice - total) <= tolerance
}

export const sumOf = (items: Pick<TicketItem, 'total'>[]) =>
    items.reduce((sum, item) => sum + cents(item.total), 0) / 100

export const sumMatches = (items: Pick<TicketItem, 'total'>[], total: number | null) =>
    total !== null && items.length > 0 && cents(sumOf(items)) === cents(total)
