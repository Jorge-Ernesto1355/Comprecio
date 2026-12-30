/** Nombres que varias personas corrigieron igual en esa tienda. Se proponen; no se imponen. */
import * as z from 'zod/mini'
import { request } from '../api'
import { simplify } from './learning'
import type { Reason } from './parse'
import type { ParsedTicket } from './types'

const names = z.object({ data: z.array(z.object({ read: z.string(), name: z.string() })) })
const known = new Map<string, Map<string, string>>()
/** Nadie espera por esto: sin respuesta rápida se sigue con lo leído. */
const WAIT_MS = 1500

export async function sharedNames(store: string | null): Promise<Map<string, string>> {
    if (!store || navigator.onLine === false) return new Map()
    const saved = known.get(store)
    if (saved) return saved
    try {
        const { data } = names.parse(
            await request(`/products/names?store=${encodeURIComponent(store)}`, {
                signal: AbortSignal.timeout(WAIT_MS),
            }),
        )
        const found = new Map(data.map(({ read, name }) => [simplify(read), name]))
        known.set(store, found)
        return found
    } catch {
        return new Map()
    }
}

/** La persona confirma cada uno: su propia corrección siempre gana. */
export function applyShared(
    read: ParsedTicket,
    shown: ParsedTicket,
    shared: Map<string, string>,
    reasons: Reason[][],
): ParsedTicket {
    const items = shown.items.map((item, i) => {
        const before = read.items[i].name
        const name = shared.get(simplify(before))
        if (!name || name === before || item.name !== before) return item
        reasons[i].push({ kind: 'learned', read: before })
        return { ...item, name, needsReview: true }
    })
    return { ...shown, items }
}
