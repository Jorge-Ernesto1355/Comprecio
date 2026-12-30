/** Lo último que se buscó y sirvió. Se queda en este teléfono. */
import * as z from 'zod/mini'

export const SEARCHES_KEY = 'comprecio:busquedas:v1'
const MAX = 5

export function loadSearches(): string[] {
    try {
        return z.array(z.string()).parse(JSON.parse(localStorage.getItem(SEARCHES_KEY) ?? '[]'))
    } catch {
        return []
    }
}

export function rememberSearch(text: string) {
    const term = text.trim().toLowerCase()
    if (term.length < 2) return
    try {
        const others = loadSearches().filter((one) => one !== term)
        localStorage.setItem(SEARCHES_KEY, JSON.stringify([term, ...others].slice(0, MAX)))
    } catch {
        // Sin espacio: solo se pierde la comodidad.
    }
}

export function forgetSearches() {
    try {
        localStorage.removeItem(SEARCHES_KEY)
    } catch {
        // Almacenamiento bloqueado: no había nada guardado.
    }
}
