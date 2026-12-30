import type { Promo } from '../promos'

export interface TicketItem {
    /** Texto del producto como viene impreso, sin el código interno de la tienda. */
    name: string
    /** Piezas o kilos. */
    quantity: number
    /** Lo que de verdad se pagó por unidad: precio de oferta o neto con impuestos si existen. */
    unitPrice: number
    /** Precio normal, solo cuando el ticket muestra una oferta. */
    regularPrice: number | null
    /** Qué había que cumplir para ese precio, si el ticket lo dice. */
    promo?: Promo
    total: number
    /** true cuando la lectura no se pudo comprobar y la persona debe revisarla. */
    needsReview: boolean
}

export interface ParsedTicket {
    /** null si el nombre de la tienda no se ve en la foto. */
    store: string | null
    /** AAAA-MM-DD, o null si la fecha está cortada. Nunca se inventa. */
    date: string | null
    items: TicketItem[]
    total: number | null
    /** true cuando la suma de los productos coincide con el total impreso. */
    totalMatches: boolean
}
