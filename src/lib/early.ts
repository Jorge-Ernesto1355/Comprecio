/**
 * Datos públicos que el servidor de la web pide antes de mandar la página, para que los precios
 * lleguen ya escritos en el HTML. Solo productos y categorías: nada que dependa de la persona.
 */
import { cookies } from 'next/headers'
import type { ZodType } from 'zod'
import {
    BASE,
    categoryList,
    categoryPage,
    categoryPath,
    cityList,
    pricesPath,
    productPrices,
} from './api'
import { CITY_COOKIE } from './city-cookie'

/** Si la API tarda o falla, la página sale igual y los pide el teléfono, como antes. */
async function early<T>(path: string, shape: ZodType<T>): Promise<T | undefined> {
    try {
        const response = await fetch(`${BASE}${path}`, {
            // Un minuto; al abrir, el teléfono confirma que siga igual.
            next: { revalidate: 60 },
            signal: AbortSignal.timeout(1500),
        })
        return response.ok ? shape.parse(await response.json()) : undefined
    } catch {
        return undefined
    }
}

/** La ciudad que eligió, para que la primera pantalla ya sea la suya. */
export async function chosenCity() {
    const city = (await cookies()).get(CITY_COOKIE)?.value ?? ''
    return /^[\p{L}][\p{L}\d .,'-]{1,59}$/u.test(city) ? city : ''
}

export const earlyCities = async () => (await early('/products/cities', cityList))?.data

export const earlyCategories = async () => (await early('/products/categories', categoryList))?.data

export const earlyPrices = async (id: string) => (await early(pricesPath(id), productPrices))?.data

export const earlyCategory = async (slug: string, city: string) =>
    (await early(categoryPath(slug, city), categoryPage))?.data
