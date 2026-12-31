/** Datos ficticios para ver cada pantalla sin escribir nada en el servidor. */
import type { BrowserContext, Route } from 'playwright'

const API = 'http://localhost:4000'
const day = (ago: number) => new Date(Date.now() - ago * 864e5).toISOString().slice(0, 10)
const LONG = 'SHAMPOO HEAD AND SHOULDERS LIMPIEZA RENOVADORA CON ACEITE DE COCO 650ML'

const item = (name: string, unitPrice: number, more: object = {}) => ({
    name,
    quantity: 1,
    unitPrice,
    regularPrice: null,
    total: unitPrice,
    needsReview: false,
    ...more,
})
const ticket = (id: string, store: string, ago: number, items: ReturnType<typeof item>[]) => ({
    id,
    savedAt: new Date(Date.now() - ago * 864e5).toISOString(),
    store,
    date: day(ago),
    city: 'Los Mochis, Sin.',
    total: Math.round(items.reduce((sum, one) => sum + one.total, 0) * 100) / 100,
    totalMatches: true,
    items,
})
const tickets = [
    ticket('t1', 'Ley', 1, [
        item('LECHE LALA ENTERA 1L', 29.5),
        item(LONG, 129.9),
        item('JITOMATE SALADET KG', 24.9, { needsReview: true }),
        item('COCA COLA 600ML', 21),
    ]),
    ticket('t2', 'Farmacias Guadalajara Sucursal Boulevard Centenario', 4, [
        item('PAPEL HIGIENICO PETALO 12PZ', 89),
        item('JABON ZOTE 400G', 22.5),
    ]),
    ...Array.from({ length: 6 }, (_, i) =>
        ticket(`v${i}`, 'Bodega Aurrera', 8 + i * 5, [item('HUEVO SAN JUAN 18PZ', 55.5 + i)]),
    ),
]
export const COCA = 'seed-041cc396f093'
const list = [
    { productId: COCA, name: 'COCA COLA 600ML', quantity: 2 },
    { productId: 'seed-4e911a312211', name: 'LECHE LALA ENTERA 1L', quantity: 1 },
    { productId: 'seed-50e4098ec774', name: 'HUEVO SAN JUAN 18PZ', quantity: 1 },
]

const month = { start: `${day(0).slice(0, 7)}-01`, spent: 652.3, tickets: 4, saved: 48.5 }
const fullHome = {
    month: { ...month, comparedItems: 9 },
    firstMonth: '2026-10',
    lastMonth: '2026-11',
    mostBought: [
        ['COCA COLA 600ML', 21],
        [LONG, 129.9],
        ['HUEVO SAN JUAN 18PZ', 55.5],
    ].map(([name, price], i) => ({
        productId: `m${i}`,
        name,
        price,
        store: 'Ley',
        date: day(2),
        change: i ? null : { direction: 'up', amount: 1.5 },
    })),
    cheapestIn: [
        {
            productId: COCA,
            name: 'COCA COLA 600ML',
            store: 'Merza',
            price: 21,
            date: day(3),
            next: { store: 'Walmart', price: 21.5 },
            difference: 0.5,
        },
    ],
}
const emptyHome = {
    month: { ...month, spent: 0, tickets: 0, saved: null, comparedItems: 0 },
    firstMonth: null,
    lastMonth: null,
    mostBought: [],
    cheapestIn: [],
}
const profile = {
    username: 'prueba_movil',
    role: 'ADMIN',
    createdAt: '2026-12-01T00:00:00Z',
    fresh: true,
    tickets: 8,
    devices: 2,
}
const achievements = {
    weeks: 3,
    badges: [
        { id: 'primer-ticket', have: 1, need: 1, earned: true },
        { id: 'cinco-tickets', have: 5, need: 5, earned: true },
        { id: 'veinticinco-tickets', have: 8, need: 25, earned: false },
        { id: 'precios-confirmados', have: 0, need: 5, earned: false },
        { id: 'ayuda-a-tu-ciudad', have: 19, need: 25, earned: false },
    ],
}
const report = {
    productId: COCA,
    product: 'COCA COLA 600ML',
    store: 'Ley',
    storeKey: 'LEY',
    price: 2.1,
    reasons: ['precio'],
    people: 2,
    uploads: 4,
    since: `${day(0)}T00:00:00Z`,
}

const cents = (value: number) => Math.round(value * 100) / 100
// De mayor a menor ahorro, como responde la API; la sandía va a granel.
const elsewhere = (
    [
        ['SANDIA', 'Soriana', 13.54, 15.9, 12.9],
        [LONG, 'Ley', 2, 129.9, 119.9],
        ['ARROZ SOS 900G', 'Soriana', 1, 38, 30],
        ['COCA COLA 600ML', 'Ley', 1, 21, 16],
        ['LECHE LALA ENTERA 1L', 'Soriana', 1, 29.5, 26.5],
    ] as const
).map(([name, store, quantity, paid, price], i) => ({
    productId: `e${i}`,
    name,
    store,
    quantity,
    paid,
    price,
    saving: cents((paid - price) * quantity),
    date: day(3),
}))
const inSoriana = elsewhere.filter((one) => one.store === 'Soriana')
const ticketReview = {
    products: 6,
    compared: 5,
    cheaper: {
        store: 'Soriana',
        saving: cents(inSoriana.reduce((sum, one) => sum + one.saving, 0)),
        items: inSoriana,
    },
    rises: [{ productId: COCA, name: 'COCA COLA 600ML', amount: 3, since: day(40) }],
    average: { difference: 25, stores: 3 },
    elsewhere,
}

export type Setup = {
    /** Con tickets y lista guardados. */
    full?: boolean
    signedIn?: boolean
    offline?: boolean
}

export async function prepare(context: BrowserContext, { full, signedIn, offline }: Setup) {
    await context.addInitScript(
        ([saved, basket]) => {
            if (!saved || localStorage.getItem('comprecio:tickets:v1')) return
            localStorage.setItem('comprecio:tickets:v1', saved)
            localStorage.setItem('comprecio:lista:v1', basket)
        },
        full
            ? [JSON.stringify({ tickets, stores: {}, names: {} }), JSON.stringify(list)]
            : ['', ''],
    )
    const reply = (route: Route, data: unknown, status = 200) =>
        route.fulfill({
            status,
            contentType: 'application/json',
            headers: {
                'access-control-allow-origin': '*',
                'access-control-allow-headers': '*',
                'access-control-allow-methods': '*',
            },
            body: JSON.stringify(data),
        })
    await context.route(/:4\d00\/api\/v1\//, async (route) => {
        if (offline) return route.abort()
        const request = route.request()
        const { pathname, search } = new URL(request.url())
        const path = pathname.replace('/api/v1', '')
        const method = request.method()
        if (method === 'OPTIONS') return reply(route, {})
        // Nada de lo que hace la revisión llega a guardarse.
        if (method !== 'GET' && path !== '/products/basket') {
            if (path === '/account/session' && method === 'POST')
                return reply(
                    route,
                    { error: { message: 'El usuario o la contraseña no son correctos.' } },
                    401,
                )
            return reply(route, { data: { deleted: true, created: true } })
        }
        if (path === '/account') return reply(route, { data: signedIn ? profile : null })
        if (path === '/achievements')
            return reply(route, {
                data: full || signedIn ? achievements : { weeks: 0, badges: [] },
            })
        if (path === '/usual')
            return reply(route, {
                data: full
                    ? list.map(({ productId, name }) => ({ productId, name, times: 3 }))
                    : [],
            })
        if (/^\/tickets\/[\w-]+\/review$/.test(path)) return reply(route, { data: ticketReview })
        if (path === '/home') return reply(route, { data: full ? fullHome : emptyHome })
        if (path === '/products/cities')
            return reply(route, { data: [{ city: 'Los Mochis, Sin.', tickets: 4 }] })
        if (path === '/moderation/reports') return reply(route, { data: [report] })
        // Lo público sí se lee del servidor local.
        const answer = await fetch(`${API}${pathname}${search}`, {
            method,
            headers: { 'content-type': 'application/json' },
            body: request.postData() ?? undefined,
        })
        return reply(route, await answer.json(), answer.status)
    })
}
