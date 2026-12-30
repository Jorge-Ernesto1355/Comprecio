/** La lista del súper: qué productos y cuántos. Se queda en este teléfono. */
import { useSyncExternalStore } from 'react'
import * as z from 'zod/mini'

export const LIST_KEY = 'comprecio:lista:v1'
const CHANGED = 'comprecio:lista'
/** Lo más que acepta el servidor. */
export const MAX_LIST = 60

const schema = z.array(
    z.object({
        productId: z.string(),
        name: z.string(),
        quantity: z.number().check(z.positive(), z.maximum(1000)),
    }),
)
export type ListItem = z.infer<typeof schema>[number]

const EMPTY: ListItem[] = []
let cache: { raw: string | null; list: ListItem[] } = { raw: null, list: EMPTY }

export function loadList(): ListItem[] {
    let raw: string | null = null
    try {
        raw = localStorage.getItem(LIST_KEY)
    } catch {
        return cache.list
    }
    if (raw !== cache.raw) {
        let list = EMPTY
        try {
            list = schema.parse(JSON.parse(raw ?? '[]'))
        } catch {
            // Dañada: se empieza otra.
        }
        cache = { raw, list }
    }
    return cache.list
}

export function saveList(list: ListItem[]) {
    try {
        localStorage.setItem(LIST_KEY, JSON.stringify(list))
    } catch {
        cache = { raw: cache.raw, list }
    }
    window.dispatchEvent(new Event(CHANGED))
}

export const toggleInList = (productId: string, name: string) => {
    const list = loadList()
    const without = list.filter((item) => item.productId !== productId)
    if (without.length < list.length) return saveList(without)
    if (list.length < MAX_LIST) saveList([...list, { productId, name, quantity: 1 }])
}

function subscribe(change: () => void) {
    window.addEventListener(CHANGED, change)
    window.addEventListener('storage', change)
    return () => {
        window.removeEventListener(CHANGED, change)
        window.removeEventListener('storage', change)
    }
}
export const useList = () => useSyncExternalStore(subscribe, loadList, () => EMPTY)
