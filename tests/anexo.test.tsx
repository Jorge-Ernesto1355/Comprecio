/** Ciudad, lista del súper, ticket a medias, foto movida y nombres compartidos, en pantalla. */
import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BasketScreen } from '@/app/canasta/basket'
import { ModerationScreen } from '@/app/moderacion/moderation'
import { ProductScreen } from '@/app/productos/[id]/product'
import { Scanner } from '@/app/tickets/escanear/scanner'
import { removeAccount } from '@/src/lib/account'
import { CITY_KEY, loadCity, sameCity, saveCity } from '@/src/lib/city'
import { LIST_KEY, loadList, saveList } from '@/src/lib/list'
import { ScanFailure, scanPhoto } from '@/src/lib/tickets/client'
import { photoProblem, type Gray } from '@/src/lib/tickets/image'
import { parseBoxes } from '@/src/lib/tickets/parse'
import { forgetPending, keepPending, loadPending } from '@/src/lib/tickets/pending'
import { loadTickets } from '@/src/lib/tickets/storage'
import { ticketBoxes, type Line } from './tickets/boxes'

vi.mock('@/src/lib/tickets/client', async (original) => ({
    ...(await original<typeof import('@/src/lib/tickets/client')>()),
    scanPhoto: vi.fn(),
    cancelScan: vi.fn(),
}))

const today = new Intl.DateTimeFormat('en-CA').format(new Date())
const ago = (days: number) =>
    new Intl.DateTimeFormat('en-CA').format(new Date(Date.now() - days * 86_400_000))

/** El almacén de archivos del navegador, en memoria. */
function fakeCaches() {
    const stores = new Map<string, Map<string, Response>>()
    vi.stubGlobal('caches', {
        open: async (name: string) => {
            const files = stores.get(name) ?? new Map<string, Response>()
            stores.set(name, files)
            return {
                match: async (key: string) => files.get(key)?.clone(),
                put: async (key: string, response: Response) => void files.set(key, response),
                delete: async (key: string) => files.delete(key),
            }
        },
        delete: async (name: string) => stores.delete(name),
    })
    return stores
}

let calls: { method: string; path: string; body?: unknown }[] = []
function serve(routes: Record<string, unknown>) {
    vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init: RequestInit = {}) => {
            const path = url.replace(/.*\/api\/v1/, '')
            const method = init.method ?? 'GET'
            calls.push({ method, path, body: init.body && JSON.parse(init.body as string) })
            const data = routes[`${method} ${path.split('?')[0]}`]
            return new Response(JSON.stringify({ data: data ?? [] }))
        }),
    )
}
function show(node: React.ReactNode) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
    return userEvent.setup()
}

beforeEach(() => {
    localStorage.clear()
    calls = []
    fakeCaches()
    serve({})
    URL.createObjectURL = () => 'blob:x'
    URL.revokeObjectURL = () => {}
    vi.mocked(scanPhoto).mockReset()
})
afterEach(async () => {
    cleanup()
    await forgetPending()
    vi.unstubAllGlobals()
})

describe('precios por ciudad', () => {
    const price = (store: string, value: number, extra = {}) => ({
        store,
        price: value,
        date: today,
        people: 1,
        ...extra,
    })
    const product = (prices: unknown[], extra = {}) =>
        serve({
            'GET /products/cities': [
                { city: 'Culiacán, Sin.', tickets: 3 },
                { city: 'Tijuana, B.C.', tickets: 2 },
            ],
            'GET /products/p1/prices': {
                id: 'p1',
                name: 'ARROZ 1KG',
                prices,
                similar: [],
                ...extra,
            },
        })
    const mixed = [
        price('Soriana', 20, { city: 'Tijuana, B.C.' }),
        price('Ley', 30, { city: 'Culiacán, Sin.', people: 3 }),
        price('Chedraui', 34, { city: 'Culiacán, Sin.' }),
        price('Walmart', 15, { online: true }),
    ]

    it('con mi ciudad elegida solo compara ahí, y lo demás va aparte', async () => {
        saveCity('CULIACAN SINALOA')
        product(mixed)
        show(<ProductScreen id="p1" />)
        const best = await screen.findByRole('region', { name: 'El más barato' })
        expect(best).toHaveTextContent('Ley')
        expect(best).toHaveTextContent('Culiacán, Sin.')
        expect(best).toHaveTextContent('Ahorras $4.00')
        const away = screen.getByRole('region', { name: 'En otras ciudades o en línea' })
        expect(away).toHaveTextContent('Tijuana, B.C.')
        expect(away).toHaveTextContent('Precio en línea')
        expect(away).not.toHaveTextContent('El más barato')
        expect(screen.getByText(/lo reportaron 3 personas/)).toBeInTheDocument()
    })
    it('sin ciudad elegida no dice cuál tienda es la más barata entre dos ciudades', async () => {
        product(mixed)
        show(<ProductScreen id="p1" />)
        const best = await screen.findByRole('region', { name: 'El más barato que conocemos' })
        expect(best).toHaveTextContent('Elige tu ciudad')
        expect(best).not.toHaveTextContent('Ahorras')
    })
    it('si no hay en mi ciudad, lo dice', async () => {
        saveCity('Mérida, Yuc.')
        product(mixed.slice(0, 1))
        show(<ProductScreen id="p1" />)
        expect(await screen.findByText(/Todavía no tenemos precios en Mérida, Yuc\./)).toBeVisible()
    })
    it('sin ciudad en el ticket dice «Ciudad sin confirmar», y la fruta se hace vieja antes', async () => {
        product([price('Ley', 30, { date: ago(12) })], { freshDays: 10 })
        show(<ProductScreen id="p1" />)
        expect((await screen.findAllByText('Ciudad sin confirmar')).length).toBeGreaterThan(0)
        expect(screen.getAllByText(/Puede haber cambiado/).length).toBeGreaterThan(0)
    })
    it('reconoce la misma ciudad escrita distinto', () => {
        expect(sameCity('Culiacán, Sin.', 'culiacan sinaloa')).toBe(true)
        expect(sameCity('La Paz, B.C.S.', 'La Paz, Méx.')).toBe(false)
    })
})

describe('mi lista', () => {
    const items = [
        { productId: 'a', name: 'ARROZ 1KG', quantity: 1 },
        { productId: 'b', name: 'LECHE 1L', quantity: 2 },
    ]
    const store = (name: string, extra = {}) => ({
        store: name,
        total: 90,
        found: 2,
        complete: true,
        missing: [],
        old: [],
        conditions: [],
        ...extra,
    })
    it('vacía invita a buscar', () => {
        show(<BasketScreen />)
        expect(screen.getByText('Tu lista está vacía')).toBeVisible()
    })
    it('una tienda incompleta lo dice y no sale como la más barata', async () => {
        saveList(items)
        serve({
            'POST /products/basket': {
                items,
                gone: [],
                stores: [
                    store('Ley'),
                    store('Soriana', {
                        total: 95,
                        conditions: [{ productId: 'b', promo: 'socio' }],
                    }),
                    store('Oxxo', { total: 5, found: 1, complete: false, missing: ['b'] }),
                ],
                cheapest: 0,
                substitutes: [
                    {
                        productId: 'b',
                        options: [
                            { id: 'c', name: 'LECHE X 1L', store: 'Oxxo', price: 30, date: today },
                        ],
                    },
                ],
            },
        })
        const user = show(<BasketScreen />)
        const rows = await screen.findByRole('region', { name: 'Cuánto cuesta en cada tienda' })
        const [ley, soriana, oxxo] = within(rows).getAllByRole('listitem')
        expect(ley).toHaveTextContent('La más barata')
        expect(soriana).toHaveTextContent('precio de socio')
        expect(oxxo).toHaveTextContent('Total incompleto: tiene 1 de 2')
        expect(oxxo).toHaveTextContent('Le falta: Leche 1L')
        expect(oxxo).not.toHaveTextContent('La más barata')
        expect(screen.getByText(/pueden no ser iguales/)).toBeVisible()
        await user.click(screen.getByRole('button', { name: 'Uno más de ARROZ 1KG' }))
        expect(loadList()[0].quantity).toBe(2)
        await waitFor(() =>
            expect(calls.at(-1)?.body).toMatchObject({ city: null, items: [{ quantity: 2 }, {}] }),
        )
        await user.click(screen.getByRole('button', { name: 'Quitar ARROZ 1KG de la lista' }))
        expect(loadList()).toHaveLength(1)
    })
    it('se agrega y se quita desde la ficha', async () => {
        serve({
            'GET /products/p1/prices': {
                id: 'p1',
                name: 'ARROZ 1KG',
                prices: [{ store: 'Ley', price: 30, date: today }],
                similar: [],
            },
        })
        const user = show(<ProductScreen id="p1" />)
        await user.click(await screen.findByRole('button', { name: 'Agregar a mi lista' }))
        expect(loadList()).toEqual([{ productId: 'p1', name: 'ARROZ 1KG', quantity: 1 }])
        await user.click(screen.getByRole('button', { name: 'Está en mi lista' }))
        expect(loadList()).toEqual([])
    })
})

const row = (name: string, total: string): Line => [
    [100, '1'],
    [200, name],
    [800, total],
    [1100, total],
]
const reading = (...top: string[]) =>
    parseBoxes(
        ticketBoxes([
            ...top.map((text): Line => [[100, text]]),
            [
                [100, 'CANT. DESCRIPCION'],
                [800, 'PRECIO'],
                [1100, 'IMPORTE'],
            ],
            row('LECHE LALA 1L', '40.00'),
            [
                [700, 'TOTAL'],
                [1100, '40.00'],
            ],
        ]),
    )
const photo = () => new File(['x'], 'a.jpg', { type: 'image/jpeg' })
const upload = (user: ReturnType<typeof userEvent.setup>) =>
    user.upload(screen.getByLabelText('Subir una foto'), photo())
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 500)))

describe('ticket a medias', () => {
    it('cerrar la app no pierde la foto ni las correcciones, y al guardar no se duplica', async () => {
        vi.mocked(scanPhoto).mockResolvedValue(reading('SORIANA'))
        const user = show(<Scanner />)
        await upload(user)
        await screen.findByText(/productos? listos/)
        await user.click(screen.getByRole('button', { name: /^Cambiar tienda, ciudad/ }))
        const store = screen.getByLabelText('Tienda')
        await user.clear(store)
        await user.type(store, 'Soriana Centro')
        await settle()
        cleanup()

        const again = show(<Scanner />)
        expect(await screen.findByText('Tienes un ticket a medias')).toBeVisible()
        await again.click(screen.getByRole('button', { name: 'Continuar' }))
        expect(screen.getByText('Soriana Centro')).toBeVisible()
        // Trae correcciones: descartarlo pregunta antes.
        await again.click(screen.getByRole('button', { name: 'Descartar y escanear otro' }))
        expect(screen.getByText('Se perderán los cambios que hiciste.')).toBeVisible()
        await again.click(screen.getByRole('button', { name: 'Seguir revisando' }))
        await again.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        const anyway = screen.queryByRole('button', { name: 'Guardar de todos modos' })
        if (anyway) await again.click(anyway)
        await screen.findByText('Ticket guardado en este dispositivo.')
        expect(loadTickets()).toHaveLength(1)
        expect(await loadPending()).toBeNull()
    })
    it('sin señal la foto queda guardada y se lee después', async () => {
        vi.mocked(scanPhoto).mockRejectedValueOnce(new ScanFailure('offline'))
        const user = show(<Scanner />)
        await upload(user)
        expect(await screen.findByRole('alert')).toHaveTextContent('Tu foto quedó guardada')
        cleanup()
        vi.mocked(scanPhoto).mockResolvedValueOnce(reading('SORIANA'))
        const later = show(<Scanner />)
        await later.click(await screen.findByRole('button', { name: 'Leerla ahora' }))
        expect(await screen.findByText(/productos? listos/)).toBeVisible()
    })
    it('a los 7 días se borra sola', async () => {
        await keepPending([photo()])
        vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 8 * 86_400_000)
        expect(await loadPending()).toBeNull()
        vi.restoreAllMocks()
        expect(await loadPending()).toBeNull()
    })
    it('una foto movida avisa, no se queda guardada y se puede leer igual', async () => {
        vi.mocked(scanPhoto)
            .mockRejectedValueOnce(new ScanFailure('blurry'))
            .mockResolvedValueOnce(reading('SORIANA'))
        const user = show(<Scanner />)
        await upload(user)
        expect(await screen.findByRole('alert')).toHaveTextContent('movida')
        expect(await loadPending()).toBeNull()
        await user.click(screen.getByRole('button', { name: 'Leerla de todos modos' }))
        await screen.findByText(/productos? listos/)
        expect(vi.mocked(scanPhoto).mock.lastCall?.[2]).toBe(true)
    })
})

describe('calidad de la foto', () => {
    const paper = (value: (x: number, y: number) => number): Gray => {
        const [width, height] = [400, 400]
        const data = new Uint8Array(width * height)
        data.forEach((_, i) => (data[i] = value(i % width, Math.floor(i / width))))
        return { data, width, height }
    }
    it('distingue letra marcada, movida y oscura', () => {
        expect(photoProblem(paper((x) => (x % 20 < 4 ? 20 : 230)))).toBeNull()
        // La misma tinta, pero desvanecida a lo largo de 100 puntos.
        expect(photoProblem(paper((x) => 125 + 100 * Math.sin(x / 32)))).toBe('blurry')
        expect(photoProblem(paper((x) => (x % 20 < 4 ? 5 : 40)))).toBe('dark')
    })
})

describe('revisar tienda y ciudad', () => {
    const open = async (value: ReturnType<typeof reading>) => {
        vi.mocked(scanPhoto).mockResolvedValue(value)
        const user = show(<Scanner />)
        await upload(user)
        await screen.findByText(/productos? listos/)
        return user
    }
    it('si la empresa tiene varias marcas, pregunta cuál', async () => {
        const user = await open(reading('NUEVA WAL MART DE MEXICO S DE RL DE CV'))
        const ask = screen.getByRole('group', { name: '¿En cuál compraste?' })
        await user.click(within(ask).getByRole('button', { name: 'Bodega Aurrera' }))
        expect(screen.getByText('Bodega Aurrera')).toBeVisible()
        expect(screen.queryByRole('group', { name: '¿En cuál compraste?' })).toBeNull()
    })
    it('propone mi ciudad con un toque y la manda con el ticket', async () => {
        saveCity('Culiacán, Sin.')
        const user = await open(reading('SORIANA'))
        await user.click(screen.getByRole('button', { name: 'Culiacán, Sin.' }))
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        const anyway = screen.queryByRole('button', { name: 'Guardar de todos modos' })
        if (anyway) await user.click(anyway)
        await waitFor(() => expect(loadTickets()[0]).toMatchObject({ city: 'Culiacán, Sin.' }))
        await waitFor(() =>
            expect(calls.find((c) => c.path === '/tickets')?.body).toMatchObject({
                city: 'Culiacán, Sin.',
                readMatched: true,
            }),
        )
    })
    it('un nombre compartido se propone, pero la persona lo confirma', async () => {
        serve({ 'GET /products/names': [{ read: 'LECHE LALA 1L', name: 'LECHE LALA ENTERA 1L' }] })
        await open(reading('CHEDRAUI'))
        expect(screen.getByText('0 de 1 productos listos')).toBeVisible()
        expect(screen.getAllByDisplayValue('LECHE LALA ENTERA 1L').length).toBeGreaterThan(0)
    })
    it('avisa qué documento es', async () => {
        await open(reading('MESA 4', 'MESERO 12'))
        expect(screen.getByText(/consumo de restaurante/)).toBeVisible()
    })
})

describe('moderación', () => {
    const profile = {
        username: 'modera',
        role: 'MODERATOR',
        createdAt: `${today}T00:00:00Z`,
        fresh: true,
        tickets: 0,
        devices: 1,
    }
    it('avisa si una tienda cambió su ticket y deja quitar un nombre aprendido', async () => {
        serve({
            'GET /account': profile,
            'GET /moderation/readings': [
                { store: 'Ley', tickets: 30, current: 50, usual: 90, dropped: true },
                { store: 'Oxxo', tickets: 3, current: 0, usual: null, dropped: false },
            ],
            'GET /moderation/words': [{ storeKey: 'LEY', read: 'ARR0Z', name: 'ARROZ', people: 3 }],
        })
        const user = show(<ModerationScreen />)
        await user.click(await screen.findByRole('button', { name: 'Lecturas' }))
        expect(await screen.findAllByRole('alert')).toHaveLength(1)
        await user.click(screen.getByRole('button', { name: 'Nombres' }))
        await user.click(await screen.findByRole('button', { name: 'Dejar de usarlo' }))
        expect(calls.find((c) => c.method === 'POST')).toMatchObject({
            path: '/moderation/words/drop',
            body: { storeKey: 'LEY', read: 'ARR0Z', name: 'ARROZ' },
        })
    })
})

describe('borrar la cuenta', () => {
    it('no deja nada en el teléfono: ni fotos, ni lista, ni ciudad', async () => {
        const stores = fakeCaches()
        await keepPending([photo()])
        await (await caches.open('comprecio-fotos-v1')).put('/fotos/p1', new Response('x'))
        await (await caches.open('comprecio-lector-v1')).put('/modelo', new Response('x'))
        saveCity('Culiacán, Sin.')
        saveList([{ productId: 'a', name: 'ARROZ', quantity: 1 }])
        await removeAccount('prueba-ficticia')
        // El lector se queda: no es de nadie y pesa 31 MB.
        expect([...stores.keys()]).toEqual(['comprecio-lector-v1'])
        expect(loadCity()).toBe('')
        expect([CITY_KEY, LIST_KEY].map((key) => localStorage.getItem(key))).toEqual([null, null])
    })
})
