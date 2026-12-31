/** Cliente del backend. El teléfono se identifica con un token aleatorio, con o sin cuenta. */
import * as z from 'zod/mini'
import { isPromo, type Promo } from './promos'

export const BASE = `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'}/api/v1`
export const TOKEN_KEY = 'comprecio:token:v1'
export const TOKEN = /^[A-Za-z0-9_-]{43}$/
const TIMEOUT = 15_000

let memoryToken: string | undefined

export function deviceToken() {
    try {
        const saved = localStorage.getItem(TOKEN_KEY)
        if (saved && TOKEN.test(saved)) return saved
    } catch {
        // Almacenamiento bloqueado: vale el de memoria mientras la página siga abierta.
    }
    memoryToken ??= btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')
    try {
        localStorage.setItem(TOKEN_KEY, memoryToken)
    } catch {
        // Sin guardar.
    }
    return memoryToken
}

/** Pasa a ser el teléfono de ese token. Si no se puede guardar, falla sin cambiar nada. */
export function adoptToken(token: string) {
    localStorage.setItem(TOKEN_KEY, token)
    memoryToken = token
}

/** El teléfono pasa a ser otro: el siguiente token será nuevo. */
export function forgetToken() {
    localStorage.removeItem(TOKEN_KEY)
    memoryToken = undefined
}

export class ApiError extends Error {
    constructor(
        public readonly status: number,
        /** El mensaje del servidor, ya escrito para la persona. */
        public readonly detail?: string,
    ) {
        super(`El servidor respondió ${status}`)
    }
}

const failure = z.object({ error: z.object({ message: z.string() }) })

async function toError(response: Response) {
    try {
        return new ApiError(response.status, failure.parse(await response.json()).error.message)
    } catch {
        // Sin cuerpo o con otra forma (un balanceador, por ejemplo): basta el número.
        return new ApiError(response.status)
    }
}

export async function request(path: string, init: RequestInit = {}): Promise<unknown> {
    const controller = new AbortController()
    const abort = () => controller.abort()
    init.signal?.addEventListener('abort', abort)
    if (init.signal?.aborted) abort()
    const timer = setTimeout(abort, TIMEOUT)
    try {
        const response = await fetch(`${BASE}${path}`, { ...init, signal: controller.signal })
        if (!response.ok) throw await toError(response)
        return await response.json()
    } finally {
        clearTimeout(timer)
        init.signal?.removeEventListener('abort', abort)
    }
}

const price = z.object({
    store: z.string(),
    price: z.number(),
    date: z.string(),
    offer: z.optional(z.boolean()),
    // Una condición que esta versión no conoce no deja sin precios.
    promo: z.catch(
        z.optional(z.custom<Promo>((value) => typeof value === 'string' && isPromo(value))),
        undefined,
    ),
    /** Sin ella no se sabe de qué ciudad es. */
    city: z.optional(z.string()),
    /** De un pedido en línea. */
    online: z.optional(z.boolean()),
})

const category = z.object({ slug: z.string(), label: z.string() })

const product = z.object({
    id: z.string(),
    name: z.string(),
    best: z.nullable(price),
    /** El precio es por kilo aunque el nombre no lo diga. */
    unit: z.optional(z.literal('kilo')),
})
export const cityList = z.object({
    data: z.array(z.object({ city: z.string(), tickets: z.number() })),
})
export type CityList = z.infer<typeof cityList>['data']

export const categoryList = z.object({
    data: z.array(z.extend(category, { products: z.number() })),
})

const products = z.object({ data: z.array(product) })
export type Product = z.infer<typeof product>

const popularProducts = z.object({
    data: z.array(
        // Opcionales: la app puede actualizarse antes que el servidor.
        z.extend(product, { category: z.optional(z.string()), tickets: z.optional(z.number()) }),
    ),
})

const history = z.object({
    store: z.string(),
    city: z.optional(z.string()),
    online: z.optional(z.boolean()),
    points: z.array(z.object({ date: z.string(), price: z.number() })),
})
export type StoreHistory = z.infer<typeof history>

export const productPrices = z.object({
    data: z.object({
        id: z.string(),
        name: z.string(),
        // Opcionales: la app puede actualizarse antes que el servidor.
        unit: z.nullish(z.enum(['kilo', 'pieza'])),
        category: z.optional(category),
        /** Cuánto trae la presentación, para comparar por unidad. */
        content: z.nullish(
            z.object({
                amount: z.number().check(z.positive()),
                unit: z.enum(['litro', 'kilo', 'pieza']),
            }),
        ),
        /** Cuántas personas subieron ese mismo precio. */
        prices: z.array(z.extend(price, { people: z.optional(z.number()) })),
        /** Cuántos días se presume vigente: la fruta, mucho menos que una lata. */
        freshDays: z._default(z.number(), 60),
        history: z._default(z.array(history), () => []),
        /** Otros productos que podrían ser este mismo. */
        similar: z.array(z.extend(price, { id: z.string(), name: z.string() })),
    }),
})

const monthSummary = z.object({
    /** Primer día del mes resumido. */
    start: z.string(),
    spent: z.number(),
    tickets: z.number(),
    saved: z.nullable(z.number()),
    comparedItems: z.number(),
})
export type MonthSummary = z.infer<typeof monthSummary>

const home = z.object({
    data: z.object({
        /** Siempre el mes actual. */
        month: monthSummary,
        /** Mes del ticket más viejo, y del más reciente antes del actual. */
        firstMonth: z.nullable(z.string()),
        lastMonth: z.nullable(z.string()),
        mostBought: z.array(
            z.object({
                productId: z.string(),
                name: z.string(),
                price: z.number(),
                store: z.nullable(z.string()),
                date: z.string(),
                change: z.nullable(
                    z.object({ direction: z.enum(['up', 'down']), amount: z.number() }),
                ),
            }),
        ),
        cheapestIn: z.array(
            z.extend(price, {
                productId: z.string(),
                name: z.string(),
                next: z.object({ store: z.string(), price: z.number() }),
                difference: z.number(),
            }),
        ),
    }),
})
export type Home = z.infer<typeof home>['data']

/** «?city=…» solo si se eligió una. */
const inCity = (city: string, start: '?' | '&' = '?') =>
    city ? `${start}city=${encodeURIComponent(city)}` : ''

/** `near` cuenta solo los tickets de `city`. */
export const getPopular = async (
    city: string,
    signal: AbortSignal,
    { category, near }: { category?: string; near?: boolean } = {},
) => {
    const only = near ? 'near=1' : category ? `category=${category}` : ''
    const path = `/products/popular${inCity(city)}${only && `${city ? '&' : '?'}${only}`}`
    return popularProducts.parse(await request(path, { signal })).data
}

export const getCities = async (signal: AbortSignal) =>
    cityList.parse(await request('/products/cities', { signal })).data

const basket = z.object({
    data: z.object({
        items: z.array(z.object({ productId: z.string(), name: z.string(), quantity: z.number() })),
        gone: z.array(z.string()),
        stores: z.array(
            z.object({
                store: z.string(),
                city: z.optional(z.string()),
                online: z.optional(z.boolean()),
                total: z.number(),
                found: z.number(),
                complete: z.boolean(),
                missing: z.array(z.string()),
                old: z.array(z.string()),
                conditions: z.array(z.object({ productId: z.string(), promo: z.string() })),
            }),
        ),
        cheapest: z.nullable(z.number()),
        substitutes: z.array(
            z.object({
                productId: z.string(),
                options: z.array(z.extend(price, { id: z.string(), name: z.string() })),
            }),
        ),
    }),
})
export type Basket = z.infer<typeof basket>['data']

export const compareBasket = async (
    items: { productId: string; quantity: number }[],
    city: string,
    signal: AbortSignal,
) =>
    basket.parse(
        await request('/products/basket', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ city: city || null, items }),
            signal,
        }),
    ).data

export const getCategories = async (signal: AbortSignal) =>
    categoryList.parse(await request('/products/categories', { signal })).data

export type CategoryList = Awaited<ReturnType<typeof getCategories>>

export const categoryPage = z.object({
    data: z.extend(category, {
        products: z.array(product),
        /** Con qué se pide la página que sigue; sin él, ya no hay más. */
        next: z.nullish(z.string()),
    }),
})
export type CategoryPage = z.infer<typeof categoryPage>['data']

/** De 20 en 20. */
export const categoryPath = (slug: string, city: string, after = '') =>
    `/products/categories/${encodeURIComponent(slug)}?limit=20${inCity(city, '&')}${
        after && `&after=${encodeURIComponent(after)}`
    }`

export const getCategory = async (slug: string, city: string, after: string, signal: AbortSignal) =>
    categoryPage.parse(await request(categoryPath(slug, city, after), { signal })).data

export const searchProducts = async (q: string, city: string, signal: AbortSignal) =>
    products.parse(
        await request(`/products/search?q=${encodeURIComponent(q)}${inCity(city, '&')}`, {
            signal,
        }),
    ).data

export const pricesPath = (id: string) => `/products/${encodeURIComponent(id)}/prices`

export const getPrices = async (id: string, signal: AbortSignal) =>
    productPrices.parse(await request(pricesPath(id), { signal })).data
export type ProductPrices = Awaited<ReturnType<typeof getPrices>>

const mine = async (path: string, signal: AbortSignal) =>
    request(path, { signal, headers: { 'x-device-token': deviceToken() } })

export const getHome = async (signal: AbortSignal) => home.parse(await mine('/home', signal)).data

/** El resumen de un mes pasado (`AAAA-MM`). */
export const getMonth = async (month: string, signal: AbortSignal) =>
    z.object({ data: monthSummary }).parse(await mine(`/home/month?month=${month}`, signal)).data

const review = z.object({
    data: z.object({
        /** Productos del ticket que sirven para comparar. */
        products: z.number(),
        /** Cuántos tenían precio en otra tienda de su ciudad. */
        compared: z.number(),
        cheaper: z.nullable(
            z.object({
                store: z.string(),
                saving: z.number(),
                items: z.array(
                    z.object({
                        productId: z.string(),
                        name: z.string(),
                        paid: z.number(),
                        price: z.number(),
                        date: z.string(),
                    }),
                ),
            }),
        ),
        rises: z.array(
            z.object({
                productId: z.string(),
                name: z.string(),
                amount: z.number(),
                since: z.string(),
            }),
        ),
        /** Contra el promedio de otras tiendas de la ciudad: positivo es ahorro. */
        average: z.nullable(z.object({ difference: z.number(), stores: z.number() })),
        elsewhere: z.array(
            z.object({
                productId: z.string(),
                name: z.string(),
                store: z.string(),
                /** Piezas o kilos comprados. */
                quantity: z.number(),
                paid: z.number(),
                price: z.number(),
                /** Del total comprado, no por pieza. */
                saving: z.number(),
                date: z.string(),
            }),
        ),
    }),
})
export type TicketReview = z.infer<typeof review>['data']

export const getReview = async (clientId: string, signal: AbortSignal) =>
    review.parse(await mine(`/tickets/${encodeURIComponent(clientId)}/review`, signal)).data

const usual = z.object({
    data: z.array(z.object({ productId: z.string(), name: z.string(), times: z.number() })),
})

/** Lo que esta persona compra seguido. */
export const getUsual = async (signal: AbortSignal) =>
    usual.parse(await mine('/usual', signal)).data
