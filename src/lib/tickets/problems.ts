/**
 * Qué salió mal en un borrador. Se calcula de nuevo en cada cambio: así una corrección que crea
 * o resuelve otro problema se ve al momento.
 */
import {
    arithmeticFails,
    draftMatches,
    draftSum,
    figures,
    invalidFields,
    parseAmount,
    type Draft,
    type DraftItem,
} from './draft'
import { isRealDate } from './header'
import { cents, fitsArithmetic } from './math'
import { PROMOS, type Promo } from '../promos'
import type { NumberField, Reason } from './parse'

export type FieldName = 'name' | NumberField
export type ProblemKey = 'empty' | 'sum' | 'date' | 'savings' | 'list' | `item-${number}`

export const money = (value: number) =>
    value.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })

export const LABELS: Record<FieldName, string> = {
    name: 'Nombre',
    quantity: 'Cantidad',
    unitPrice: 'Precio pagado',
    total: 'Importe',
    regularPrice: 'Precio normal',
}

export const SHIFTED = 'El papel se ve corrido: los precios pueden estar en otro producto.'

export const SEVERAL =
    'Parece que hay dos tickets en la foto y no los pudimos separar. Solo leímos el primero: toma una foto de cada uno.'

export const taxNote = (tax: number) =>
    `Este ticket cobra el impuesto aparte (${money(tax)}): sus precios no lo traen. Se guarda en tus gastos, pero no se usa para comparar tiendas.`

/** La cuenta no da y la persona todavía no la dio por buena. */
export const arithmeticWarns = (item: DraftItem) =>
    arithmeticFails(item) && item.accepted !== figures(item)

/** El producto está marcado, pero solo por una duda de todo el ticket. */
const onlyTicketDoubt = (item: DraftItem, draft: Draft) =>
    item.needsReview &&
    item.reasons.length === 0 &&
    (draft.unmatched ||
        draft.shifted ||
        draft.several ||
        (draft.savingsDoubt && !!item.regularPrice))

export const hasItemProblem = (item: DraftItem, draft: Draft) =>
    invalidFields(item).length > 0 ||
    arithmeticWarns(item) ||
    // Marcado sin motivo conocido: se muestra, nunca se esconde.
    (item.needsReview && !onlyTicketDoubt(item, draft))

/** Dudas de todo el ticket que alcanzan a este producto, dichas para la persona. */
export const ticketDoubts = (item: DraftItem, draft: Draft) => [
    ...(draft.unmatched ? ['La suma no cuadraba al leer: compara este producto.'] : []),
    ...(draft.shifted ? ['El papel se ve corrido: confirma que este precio es suyo.'] : []),
    ...(draft.several ? [SEVERAL] : []),
    ...(draft.taxApart ? [taxNote(draft.taxApart)] : []),
    ...(draft.savingsDoubt && item.regularPrice
        ? ['El ahorro impreso no comprueba este precio normal.']
        : []),
]

/** Productos cuyo precio normal no se pudo comprobar con el ahorro impreso. */
export const savingsItems = (draft: Draft) =>
    draft.items.filter((i) => draft.savingsDoubt && i.regularPrice && onlyTicketDoubt(i, draft))

/** Productos que solo esperan un vistazo porque la duda era de la suma o del orden. */
export const listItems = (draft: Draft) =>
    draft.items.filter((i) => onlyTicketDoubt(i, draft) && !(draft.savingsDoubt && i.regularPrice))

/** Todo lo que falta por resolver. `held` son las tarjetas que la persona aún está usando. */
export function findProblems(draft: Draft, held: { has(key: ProblemKey): boolean }) {
    const open = (key: ProblemKey, wrong: boolean) => (wrong || held.has(key) ? [key] : [])
    const matches = draftMatches(draft)
    return [
        ...open('empty', draft.items.length === 0),
        ...open('sum', draft.items.length > 0 && !matches),
        ...open('date', !!draft.date && !isRealDate(draft.date)),
        ...draft.items.flatMap((i) => open(`item-${i.id}`, hasItemProblem(i, draft))),
        ...(savingsItems(draft).length ? (['savings'] as const) : []),
        // Mientras la suma no cuadre no se ofrece darlos por buenos en bloque.
        ...(matches && listItems(draft).length ? (['list'] as const) : []),
    ]
}

export interface Fix {
    label: string
    apply: Partial<DraftItem>
}

export interface Cause {
    /** Para la fila compacta. */
    short: string
    message: string
    fields: FieldName[]
    fix?: Fix
    reason?: Reason
}

const toMoney = (value: number) => value.toFixed(2)

function describe(reason: Reason, item: DraftItem): Omit<Cause, 'reason'> {
    const total = parseAmount(item.total) ?? 0
    switch (reason.kind) {
        case 'name':
            return {
                short: 'Nombre dudoso',
                message: 'El nombre no se lee bien.',
                fields: ['name'],
            }
        case 'blurry': {
            const which = reason.fields.map((f) => LABELS[f].toLowerCase()).join(' y ')
            return {
                short: 'Número borroso',
                message: `Se ve borroso en la foto: ${which}. Compáralo con tu ticket.`,
                fields: reason.fields,
            }
        }
        case 'amount':
            return {
                short: 'Número imposible',
                message: 'La foto dio un número en cero o negativo.',
                fields: ['quantity', 'unitPrice', 'total'],
            }
        case 'unchecked':
            return {
                short: 'Cantidad sin comprobar',
                message: 'No se pudo comprobar cuántos fueron. Revisa la cantidad.',
                fields: ['quantity'],
            }
        case 'offer':
            return {
                short: 'Oferta dudosa',
                message: 'Dice oferta, pero el precio normal no se entendió.',
                fields: ['unitPrice', 'regularPrice'],
            }
        case 'maybeOffer':
            return {
                short: '¿Era oferta?',
                message: `Antes del precio pagado hay uno mayor, ${money(reason.price)}. ¿Era una oferta?`,
                fields: ['unitPrice'],
                fix: {
                    label: `Sí, el precio normal era ${money(reason.price)}`,
                    apply: { regularPrice: toMoney(reason.price) },
                },
            }
        case 'discount':
            return {
                short: 'Descuento restado',
                message: `Le restamos un descuento${item.promo ? ` (${PROMOS[item.promo]})` : ''}: el importe era ${money(reason.before)} y quedó en ${money(total)}.`,
                fields: ['total', 'regularPrice'],
            }
        case 'times': {
            if (reason.loose)
                return {
                    short: 'Renglón sin dueño',
                    message: `Hay un renglón «${reason.quantity} × ${money(reason.price)}» y no se sabe de qué producto es.`,
                    fields: ['quantity', 'unitPrice', 'total'],
                }
            const result = Math.round(reason.quantity * reason.price * 100) / 100
            return {
                short: 'La cuenta no da',
                message: `El ticket dice ${reason.quantity} × ${money(reason.price)}, que no coincide con el importe.`,
                fields: ['quantity', 'unitPrice', 'total'],
                fix: {
                    label: `Usar ${reason.quantity} × ${money(reason.price)} = ${money(result)}`,
                    apply: {
                        quantity: String(reason.quantity),
                        unitPrice: toMoney(reason.price),
                        total: toMoney(result),
                    },
                },
            }
        }
        case 'unclear':
            return {
                short: 'Cantidad confusa',
                message: 'Hay algo como «2X» junto al precio y no se sabe cuántos fueron.',
                fields: ['quantity', 'unitPrice'],
            }
        case 'weight':
            return {
                short: 'Peso distinto',
                message: `El ticket marca ${reason.weight} kg y la cantidad leída es otra.`,
                fields: ['quantity', 'unitPrice'],
                fix:
                    reason.weight > 0 && total > 0
                        ? {
                              // El botón dice todo lo que cambia: también el precio.
                              label: `Usar ${reason.weight} kg × ${money(total / reason.weight)} = ${money(total)}`,
                              apply: {
                                  quantity: String(reason.weight),
                                  unitPrice: toMoney(total / reason.weight),
                              },
                          }
                        : undefined,
            }
        case 'differs': {
            if (reason.other === undefined)
                return {
                    short: 'Dos lecturas distintas',
                    message: `Hay productos con este mismo nombre y las dos lecturas no coinciden: compara ${LABELS[reason.field].toLowerCase()} con tu ticket.`,
                    fields: [reason.field],
                }
            const other = reason.other === null ? '' : String(reason.other)
            const shown = reason.other === null ? 'sin dato' : other
            return {
                short: 'Dos lecturas distintas',
                message: `Leímos la foto dos veces y ${LABELS[reason.field].toLowerCase()} no coincide: ${item[reason.field] || 'sin dato'} o ${shown}.`,
                fields: [reason.field],
                fix: {
                    label:
                        reason.other === null
                            ? `Dejar ${LABELS[reason.field].toLowerCase()} vacío`
                            : `Usar ${LABELS[reason.field].toLowerCase()} ${reason.field === 'quantity' ? other : money(reason.other)}`,
                    apply: {
                        [reason.field]:
                            reason.other === null || reason.field === 'quantity'
                                ? other
                                : toMoney(reason.other),
                    },
                },
            }
        }
        case 'learned':
            return {
                short: 'Nombre parecido',
                message: `Se parece a uno que ya corregiste. En la foto dice «${reason.read}».`,
                fields: ['name'],
                fix: { label: `No, es «${reason.read}»`, apply: { name: reason.read } },
            }
    }
}

const oneDigitApart = (a: number, b: number) => {
    const [x, y] = [String(a), String(b)]
    return x.length === y.length && [...x].filter((digit, i) => digit !== y[i]).length === 1
}

/**
 * El único producto cuyo importe, corregido de una forma creíble, hace cuadrar la suma. Con dos
 * posibles no se adivina. Nunca cambia nada solo: es un botón.
 */
export function findSuspect(draft: Draft) {
    const total = parseAmount(draft.total)
    if (total === null || draftMatches(draft)) return null
    const missing = cents(total) - cents(draftSum(draft))
    const options = draft.items.flatMap((item) => {
        const [q, u, t] = [item.quantity, item.unitPrice, item.total].map(
            (v) => parseAmount(v) ?? 0,
        )
        const [was, wanted] = [cents(t), cents(t) + missing]
        if (was <= 0 || wanted <= 0) return []
        const rank =
            fitsArithmetic(q, u, wanted / 100) && !fitsArithmetic(q, u, t)
                ? 0
                : [10, 100].some((n) => was === wanted * n || wanted === was * n)
                  ? 1
                  : oneDigitApart(was, wanted)
                    ? 2
                    : null
        if (rank === null) return []
        const each = wanted / q
        return [
            {
                item,
                rank,
                message: `Con ${money(wanted / 100)} en «${item.name}», en vez de ${money(t)}, la suma cuadra.`,
                apply: {
                    total: toMoney(wanted / 100),
                    // El precio también estaba mal si la cuenta daba con el importe equivocado.
                    ...(rank > 0 && Number.isInteger(each) && { unitPrice: toMoney(each / 100) }),
                } satisfies Partial<DraftItem>,
            },
        ]
    })
    const best = options.filter((o) => o.rank === Math.min(...options.map((x) => x.rank)))
    return best.length === 1 ? best[0] : null
}

/** 2x1, 3x2 y 4x3: se pagan menos piezas de las que se llevan. */
function findPromo(item: DraftItem): Cause | null {
    const [taken, price, total] = [item.quantity, item.unitPrice, item.total].map(
        (text) => parseAmount(text) ?? 0,
    )
    const group = [2, 3, 4].find(
        (size) =>
            taken > 0 &&
            taken % size === 0 &&
            cents(total) === cents((taken / size) * (size - 1) * price),
    )
    if (!group || total <= 0) return null
    const each = total / taken
    return {
        short: `¿Era ${group}x${group - 1}?`,
        // Si la lectura ya dudaba de la cuenta, esto lo explica.
        reason: item.reasons.find((reason) => reason.kind === 'times'),
        message: `Llevaste ${taken} y pagaste ${(taken / group) * (group - 1)}.`,
        fields: ['unitPrice', 'regularPrice'],
        fix: {
            label: `Sí, era ${group}x${group - 1}: ${money(each)} cada uno`,
            apply: {
                unitPrice: toMoney(each),
                regularPrice: toMoney(price),
                promo: `${group as 2 | 3 | 4}x${(group - 1) as 1 | 2 | 3}` as Promo,
            },
        },
    }
}

/** Todos los motivos de un producto: los de la lectura y los de lo que hay escrito ahora. */
export function itemCauses(item: DraftItem): Cause[] {
    const causes: Cause[] = item.needsReview
        ? item.reasons.map((reason) => ({ ...describe(reason, item), reason }))
        : []
    for (const bad of invalidFields(item))
        causes.push({
            short: `Falta ${LABELS[bad.field].toLowerCase()}`,
            message: `Para guardar: ${bad.message}`,
            fields: [bad.field],
        })
    if (arithmeticWarns(item)) {
        const [q, u] = [item.quantity, item.unitPrice].map((v) => parseAmount(v)!)
        const result = Math.round(q * u * 100) / 100
        const promo = findPromo(item)
        if (promo) causes.push(promo)
        causes.push({
            short: 'La cuenta no da',
            message: 'Cantidad por precio no da el importe.',
            fields: ['quantity', 'unitPrice', 'total'],
            fix:
                cents(result) > 0
                    ? {
                          label: `Poner importe ${money(result)}`,
                          apply: { total: toMoney(result) },
                      }
                    : undefined,
        })
    }
    if (causes.length === 0 && item.needsReview)
        causes.push({
            short: 'Sin comprobar',
            message: 'No se pudo comprobar este producto. Compáralo con tu ticket.',
            fields: ['name', 'quantity', 'unitPrice', 'total'],
        })
    return causes
}
