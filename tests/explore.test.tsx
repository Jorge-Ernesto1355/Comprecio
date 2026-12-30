import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { artFor, BreadArt, EggArt, MilkArt } from '@/app/_home/art'
import { CategoryScreen } from '@/app/categorias/[slug]/category'
import { CategoriesScreen } from '@/app/categorias/categories'
import { ProductScreen } from '@/app/productos/[id]/product'
import { StoresScreen } from '@/app/tiendas/stores'
import { distance, nearest, readableDistance } from '@/src/lib/stores'

function show(node: React.ReactNode) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
    return userEvent.setup()
}
const serve = (data: unknown, status = 200) => {
    const fetch = vi.fn(async (url: string) => {
        void url
        return new Response(JSON.stringify(data), { status })
    })
    vi.stubGlobal('fetch', fetch)
    return fetch
}

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'geolocation')
})

describe('categorías', () => {
    it('lista las que tienen productos', async () => {
        serve({ data: [{ slug: 'bebidas', label: 'Bebidas', products: 1 }] })
        show(<CategoriesScreen />)
        const link = await screen.findByRole('link', { name: 'Bebidas 1 producto' })
        expect(link).toHaveAttribute('href', '/categorias/bebidas')
    })

    it('muestra sus productos y dice cuando el precio es por kilo', async () => {
        const best = { store: 'Ley', price: 52, date: '2026-12-01' }
        serve({
            data: {
                slug: 'frutas-verduras',
                label: 'Frutas y verduras',
                products: [
                    { id: 'a', name: 'AGUACATE HASS', best, unit: 'kilo' },
                    { id: 'b', name: 'KIWI', best: null },
                ],
            },
        })
        show(<CategoryScreen slug="frutas-verduras" />)
        expect(
            await screen.findByRole('link', {
                name: 'Aguacate hass Desde $52.00 por kilo en Ley',
            }),
        ).toHaveAttribute('href', '/productos/a')
        expect(screen.getByRole('link', { name: 'Kiwi Sin precio reciente' })).toBeInTheDocument()
    })

    it('carga la página que sigue sin repetir productos', async () => {
        const page = (ids: string[], next: string | null) => ({
            slug: 'bebidas',
            label: 'Bebidas',
            products: ids.map((id) => ({ id, name: `JUGO ${id}`.toUpperCase(), best: null })),
            next,
        })
        const fetch = vi.fn(async (url: string) =>
            Response.json({
                data: url.includes('after=')
                    ? page(['mango', 'pera'], null)
                    : page(['uva', 'mango'], '3.mango'),
            }),
        )
        vi.stubGlobal('fetch', fetch)
        const user = show(<CategoryScreen slug="bebidas" />)
        await user.click(await screen.findByRole('button', { name: 'Ver más productos' }))
        expect(await screen.findByRole('link', { name: /Jugo pera/ })).toBeInTheDocument()
        expect(screen.getAllByRole('link', { name: /Jugo/ })).toHaveLength(3)
        expect(screen.queryByRole('button', { name: 'Ver más productos' })).not.toBeInTheDocument()
        expect(fetch.mock.calls.some(([url]) => url.includes('limit=20&after=3.mango'))).toBe(true)
    })

    it('avisa si la categoría no existe', async () => {
        serve({}, 404)
        show(<CategoryScreen slug="nada" />)
        expect(await screen.findByRole('alert')).toHaveTextContent('No encontramos esta categoría')
    })
})

describe('tiendas cerca', () => {
    // Centro de Mazatlán.
    const here: [number, number] = [23.2494, -106.4111]
    const file = {
        date: '2026-12-30',
        stores: {
            Ley: [
                [23.26, -106.4111],
                [23.2494, -106.415],
            ],
            Walmart: [[23.27, -106.4111]],
            Merza: [[19.4, -99.1]],
        } as Record<string, [number, number][]>,
    }
    const locate = (run: (ok: PositionCallback, fail: PositionErrorCallback) => void) =>
        Object.defineProperty(navigator, 'geolocation', {
            configurable: true,
            value: { getCurrentPosition: run },
        })

    it('da la sucursal más cercana de cada cadena, sin las lejanas', () => {
        expect(nearest(file, here).map(({ store, at }) => [store, at])).toEqual([
            ['Ley', [23.2494, -106.415]],
            ['Walmart', [23.27, -106.4111]],
        ])
        // Un grado de latitud son unos 111 km.
        expect(distance([23, -106], [24, -106])).toBeCloseTo(111.2, 0)
        expect([0.02, 0.42, 1.24].map(readableDistance)).toEqual(['50 m', '400 m', '1.2 km'])
    })

    it('no pide la ubicación hasta tocar el botón, y no la envía', async () => {
        const run = vi.fn((ok: PositionCallback) =>
            ok({ coords: { latitude: here[0], longitude: here[1] } } as GeolocationPosition),
        )
        locate(run)
        const fetch = serve(file)
        const user = show(<StoresScreen />)
        expect(run).not.toHaveBeenCalled()
        await user.click(screen.getByRole('button', { name: 'Usar mi ubicación' }))
        const rows = within(await screen.findByRole('list')).getAllByRole('listitem')
        expect(rows.map((row) => row.textContent)).toEqual([
            'Ley a 400 mCómo llegar',
            'Walmart a 2.3 kmCómo llegar',
        ])
        expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/tiendas.json'])
        expect(screen.getByRole('link', { name: 'Cómo llegar a Ley' })).toHaveAttribute(
            'href',
            'https://www.google.com/maps/dir/?api=1&destination=23.2494,-106.415',
        )
        expect(screen.getByRole('link', { name: /OpenStreetMap/ })).toBeInTheDocument()
    })

    it('explica qué hacer si no se da permiso', async () => {
        locate((_, fail) => fail({ code: 1 } as GeolocationPositionError))
        serve(file)
        const user = show(<StoresScreen />)
        await user.click(screen.getByRole('button', { name: 'Usar mi ubicación' }))
        expect(await screen.findByRole('alert')).toHaveTextContent('No diste permiso')
        expect(screen.getByRole('button', { name: 'Usar mi ubicación' })).toBeEnabled()
    })
})

describe('ficha del producto', () => {
    const data = {
        id: 'p1',
        name: 'AGUACATE HASS',
        unit: 'pieza',
        category: { slug: 'frutas-verduras', label: 'Frutas y verduras' },
        prices: [{ store: 'Ley', price: 14, date: '2026-12-20', offer: true }],
        history: [
            {
                store: 'Ley',
                points: [
                    { date: '2026-10-01', price: 10 },
                    { date: '2026-11-01', price: 16 },
                    { date: '2026-12-20', price: 14 },
                ],
            },
            {
                store: 'Merza',
                points: [
                    { date: '2026-11-01', price: 15 },
                    { date: '2026-12-01', price: 15 },
                ],
            },
            { store: 'Walmart', points: [{ date: '2026-11-01', price: 15 }] },
        ],
        similar: [],
    }

    it('dice la unidad, la oferta y la categoría', async () => {
        serve({ data })
        show(<ProductScreen id="p1" />)
        expect(await screen.findByText('por pieza')).toBeInTheDocument()
        expect(screen.getByText('En oferta')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Frutas y verduras' })).toHaveAttribute(
            'href',
            '/categorias/frutas-verduras',
        )
    })

    it('muestra el historial de la tienda elegida', async () => {
        serve({ data })
        const user = show(<ProductScreen id="p1" />)
        const section = await screen.findByRole('region', { name: 'Cómo ha cambiado el precio' })
        const inside = within(section)
        expect(section).toHaveTextContent('Subió $4.00 desde el 1 de octubre')
        // Con un solo precio no hay historia.
        expect(inside.getAllByRole('option').map((o) => o.textContent)).toEqual(['Ley', 'Merza'])
        expect(inside.getByRole('img')).toHaveAccessibleName(
            'Gráfica de 3 precios, de $10.00 a $16.00. Abajo está la lista.',
        )
        expect(section).toHaveTextContent('20 de diciembre: $14.00')
        const chart = inside.getByRole('img')
        chart.getBoundingClientRect = () => ({ left: 0, width: 320 }) as DOMRect
        // jsdom no tiene PointerEvent: sin esto el toque llega sin posición.
        fireEvent(chart, new MouseEvent('pointerdown', { clientX: 55, bubbles: true }))
        expect(section).toHaveTextContent('1 de octubre: $10.00')
        await user.selectOptions(inside.getByRole('combobox'), 'Merza')
        expect(section).toHaveTextContent('Igual que desde el 1 de noviembre')
    })

    it('sin historial no enseña una gráfica vacía', async () => {
        serve({ data: { ...data, history: [data.history[2]] } })
        show(<ProductScreen id="p1" />)
        await screen.findByText('por pieza')
        expect(screen.queryByText('Cómo ha cambiado el precio')).not.toBeInTheDocument()
    })

    it('la foto propia se guarda en el teléfono, se ve y se puede quitar', async () => {
        const saved = new Map<string, Response>()
        vi.stubGlobal('caches', {
            open: async () => ({
                match: async (key: string) => saved.get(key)?.clone(),
                put: async (key: string, response: Response) => void saved.set(key, response),
                delete: async (key: string) => saved.delete(key),
            }),
        })
        const close = vi.fn()
        vi.stubGlobal('createImageBitmap', async () => ({ width: 800, height: 600, close }))
        const drawImage = vi.fn()
        vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
            drawImage,
        } as unknown as CanvasRenderingContext2D & null)
        // Como Safari: pide WebP y recibe PNG; entonces debe quedarse con JPEG.
        vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) =>
            done(new Blob(['x'], { type: type === 'image/webp' ? 'image/png' : type })),
        )
        URL.createObjectURL = vi.fn(() => 'blob:foto')
        URL.revokeObjectURL = vi.fn()
        const fetch = serve({ data })
        const user = show(<ProductScreen id="p1" />)
        await screen.findByRole('button', { name: 'Poner foto' })
        await user.upload(
            screen.getByLabelText('Foto del producto'),
            new File(['x'], 'foto.jpg', { type: 'image/jpeg' }),
        )
        expect(await screen.findByAltText('Tu foto del producto')).toBeInTheDocument()
        expect(screen.getByText('Solo tú la ves, en este teléfono.')).toBeInTheDocument()
        expect([...saved.keys()]).toEqual(['/fotos/p1'])
        const asType = vi.mocked(HTMLCanvasElement.prototype.toBlob).mock.calls
        expect(asType.map(([, type]) => type)).toEqual(['image/webp', 'image/jpeg'])
        // Se ve a 96 px: no se guarda de más.
        expect(drawImage.mock.calls[0].slice(-2)).toEqual([288, 288])
        // Recorta el centro: 600 de lado, 100 desde la izquierda.
        expect(drawImage.mock.calls[0].slice(1, 5)).toEqual([100, 0, 600, 600])
        // Solo se pidieron los precios y las ciudades: la foto no viajó.
        const asked = fetch.mock.calls.map(([url]) => url.replace(/.*\/api\/v1/, ''))
        expect(asked.toSorted()).toEqual(['/products/cities', '/products/p1/prices'])
        for (const [, init] of fetch.mock.calls as unknown as [string, RequestInit?][])
            expect(init?.body).toBeUndefined()
        await user.click(screen.getByRole('button', { name: 'Quitar foto' }))
        expect(await screen.findByRole('button', { name: 'Poner foto' })).toBeInTheDocument()
        expect(saved.size).toBe(0)
        vi.restoreAllMocks()
    })
})

describe('dibujo del producto', () => {
    it('solo si es lo que se vende, no un ingrediente', () => {
        expect(artFor('LECHE LALA 1L')).toBe(MilkArt)
        expect(artFor('HUEVO SAN JUAN 18PZ')).toBe(EggArt)
        expect(artFor('PAN BIMBO BLANCO')).toBe(BreadArt)
        for (const name of [
            'CHOCOLATE HUEVO KINDER 20G',
            'HUEVO KINDER',
            'JABON DE LECHE GRISI',
            'MOLDE PARA PAN 1PZ',
            'SHAMPOO MANZANA SAVILE',
            'LECHE CONDENSADA LA LECHERA',
        ])
            expect(artFor(name)).toBeUndefined()
    })
})
