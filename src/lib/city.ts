/** La ciudad de la que la persona quiere ver precios. Se queda en su teléfono. */
import { useSyncExternalStore } from 'react'
import { tidyCity } from './tickets/place'

export const CITY_KEY = 'comprecio:ciudad:v1'
const CHANGED = 'comprecio:ciudad'

export function loadCity(): string {
    try {
        return localStorage.getItem(CITY_KEY) ?? ''
    } catch {
        return ''
    }
}

export function saveCity(city: string) {
    try {
        if (city) localStorage.setItem(CITY_KEY, city)
        else localStorage.removeItem(CITY_KEY)
    } catch {
        // Sin guardar: se vuelve a elegir.
    }
    window.dispatchEvent(new Event(CHANGED))
}

function subscribe(change: () => void) {
    window.addEventListener(CHANGED, change)
    window.addEventListener('storage', change)
    return () => {
        window.removeEventListener(CHANGED, change)
        window.removeEventListener('storage', change)
    }
}

export const useCity = () => useSyncExternalStore(subscribe, loadCity, () => '')

/** «Culiacán, Sin.» y «CULIACAN SINALOA» son la misma. */
export const sameCity = (a?: string, b?: string) => keyOf(a) === keyOf(b)
const keyOf = (city = '') =>
    (tidyCity(city) ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, ' ')
        .trim()
