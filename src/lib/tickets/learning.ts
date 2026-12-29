/**
 * Lo que la persona corrige (nombre de la tienda y de productos) se aplica a los siguientes
 * tickets de esa tienda. Nunca se aprenden ni se cambian cantidades o precios.
 */
import type { ParsedTicket } from './types'

export interface Learned {
    /** seña de la tienda -> nombre corregido */
    stores: Record<string, string>
    /** seña de la tienda -> nombre leído (simplificado) -> nombre corregido */
    names: Record<string, Record<string, string>>
}

export const emptyLearned = (): Learned => ({ stores: {}, names: {} })

const MAX_NAMES_PER_STORE = 500

export const simplify = (text: string) =>
    text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')

function distance(a: string, b: string) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i)
    for (let i = 1; i <= a.length; i++) {
        const next = [i]
        for (let j = 1; j <= b.length; j++) {
            next[j] = Math.min(
                next[j - 1] + 1,
                row[j] + 1,
                row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
            )
        }
        row = next
    }
    return row[b.length]
}

/** Señas guardadas que corresponden a esta tienda; el RFC puede traer una letra mal leída. */
function knownKeys(keys: string[], saved: Record<string, unknown>) {
    return keys.flatMap((key) => {
        if (Object.hasOwn(saved, key)) return [key]
        if (!key.startsWith('rfc:')) return []
        const close = Object.keys(saved).filter(
            (other) => other.startsWith('rfc:') && distance(other, key) <= 1,
        )
        return close.length === 1 ? close : []
    })
}

function findName(read: string, names: Record<string, string>) {
    const wanted = simplify(read)
    if (Object.hasOwn(names, wanted)) return names[wanted]
    // Parecido y con los mismos números: "1/40gr" y "1/90gr" son productos distintos.
    const digits = wanted.replace(/\D/g, '')
    const close = Object.keys(names).filter(
        (other) =>
            other.replace(/\D/g, '') === digits &&
            1 - distance(wanted, other) / Math.max(wanted.length, other.length, 1) >= 0.88,
    )
    const matches = new Set(close.map((other) => names[other]))
    return matches.size === 1 ? [...matches][0] : null
}

export function applyLearning(
    ticket: ParsedTicket,
    keys: string[],
    learned: Learned,
): ParsedTicket {
    const storeKey = knownKeys(keys, learned.stores)[0]
    const names = Object.assign(
        {},
        ...knownKeys(keys, learned.names)
            .toReversed()
            .map((key) => learned.names[key]),
    ) as Record<string, string>
    return {
        ...ticket,
        store: storeKey ? learned.stores[storeKey] : ticket.store,
        items: ticket.items.map((item) => ({
            ...item,
            name: findName(item.name, names) ?? item.name,
        })),
    }
}

export interface Correction {
    keys: string[]
    readStore: string | null
    store: string | null
    /** Solo nombres: lo que leyó la cámara y lo que la persona dejó. */
    names: { read: string; final: string }[]
}

export function learn(learned: Learned, { keys, readStore, store, names }: Correction): Learned {
    const next: Learned = { stores: { ...learned.stores }, names: { ...learned.names } }
    // Con sucursal, el nombre no se extiende a las demás tiendas de la misma empresa.
    const branches = keys.filter((key) => key.startsWith('suc:'))
    const storeTargets = branches.length ? branches : keys
    for (const key of keys) {
        if (store && storeTargets.includes(key) && (store !== readStore || next.stores[key]))
            next.stores[key] = store
        const known = { ...next.names[key] }
        for (const { read, final } of names) {
            const wanted = simplify(read)
            if (!wanted || !final.trim()) continue
            delete known[wanted]
            if (final.trim() !== read) known[wanted] = final.trim()
        }
        const entries = Object.entries(known).slice(-MAX_NAMES_PER_STORE)
        if (entries.length) next.names[key] = Object.fromEntries(entries)
        else delete next.names[key]
    }
    return next
}
