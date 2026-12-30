/** Une las lecturas de un ticket largo que no cupo en una sola foto. */
import { distance, simplify } from './learning'
import { cents, sumMatches } from './math'
import type { Reading, Region } from './parse'
import type { TicketItem } from './types'

/** Más que esto repetido entre dos fotos no hace falta buscarlo. */
const MAX_OVERLAP = 60

/** El mismo renglón leído dos veces: mismos números y un nombre casi igual. */
function same(a: TicketItem, b: TicketItem) {
    if (cents(a.total) !== cents(b.total) || a.quantity !== b.quantity) return false
    const [x, y] = [simplify(a.name), simplify(b.name)]
    return distance(x, y) <= Math.max(x.length, y.length) * 0.3
}

interface Cut {
    /** Renglones que se quedan de la primera, y desde cuál sigue la segunda. */
    keep: number
    from: number
    repeated: number
}

/**
 * Todas las formas creíbles de encimar el final de una con el principio de la otra. El renglón de
 * la orilla puede venir cortado: se descarta solo si hay por lo menos dos repetidos que lo prueben.
 */
function overlaps(first: TicketItem[], second: TicketItem[]): Cut[] {
    const cuts: Cut[] = [{ keep: first.length, from: 0, repeated: 0 }]
    for (const tail of [0, 1]) {
        for (const start of [0, 1]) {
            const end = first.length - tail
            const longest = Math.min(end, second.length - start, MAX_OVERLAP)
            for (let k = tail + start ? 2 : 1; k <= longest; k++) {
                const equal = Array.from({ length: k }).every((_, i) =>
                    same(first[end - k + i], second[start + i]),
                )
                if (equal) cuts.push({ keep: end, from: start + k, repeated: k })
            }
        }
    }
    return cuts.sort((a, b) => b.repeated - a.repeated)
}

/** La segunda lectura trae sus fotos detrás de las que ya había. */
const shift = (region: Region | null, by: number) =>
    region && { ...region, photo: (region.photo ?? 0) + by }

const later = (reading: Reading, by: number): Reading => ({
    ...reading,
    regions: reading.regions.map((r) => shift(r, by)),
    next: reading.next && later(reading.next, by),
})

/** Los otros tickets que salieron en cualquiera de las fotos. */
const chain = (a?: Reading, b?: Reading): Reading | undefined =>
    a ? { ...a, next: chain(a.next, b) } : b

export function joinReadings(known: Reading, added: Reading): Reading {
    const photos = known.photos ?? 1
    const moved = later(added, photos)
    // El total va al final: si solo lo trae la que ya estaba, la nueva es la de arriba.
    const swapped = known.ticket.total !== null && added.ticket.total === null
    const [first, second] = swapped ? [moved, known] : [known, moved]
    const total = second.ticket.total ?? first.ticket.total

    const cuts = overlaps(first.ticket.items, second.ticket.items)
    const joinItems = ({ keep, from }: Cut) => [
        ...first.ticket.items.slice(0, keep),
        ...second.ticket.items.slice(from),
    ]
    // Dos compras iguales seguidas parecen un renglón repetido: la suma dice cuál de las dos fue.
    const cut = cuts.find((c) => sumMatches(joinItems(c), total)) ?? cuts[0]
    const pick = <T>(a: T[], b: T[]) => [...a.slice(0, cut.keep), ...b.slice(cut.from)]

    const items = joinItems(cut)
    const reasons = pick(first.reasons, second.reasons)
    const totalMatches = sumMatches(items, total)
    const shifted = first.shifted || second.shifted
    const several = first.several || second.several
    const savingsDoubt = first.savingsDoubt || second.savingsDoubt
    return {
        ticket: {
            store: first.ticket.store ?? second.ticket.store,
            date: second.ticket.date ?? first.ticket.date,
            total,
            totalMatches,
            items: items.map((item, i) => ({
                ...item,
                needsReview:
                    reasons[i].length > 0 ||
                    !totalMatches ||
                    shifted ||
                    several ||
                    (savingsDoubt && item.regularPrice !== null),
            })),
        },
        storeKeys: first.storeKeys.length ? first.storeKeys : second.storeKeys,
        reasons,
        regions: pick(first.regions, second.regions),
        shifted,
        several,
        savingsDoubt,
        // Con el impuesto aparte la suma no da y todo queda por revisar: es lo seguro.
        taxApart: null,
        foreign: false,
        kind: first.kind === 'ticket' ? second.kind : first.kind,
        city: first.city ?? second.city,
        maybeStores: first.maybeStores.length ? first.maybeStores : second.maybeStores,
        chain: first.chain ?? second.chain,
        photos: photos + 1,
        next: chain(known.next, moved.next),
    }
}
