/**
 * Lo que la persona corrige (nombre de la tienda y de productos) se aplica a los siguientes
 * tickets de esa tienda. Nunca se aprenden ni se cambian cantidades o precios.
 */
import type { ParsedTicket } from './types'

/** Nombre de relleno: no es un producto que se pueda aprender. */
export const UNNAMED = 'Producto sin nombre'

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

export function distance(a: string, b: string) {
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

/** El nombre aprendido para lo leído; exact es false si solo se le parece. */
function findName(read: string, names: Record<string, string>) {
    if (read === UNNAMED) return null
    const wanted = simplify(read)
    if (Object.hasOwn(names, wanted)) return { name: names[wanted], exact: true }
    // Parecido y con los mismos números: "1/40gr" y "1/90gr" son productos distintos.
    const digits = wanted.replace(/\D/g, '')
    const close = Object.keys(names)
        .filter((other) => other.replace(/\D/g, '') === digits)
        .map((other) => ({
            name: names[other],
            score: 1 - distance(wanted, other) / Math.max(wanted.length, other.length, 1),
        }))
        .filter(({ score }) => score >= 0.88)
    const best = Math.max(...close.map((c) => c.score))
    const matches = new Set(close.filter((c) => c.score === best).map((c) => c.name))
    // Dos nombres igual de cerca: no se adivina.
    return matches.size === 1 ? { name: [...matches][0], exact: false } : null
}

/** Los nombres que la persona ya corrigió en esta tienda: leído -> corregido. */
export const storeNames = (keys: string[], learned: Learned): Record<string, string> =>
    Object.assign(
        {},
        ...knownKeys(keys, learned.names)
            .toReversed()
            .map((key) => learned.names[key]),
    )

export function applyLearning(
    ticket: ParsedTicket,
    keys: string[],
    learned: Learned,
    /** Avisa qué nombres se aplicaron solo por parecido. */
    onSimilar?: (index: number) => void,
): ParsedTicket {
    const storeKey = knownKeys(keys, learned.stores)[0]
    const names = storeNames(keys, learned)
    return {
        ...ticket,
        store: storeKey ? learned.stores[storeKey] : ticket.store,
        items: ticket.items.map((item, index) => {
            const found = findName(item.name, names)
            if (!found) return item
            // Un parecido puede ser otro producto: la persona lo confirma.
            const needsReview = item.needsReview || !found.exact
            if (!found.exact) onSimilar?.(index)
            return { ...item, name: found.name, needsReview }
        }),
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
            if (!wanted || read === UNNAMED || !final.trim()) continue
            delete known[wanted]
            if (final.trim() !== read) known[wanted] = final.trim()
        }
        const entries = Object.entries(known).slice(-MAX_NAMES_PER_STORE)
        if (entries.length) next.names[key] = Object.fromEntries(entries)
        else delete next.names[key]
    }
    return next
}
