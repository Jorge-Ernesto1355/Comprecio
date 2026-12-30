/** Qué documento es. Se decide antes de revisar: no todo papel con precios es una compra. */

export type Kind =
    | 'ticket'
    | 'voucher'
    | 'invoice'
    | 'note'
    | 'restaurant'
    | 'fuel'
    | 'service'
    | 'quote'
    | 'online'
    | 'label'
    | 'flyer'
    | 'refund'
    | 'reprint'
    | 'foreign'

/** No se guardan: no hay una compra que comparar. */
export const REJECTED = {
    voucher:
        'Eso es el comprobante de la tarjeta: no trae los productos. Toma la foto del ticket de la compra.',
    service: 'Eso es una recarga o el pago de un servicio: no hay productos que comparar.',
    quote: 'Eso es una cotización, no una compra. Toma la foto del ticket cuando ya hayas pagado.',
    label: 'Eso parece una etiqueta de precio. Comprecio solo toma precios de tickets de compra.',
    flyer: 'Eso parece un folleto de ofertas. Comprecio solo toma precios de tickets de compra.',
    refund: 'Eso es una devolución, no una compra. No la guardamos para no contar mal tu gasto.',
    foreign:
        'Este ticket no parece de México. Comprecio solo compara precios de tiendas de México, en pesos.',
} as const

/** Se guardan en los gastos de la persona, pero sus precios no se comparan. */
export const SPEND_ONLY = new Set<Kind>(['restaurant', 'fuel'])

export const KIND_NOTES: Partial<Record<Kind, string>> = {
    invoice:
        'Es una factura: sus precios pueden venir sin impuesto. Revisa que la suma dé el total.',
    note: 'Es una nota de venta. Revisa cada producto: las notas se leen con menos seguridad.',
    restaurant:
        'Es un consumo de restaurante. Se guarda en tus gastos, pero sus precios no se comparan.',
    fuel: 'Es una carga de gasolina. Se guarda en tus gastos, pero su precio no se compara.',
    online: 'Es un pedido en línea. Sus precios se guardan aparte de los de la tienda.',
    reprint: 'Es una reimpresión. Si ya habías guardado este ticket, no lo guardes otra vez.',
}

/**
 * Cargos que no son un producto: cuentan en el total, pero no se comparan. «BOLSA BASURA» y
 * «ENVASE HERMETICO» sí son productos: esas palabras solo cuentan si van solas.
 */
export const CHARGE =
    /^\W*(\d+ +)?(((COBRO|CARGO|COSTO|IMPORTE|PAGO) (DE |POR )?)?(REDONDEO|DONATIVO|DONACION|PROPINA|COMISION|ENVIO|SERV(ICIO)? A DOMICILIO|DEPOSITO( DE| POR)? ENVASES?|ENVASES? RETORNABLES?|BOLSA (CAMISETA|REUTILIZABLE|ECOLOGICA|DE MANO))|RECARGA|TIEMPO AIRE|TAE)\b|^\W*(\d+ +)?(BOLSA|ENVASE|DEPOSITO)( (CHICA|GRANDE|MEDIANA))?[\s\d.$]*$/
/** Recargas y recibos. */
const SERVICE =
    /RECARGA|TIEMPO AIRE|\bTAE\b|PAGO (DE )?(SERV|CFE|TELMEX|AGUA|LUZ|GAS|IZZI|TOTALPLAY|MEGACABLE|INFONAVIT|TELEVIA)|DEPOSITO (A )?(CUENTA|TARJETA)/

const count = (lines: string[], ...signs: RegExp[]) =>
    signs.filter((sign) => lines.some((line) => sign.test(line))).length

export interface Facts {
    items: string[]
    total: number | null
    /** Ya se vio otra moneda en el total. */
    foreign: boolean
}

/** `lines` en mayúsculas y sin acentos. Las señas sueltas no bastan: muchas salen en un pie. */
export function documentKind(lines: string[], { items, total, foreign }: Facts): Kind {
    const says = (...signs: RegExp[]) => count(lines, ...signs)
    const mexican = says(/\bR\.?F\.?C\b/, /\bI\.?V\.?A\b/, /DE C\.? ?V\b/, /\bC\.?P\.? ?\d{5}/)
    if (
        foreign ||
        (!mexican && says(/\b(RUC|CUIT|NIT|RUT|NIF|CIF)\b\W*[A-Z]?\d/, /\bIGV\b/, /SALES TAX/) > 0)
    )
        return 'foreign'
    // "DEVOLUCIONES EN 30 DIAS" sale en cualquier pie: solo cuenta como título.
    if (
        says(
            /^\W*(TICKET |VALE |NOTA |COMPROBANTE )?(DE |POR )*(DEVOLUCION|REEMBOLSO|NOTA DE CREDITO|(VENTA|TICKET) CANCELAD[AO])\W*(\S+\W*)?$/,
        )
    )
        return 'refund'
    if (says(/^\W*(COTIZACION|PRESUPUESTO)\b/, /VIGENCIA DE (LA|ESTA) COTIZACION/)) return 'quote'
    const card = says(
        /AUTORIZACION|\bAUT\b\W*\d/,
        /AFILIACION/,
        /\bAID\b|\bARQC\b/,
        /PAGARE/,
        /COPIA (DE )?(CLIENTE|COMERCIO)/,
        /TERMINAL|\bTVR\b/,
    )
    if (items.length === 0 && card >= 2) return 'voucher'
    if (items.length > 0 ? items.every((name) => SERVICE.test(name)) : says(SERVICE) && total)
        return 'service'
    if (total === null) {
        if (says(/VIGENCIA|VALID[AO]S? (DEL|HASTA|EN)/, /AGOTAR EXISTENCIAS/, /\bOFERTAS?\b/) >= 2)
            return 'flyer'
        if (items.length <= 1 && lines.length <= 12 && says(/PRECIO|\$ ?\/|POR (KG|KILO|LT|PZA)/))
            return 'label'
    }
    if (
        says(
            /\bLITROS?\b|\bLTS?\b/,
            /\bMAGNA\b|\bPREMIUM\b|\bDIESEL\b/,
            /BOMBA|DESPACHADOR|PERMISO CRE|DISPENSARIO/,
        ) >= 3
    )
        return 'fuel'
    if (says(/\bMESA\b\W*\d/, /MESERO|MESERA/, /COMENSAL|\bPERSONAS\b\W*\d/, /PROPINA/) >= 2)
        return 'restaurant'
    if (
        says(
            /(NUMERO|NO|N) ?\.? ?(DE )?PEDIDO|\bPEDIDO\b ?#|#\d+.*PEDIDO/,
            /RESUMEN DE(L| TU) PEDIDO|DETALLES DEL PEDIDO|TU PEDIDO/,
            /ENVIO A|DIRECCION DE ENTREGA|FECHA DE ENTREGA|ENTREGADO|COSTO DE ENVIO/,
            /MI CARRITO|VOLVER A COMPRAR|SEGUIR (MI )?PEDIDO/,
        ) >= 2
    )
        return 'online'
    if (says(/FOLIO FISCAL/, /\bCFDI\b/, /SELLO DIGITAL/, /CADENA ORIGINAL/) >= 2) return 'invoice'
    if (says(/^\W*(NOTA DE (VENTA|REMISION)|REMISION)\b/)) return 'note'
    if (says(/^\W*(REIMPRESION|DUPLICADO|COPIA)\b/, /\bREIMPRES/)) return 'reprint'
    return 'ticket'
}
