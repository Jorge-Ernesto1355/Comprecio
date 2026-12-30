/** La ciudad de la que la persona quiere ver precios. Se queda en su teléfono. */
import { createContext, useContext, useSyncExternalStore } from 'react'
import type { CityList } from './api'
import { CITY_COOKIE } from './city-cookie'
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
    // Copia para el servidor de la web: así la primera pantalla ya sale con su ciudad.
    document.cookie = `${CITY_COOKIE}=${encodeURIComponent(city)}; path=/; samesite=lax; max-age=${city ? 31_536_000 : 0}`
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

/** La ciudad con la que el servidor escribió la página. */
export const ServedCity = createContext('')
/** Las que se pueden elegir, para que el selector no llegue tarde y empuje lo demás. */
export const ServedCities = createContext<CityList | undefined>(undefined)

export function useCity() {
    const served = useContext(ServedCity)
    return useSyncExternalStore(subscribe, loadCity, () => served)
}

/** «Culiacán, Sin.» y «CULIACAN SINALOA» son la misma. */
export const sameCity = (a?: string, b?: string) => keyOf(a) === keyOf(b)
const keyOf = (city = '') =>
    (tidyCity(city) ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, ' ')
        .trim()
