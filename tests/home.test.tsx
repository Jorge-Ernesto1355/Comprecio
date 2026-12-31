import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
    daysAgo,
    longDate,
    monthLabel,
    monthName,
    monthTitle,
    readable,
    shortName,
    shiftMonth,
} from '@/app/_home/format'
import { artFor, DetergentArt, OilArt, SackArt, SodaArt } from '@/app/_home/art'
import { BottomNav } from '@/app/_home/chrome'
import { HomeScreen } from '@/app/_home/home'
import { ProductSearch } from '@/app/_home/search'
import { Popular } from '@/app/_home/summary'
import ErrorScreen from '@/app/error'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), usePathname: () => '/' }))

const product = (id: string, name: string) => ({
    id,
    name,
    best: { store: 'Ley', price: 25, date: '2026-03-01' },
})
const ok = (data: unknown) => new Response(JSON.stringify({ data }))
const broken = () => new Response('{}', { status: 500 })

function show(node: React.ReactNode) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
    return client
}

beforeEach(() => {
    localStorage.clear()
    push.mockClear()
})
afterEach(() => {
    cleanup()
    window.history.replaceState(null, '', '/')
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

describe('buscador', () => {
    const popular = [product('1', 'LECHE 1L'), product('2', 'PAN')]

    function server(search: (q: string, signal: AbortSignal) => Promise<Response>) {
        const fetch = vi.fn(async (url: string, init: RequestInit) => {
            if (url.endsWith('/popular')) return ok(popular)
            return search(new URL(url).searchParams.get('q')!, init.signal!)
        })
        vi.stubGlobal('fetch', fetch)
        show(<ProductSearch />)
        return { user: userEvent.setup(), input: screen.getByRole('combobox') }
    }

    it('al enfocar muestra los más escaneados', async () => {
        const { user, input } = server(async () => ok([]))
        expect(input).toHaveAccessibleName('Busca un producto')
        expect(input).toHaveAttribute('aria-expanded', 'false')
        await user.click(input)
        expect(await screen.findByRole('option', { name: /Leche 1L/ })).toHaveTextContent(
            'Desde $25.00 en Ley',
        )
        expect(screen.getByText('Los productos más escaneados')).toBeInTheDocument()
        expect(input).toHaveAttribute('aria-expanded', 'true')
    })

    it('se maneja con el teclado y Enter lleva a la página del elegido', async () => {
        const { user, input } = server(async () => ok([]))
        await user.click(input)
        await screen.findByRole('option', { name: /Pan/ })
        await user.keyboard('{ArrowUp}')
        expect(input).toHaveAttribute(
            'aria-activedescendant',
            screen.getByRole('option', { name: /Pan/ }).id,
        )
        await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
        expect(input).toHaveAttribute('aria-expanded', 'false')
        expect(push).toHaveBeenCalledWith('/productos/2')
        await user.keyboard('{ArrowDown}')
        expect(input).toHaveAttribute('aria-expanded', 'true')
        await user.keyboard('{Escape}')
        expect(input).toHaveAttribute('aria-expanded', 'false')
    })

    it('se cierra al hacer clic fuera', async () => {
        const { user, input } = server(async () => ok([]))
        await user.click(input)
        await user.click(document.body)
        expect(input).toHaveAttribute('aria-expanded', 'false')
    })

    it('con Borrar limpia el campo y deja el foco', async () => {
        const { user, input } = server(async () => ok([]))
        expect(screen.queryByRole('button', { name: 'Borrar' })).not.toBeInTheDocument()
        await user.type(input, 'zz')
        await user.click(screen.getByRole('button', { name: 'Borrar' }))
        expect(input).toHaveValue('')
        expect(input).toHaveFocus()
        expect(await screen.findByRole('option', { name: /Pan/ })).toBeInTheDocument()
    })

    it('cancela la búsqueda anterior y nunca muestra su respuesta', async () => {
        let late: (response: Response) => void = () => {}
        let firstSignal: AbortSignal | undefined
        const { input } = server((q, signal) => {
            if (q !== 'pa') return Promise.resolve(ok([product('4', 'PAPA NUEVA')]))
            firstSignal = signal
            return new Promise((resolve) => (late = resolve))
        })
        fireEvent.focus(input)
        fireEvent.change(input, { target: { value: 'pa' } })
        await waitFor(() => expect(firstSignal).toBeDefined())
        fireEvent.change(input, { target: { value: 'papa' } })
        expect(await screen.findByRole('option', { name: /Papa nueva/ })).toBeInTheDocument()
        expect(firstSignal!.aborted).toBe(true)
        late(ok([product('3', 'PASTA VIEJA')]))
        await new Promise((resolve) => setTimeout(resolve, 30))
        expect(screen.queryByText(/pasta vieja/i)).not.toBeInTheDocument()
    })

    it('no deja elegir resultados anteriores mientras busca lo nuevo', async () => {
        let answer: (response: Response) => void = () => {}
        const { user, input } = server(() => new Promise((resolve) => (answer = resolve)))
        await user.click(input)
        await screen.findByRole('option', { name: /Pan/ })
        const list = screen.getByRole('listbox')

        // Primero durante la espera y luego con la petición en camino.
        fireEvent.change(input, { target: { value: 'le' } })
        for (const wait of [0, 260]) {
            await act(() => new Promise((resolve) => setTimeout(resolve, wait)))
            expect(list).toHaveAttribute('aria-busy', 'true')
            expect(screen.getByRole('status')).toHaveTextContent('Buscando…')
            await user.keyboard('{ArrowDown}{Enter}')
            await user.click(screen.getByRole('option', { name: /Pan/ }))
            expect(input).not.toHaveAttribute('aria-activedescendant')
            expect(input).toHaveAttribute('aria-expanded', 'true')
            expect(push).not.toHaveBeenCalled()
        }

        answer(ok([product('5', 'LECHE 2L')]))
        await screen.findByRole('option', { name: /Leche 2L/ })
        expect(list).toHaveAttribute('aria-busy', 'false')
        await user.keyboard('{ArrowDown}{Enter}')
        expect(input).toHaveAttribute('aria-expanded', 'false')
    })

    it('avisa cuando no hay resultados y cuando falla', async () => {
        const { user, input } = server(async (q) => (q === 'zz' ? ok([]) : broken()))
        await user.type(input, 'zz')
        expect(
            await screen.findAllByText(/No encontramos «zz»\. Prueba con una sola palabra/),
        ).not.toHaveLength(0)
        await user.clear(input)
        await user.type(input, 'xx')
        expect(await screen.findByRole('button', { name: 'Intentar de nuevo' })).toBeInTheDocument()
    })

    it('al volver de una ficha la búsqueda sigue escrita', async () => {
        const { user, input } = server(async () => ok([product('9', 'LECHE LALA 1L')]))
        await user.type(input, 'lala')
        await user.click(await screen.findByRole('option', { name: /Leche lala/i }))
        expect(push).toHaveBeenCalledWith('/productos/9')
        cleanup()
        show(<ProductSearch />)
        expect(await screen.findByDisplayValue('lala')).toBeInTheDocument()
    })

    it('sin productos lo dice, y tocar uno sin precio lleva a su página', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ok([])),
        )
        show(<ProductSearch />)
        await userEvent.setup().click(screen.getByRole('combobox'))
        expect(
            await screen.findAllByText(/Todavía no hay productos\. Aparecerán/),
        ).not.toHaveLength(0)
        cleanup()

        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ok([{ id: '1', name: 'PAN', best: null }])),
        )
        show(<ProductSearch />)
        const user = userEvent.setup()
        await user.click(screen.getByRole('combobox'))
        await user.click(await screen.findByRole('option', { name: /Aún sin precio/ }))
        expect(push).toHaveBeenCalledWith('/productos/1')
    })
})

describe('inicio', () => {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mazatlan' })
    const start = `${today.format(new Date()).slice(0, 7)}-01`
    const empty = {
        month: { start, spent: 0, tickets: 0, saved: null, comparedItems: 0 },
        firstMonth: null,
        lastMonth: null,
        mostBought: [],
        cheapestIn: [],
    }
    const full = {
        month: { start, spent: 93, tickets: 2, saved: 12, comparedItems: 3 },
        firstMonth: null,
        lastMonth: null,
        mostBought: [
            {
                productId: '1',
                name: 'LECHE ENTERA 1L',
                price: 30,
                store: 'Ley',
                date: '2026-03-01',
                change: { direction: 'up', amount: 2 },
            },
        ],
        cheapestIn: [
            {
                productId: '1',
                name: 'LECHE ENTERA 1L',
                store: 'Ávila',
                price: 26,
                date: '2026-03-01',
                next: { store: 'Ley', price: 30 },
                difference: 4,
            },
        ],
    }
    const serve = (home: unknown) =>
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string) => ok(url.endsWith('/home') ? home : [])),
        )
    const headings = () => screen.getAllByRole('heading').map((h) => h.textContent)
    const titles = (second: string) => [
        'Busca un producto',
        'Ahorra en cada ticket del súper',
        second,
        `Tu gasto y ahorro en ${monthName()}`,
        'Lo que más compras',
        'Más barato en…',
    ]
    const notices = async (user: ReturnType<typeof userEvent.setup>, label: string) => {
        await user.click(await screen.findByRole('button', { name: label }))
        return screen.getByRole('dialog', { name: 'Avisos' })
    }
    const ticket = (id: string) => ({
        id,
        savedAt: '2026-03-01T10:00:00.000Z',
        store: 'Ley',
        date: '2026-03-01',
        total: 25,
        totalMatches: true,
        items: [
            {
                name: 'LECHE',
                quantity: 1,
                unitPrice: 25,
                regularPrice: null,
                total: 25,
                needsReview: false,
            },
        ],
    })

    it('pasa los productos más comprados con flechas, toque y teclado', async () => {
        const [first] = full.mostBought
        const names = ['LECHE', 'PAN', 'HUEVO', 'ARROZ', 'CAFE']
        serve({
            ...full,
            mostBought: names.map((name, i) => ({ ...first, productId: `p${i}`, name })),
        })
        show(<HomeScreen />)
        const user = userEvent.setup()
        const section = within(await screen.findByRole('region', { name: 'Lo que más compras' }))
        const status = (text: string) =>
            expect(section.getByText(/^\d de 5/)).toHaveTextContent(text)
        await user.click(await section.findByRole('button', { name: 'Producto siguiente' }))
        status('2 de 5: Pan')
        await user.click(section.getByRole('button', { name: 'Producto anterior' }))
        await user.click(section.getByRole('button', { name: 'Producto anterior' }))
        status('5 de 5: Cafe')

        // Tocar una de atrás la trae al frente; solo la del frente abre el producto.
        const milk = section.getByRole('link', { name: /Leche/ })
        expect(fireEvent.click(milk, { detail: 1 })).toBe(false)
        status('1 de 5: Leche')

        act(() => section.getByRole('link', { name: /Huevo/ }).focus())
        status('3 de 5: Huevo')
    })

    it('con un solo producto no hay flechas', async () => {
        serve(full)
        show(<HomeScreen />)
        await screen.findByText('Subió $2.00')
        expect(screen.queryByRole('button', { name: 'Producto siguiente' })).toBeNull()
    })

    it('muestra las cifras y los textos, en orden', async () => {
        serve(full)
        show(<HomeScreen />)
        expect(await screen.findByText(/Pagaste \$12\.00 menos/)).toBeInTheDocument()
        expect(screen.getByText('$93.00')).toBeInTheDocument()
        expect(screen.getByText('$12.00')).toBeInTheDocument()
        expect(screen.getByText('Contra el promedio')).toBeInTheDocument()
        expect(screen.getByText('2 tickets este mes')).toBeInTheDocument()
        expect(screen.getAllByText('Leche entera 1L')).toHaveLength(2)
        expect(screen.getByText('en Ley')).toBeInTheDocument()
        expect(screen.getByText(/^hace \d+/)).toBeInTheDocument()
        expect(screen.getByText('Subió $2.00')).toBeInTheDocument()
        expect(screen.getByText('En Ley cuesta $30.00. Ahorras $4.00.')).toBeInTheDocument()
        expect(screen.getByText('Precio del 1 de marzo')).toBeInTheDocument()
        // Con tickets, el gasto va primero: la barra de abajo no debe taparlo al abrir.
        const [search, title, popular, month, ...rest] = titles('Los más escaneados')
        expect(headings()).toEqual([search, title, month, popular, ...rest])
        expect(screen.queryByRole('button', { name: /Buscar precio de/ })).not.toBeInTheDocument()
    })

    it.each([
        [0, 1, 'Sin ahorros este mes', '$0.00', '1 ticket este mes'],
        [null, 3, 'Faltan precios', 'Aún no sabemos', '3 tickets este mes'],
    ])('con ahorro %s lo explica', async (saved, count, note, figure, tickets) => {
        serve({ ...full, month: { start, spent: 93, tickets: count, saved, comparedItems: 0 } })
        show(<HomeScreen />)
        expect(await screen.findByText(note)).toBeInTheDocument()
        expect(screen.getByText(figure)).toBeInTheDocument()
        expect(screen.getByText(tickets)).toBeInTheDocument()
    })

    it('sin tickets este mes muestra $0 y ofrece ir al último mes con compras', async () => {
        const last = `${shiftMonth(start.slice(0, 7), -2)}-01`
        serve({ ...empty, firstMonth: last, lastMonth: last })
        show(<HomeScreen />)
        const name = monthLabel(last.slice(0, 7), start.slice(0, 7))
        expect(await screen.findByRole('button', { name: `Ver ${name}` })).toBeInTheDocument()
        expect(screen.getByText(`Todavía no tienes tickets de ${monthName()}.`)).toBeInTheDocument()
        expect(screen.getAllByText('$0.00')).toHaveLength(1)
    })

    it('con un ticket guardado en el teléfono cambia la invitación por lo más escaneado', async () => {
        localStorage.setItem(
            'comprecio:tickets:v1',
            JSON.stringify({ tickets: [ticket('a')], stores: {}, names: {} }),
        )
        let down = true
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string) => {
                if (url.endsWith('/home')) return ok(empty)
                if (url.endsWith('/popular'))
                    return down
                        ? broken()
                        : ok([product('7', 'KIWI'), { id: '8', name: 'SANDIA', best: null }])
                return ok({ id: 'a' })
            }),
        )
        const user = userEvent.setup()
        show(<HomeScreen />)
        const section = await screen.findByRole('region', { name: 'Los más escaneados' })
        expect(screen.queryByText('Sube tu ticket de compra')).not.toBeInTheDocument()
        expect(screen.queryByText('Cómo funciona')).not.toBeInTheDocument()
        await within(section).findByText('No pudimos cargar los productos.')
        down = false
        await user.click(within(section).getByRole('button', { name: 'Intentar de nuevo' }))
        const kiwi = await within(section).findByRole('link', {
            name: /^Kiwi \$25\.00 en Ley Visto /,
        })
        expect(
            within(section).getByRole('link', { name: 'Sandia Sin precio reciente' }),
        ).toBeInTheDocument()
        expect(kiwi).toHaveAttribute('href', '/productos/7')
    })

    it('la primera vez cada módulo dice qué aparecerá y muestra los pasos', async () => {
        serve(empty)
        show(<HomeScreen />)
        expect(await screen.findByText('Aún sin tickets')).toBeInTheDocument()
        expect(await screen.findByText('Cómo funciona')).toBeInTheDocument()
        expect(screen.getByText('¡Escanea uno!')).toBeInTheDocument()
        expect(screen.getByText('0 tickets este mes')).toBeInTheDocument()
        expect(screen.getByText(/Escanea tu primer ticket/)).toBeInTheDocument()
        expect(screen.getByText('Toca uno para ver su precio')).toBeInTheDocument()
        expect(screen.getByText('Aquí verás lo que más compras')).toBeInTheDocument()
        expect(screen.getByText(/Cuando un producto tuyo tenga precio/)).toBeInTheDocument()
        // El «$» suelto es de las cifras que ruedan, ocultas al lector.
        const amounts = screen.getAllByText(/\$/).map((node) => node.textContent)
        expect(amounts.filter((text) => text !== '$')).toEqual(['$0.00'])
        for (const step of ['1. Toma la foto', '2. Revisa los precios', '3. Compra más barato'])
            expect(screen.getByText(step)).toBeInTheDocument()
    })

    it('un mosaico de ejemplo busca ese producto', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string) => {
                if (url.endsWith('/home')) return ok(empty)
                return ok(url.includes('/search') ? [product('9', 'HUEVO 30PZ')] : [])
            }),
        )
        show(<HomeScreen />)
        await userEvent
            .setup()
            .click(await screen.findByRole('button', { name: 'Buscar precio de huevos' }))
        const input = screen.getByRole('combobox')
        expect(input).toHaveValue('huevo')
        expect(input).toHaveFocus()
        expect(input).toHaveAttribute('aria-expanded', 'true')
        expect(await screen.findByRole('option', { name: /Huevo 30pz/ })).toBeInTheDocument()
    })

    it('los productos propios y los más baratos son enlaces a su página', async () => {
        serve(full)
        show(<HomeScreen />)
        const links = await screen.findAllByRole('link', { name: /Leche entera 1L/ })
        expect(links.map((link) => link.getAttribute('href'))).toEqual([
            '/productos/1',
            '/productos/1',
        ])
    })

    it('la campana sin avisos lo dice y se cierra con Escape, Cerrar y tocando fuera', async () => {
        serve(full)
        show(<HomeScreen />)
        const user = userEvent.setup()
        const bell = screen.getByRole('button', { name: 'Avisos' })
        const exits = [
            () => user.keyboard('{Escape}'),
            () => user.click(screen.getByRole('button', { name: 'Cerrar' })),
            // El fondo oscuro es parte del panel: tocarlo es tocar el panel mismo.
            () => user.click(screen.getByRole('dialog')),
        ]
        for (const exit of exits) {
            const panel = await notices(user, 'Avisos')
            expect(panel).toHaveTextContent('No tienes avisos')
            await exit()
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
            expect(bell).toHaveFocus()
        }
    })

    it.each([
        [1, 'Tienes 1 ticket que todavía no se suma.', 'No pudimos sumar 1 ticket. Sigue'],
        [2, 'Tienes 2 tickets que todavía no se suman.', 'No pudimos sumar 2 tickets. Siguen'],
    ])('la campana avisa de %s pendientes y rechazados', async (count, pending, rejected) => {
        const ids = Array.from({ length: count }, (_, i) => `r${i}`)
        localStorage.setItem(
            'comprecio:tickets:v1',
            JSON.stringify({ tickets: [...ids, ...ids.map((id) => `p${id}`)].map(ticket) }),
        )
        localStorage.setItem('comprecio:subidos:v1', JSON.stringify({ sent: [], rejected: ids }))
        // Sin internet la subida falla una sola vez y no deja reintentos sueltos.
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string) => (url.endsWith('/tickets') ? broken() : ok(empty))),
        )
        show(<HomeScreen />)
        const panel = await notices(userEvent.setup(), 'Avisos: 2')
        expect(panel).toHaveTextContent(pending)
        expect(panel).toHaveTextContent(rejected)
        await screen.findByText(/Escanea el ticket de tu próxima compra/)
        expect(screen.queryByText('Cómo funciona')).not.toBeInTheDocument()
    })

    it('la barra de abajo lleva al inicio, a escanear y a mis gastos', async () => {
        const scroll = vi.fn()
        vi.stubGlobal('scrollTo', scroll)
        serve(full)
        show(
            <>
                <HomeScreen />
                <BottomNav />
            </>,
        )
        const user = userEvent.setup()
        const bar = screen.getByRole('navigation', { name: 'Principal' })
        await user.click(within(bar).getByRole('button', { name: 'Inicio' }))
        expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
        expect(within(bar).getByRole('link', { name: 'Escanear ticket' })).toHaveAttribute(
            'href',
            '/tickets/escanear',
        )
        await user.click(within(bar).getByRole('button', { name: 'Mis gastos' }))
        expect(screen.getByRole('heading', { name: /Tu gasto y ahorro/ })).toHaveFocus()
    })

    it('mientras carga ya se ven los títulos, y a los 5 s avisa que tarda', async () => {
        vi.useFakeTimers()
        vi.stubGlobal(
            'fetch',
            vi.fn(() => new Promise(() => {})),
        )
        show(<HomeScreen />)
        await act(() => vi.advanceTimersByTimeAsync(10))
        expect(headings()).toEqual(
            titles('Sube tu ticket de compra').toSpliced(4, 0, 'Cómo funciona'),
        )
        expect(screen.queryByText(/Está tardando/)).not.toBeInTheDocument()
        await act(() => vi.advanceTimersByTimeAsync(5000))
        expect(screen.getByText(/Está tardando más de lo normal/)).toBeInTheDocument()
    })

    it('si falla la pantalla reemplaza el contenido, reintenta una vez y deja escanear', async () => {
        let answer: (response: Response) => void = () => {}
        let calls = 0
        vi.stubGlobal(
            'fetch',
            vi.fn((url: string) => {
                if (!url.endsWith('/home')) return Promise.resolve(ok([]))
                if (++calls === 1) return Promise.reject(new TypeError('sin red'))
                return new Promise<Response>((resolve) => (answer = resolve))
            }),
        )
        show(
            <>
                <HomeScreen />
                <BottomNav />
            </>,
        )
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'No pudimos conectar con ComprecioTus tickets siguen guardados en este teléfono.',
        )
        expect(screen.getAllByRole('alert')).toHaveLength(1)
        expect(headings()).toEqual(['No pudimos conectar con Comprecio'])
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
        const links = screen.getAllByRole('link', { name: 'Escanear ticket' })
        expect(links).toHaveLength(2)
        for (const link of links) expect(link).toHaveAttribute('href', '/tickets/escanear')
        expect(await screen.findByText(/Nuevo intento automático en \d+ s/)).toBeInTheDocument()
        expect(screen.getByRole('alert')).not.toHaveTextContent('Nuevo intento')
        const retry = screen.getByRole('button', { name: 'Intentar de nuevo' })
        fireEvent.click(retry)
        await waitFor(() => expect(retry).toHaveTextContent('Reintentando…'))
        expect(retry).toHaveAttribute('aria-disabled', 'true')
        fireEvent.click(retry)
        expect(calls).toBe(2)
        answer(ok(full))
        expect(await screen.findByText('$93.00')).toBeInTheDocument()
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('se recupera solo y entonces sube lo pendiente', async () => {
        vi.useFakeTimers()
        let down = true
        const fetch = vi.fn(async (url: string) => {
            if (url.endsWith('/home')) return down ? broken() : ok(full)
            return ok([])
        })
        vi.stubGlobal('fetch', fetch)
        const uploads = () => fetch.mock.calls.filter(([url]) => url.endsWith('/tickets')).length
        show(<HomeScreen />)
        await act(() => vi.advanceTimersByTimeAsync(100))
        expect(screen.getByRole('alert')).toBeInTheDocument()
        localStorage.setItem('comprecio:tickets:v1', JSON.stringify({ tickets: [ticket('a')] }))
        down = false
        expect(uploads()).toBe(0)
        await act(() => vi.advanceTimersByTimeAsync(17_000))
        await act(() => vi.advanceTimersByTimeAsync(1000))
        expect(screen.getByText('$93.00')).toBeInTheDocument()
        expect(uploads()).toBe(1)
    })

    it('sin internet lo dice claro', async () => {
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => Promise.reject(new TypeError('sin red'))),
        )
        show(<HomeScreen />)
        const alert = await screen.findByRole('alert')
        expect(alert).toHaveTextContent('No tienes internet')
        expect(alert).toHaveTextContent('Revisa tu wifi o tus datos.')
    })

    it('si falla al actualizar conserva los datos y avisa', async () => {
        serve(full)
        const client = show(<HomeScreen />)
        await screen.findByText('$93.00')
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => broken()),
        )
        await act(() => client.invalidateQueries({ queryKey: ['home'] }))
        const panel = await notices(userEvent.setup(), 'Avisos: 1')
        expect(panel).toHaveTextContent('No pudimos actualizar')
        expect(screen.getByText('$93.00')).toBeInTheDocument()
    })

    it('las fechas sin hora no se corren de día', () => {
        expect(longDate('2026-03-01')).toBe('1 de marzo')
        expect(monthName(new Date('2027-01-01T03:00:00Z'))).toBe('diciembre')
        expect(shiftMonth('2027-01', -1)).toBe('2026-12')
        expect(shiftMonth('2026-12', 1)).toBe('2027-01')
        expect(monthLabel('2026-10', '2026-12')).toBe('octubre')
        expect(monthLabel('2025-12', '2026-01')).toBe('diciembre de 2025')
        expect(monthTitle('2026-12')).toBe('Diciembre 2026')
        expect(daysAgo('2026-03-01', new Date(2026, 2, 1, 0, 30))).toBe('hoy')
        expect(daysAgo('2026-02-27', new Date(2026, 2, 1, 23, 30))).toBe('hace 2 días')
        expect(daysAgo('2025-08-20', new Date(2026, 2, 1))).toBe('hace 6 meses')
        expect(daysAgo('2008-01-01', new Date(2026, 2, 1))).toBe('hace 18 años')
    })

    it('los nombres del ticket se muestran legibles sin tocar los que ya lo son', () => {
        expect(readable('LECHE ENTERA 1L')).toBe('Leche entera 1L')
        expect(readable('ARROZ 1000GR')).toBe('Arroz 1000gr')
        expect(readable('ÁTUN 2 L')).toBe('Átun 2 L')
        expect(readable('Pan Bimbo GDE')).toBe('Pan Bimbo GDE')
        expect(readable('AZUCAR 1/900gr')).toBe('Azucar 1/900gr')
        expect(shortName('VASO PLASTICO NO. 32 EU REYMA 20/25PZ')).toBe(
            'Vaso plastico no. 32 reyma 25pz',
        )
        expect(shortName('PLATANO 1/1kg')).toBe('Platano 1kg')
        expect(shortName('LECHE ENTERA 1/2L')).toBe('Leche entera 1/2L')
        expect(shortName('QUESO 3/4KG')).toBe('Queso 3/4kg')
    })
})

describe('pantalla de error', () => {
    it('ofrece reintentar y volver al inicio, sin reintento automático', async () => {
        const retry = vi.fn()
        show(<ErrorScreen retry={retry} />)
        expect(screen.getByRole('alert')).toHaveTextContent('Tus tickets siguen guardados')
        expect(screen.getByRole('heading', { name: 'Algo salió mal' })).toBeInTheDocument()
        await userEvent.setup().click(screen.getByRole('button', { name: 'Intentar de nuevo' }))
        expect(retry).toHaveBeenCalledOnce()
        expect(screen.queryByText(/automático/)).not.toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/')
    })
})

describe('dibujo del producto', () => {
    it.each([
        ['COCA COLA 3L', SodaArt],
        ['REFRESCO PEPSI 600ML', SodaArt],
        ['ACEITE NUTRIOLI 850ML', OilArt],
        ['DETERGENTE ARIEL 900G', DetergentArt],
        ['JABON EN POLVO ROMA', DetergentArt],
        ['ARROZ VERDE VALLE 900G', SackArt],
        ['FRIJOL PINTO', SackArt],
        ['AZUCAR ESTANDAR 1KG', SackArt],
        ['ACEITE DE BEBE', undefined],
        ['ACEITE JOHNSON BABY', undefined],
        ['ACEITE PARA MOTOR', undefined],
        ['JABON DE TOCADOR', undefined],
        ['DETERGENTE LIQUIDO', undefined],
        ['ARROZ CON LECHE', undefined],
        ['FRIJOLES REFRITOS', undefined],
        ['REFRESCO EN POLVO', undefined],
        ['COCO RALLADO', undefined],
    ])('%s', (name, art) => expect(artFor(name)).toBe(art))
})

describe('filtros de los más escaneados', () => {
    const popular = (name: string) => ({ ...product(name, name), category: 'bebidas', tickets: 1 })

    it('pide cada filtro, lo anuncia y del vacío regresa a todo', async () => {
        const fetch = vi.fn(async (url: string) =>
            ok(
                url.endsWith('category=despensa')
                    ? []
                    : [popular(url.endsWith('category=bebidas') ? 'COCA' : 'PAN')],
            ),
        )
        vi.stubGlobal('fetch', fetch)
        const user = userEvent.setup()
        show(<Popular />)
        await screen.findByRole('link', { name: /^Pan \$25\.00 en Ley 1 ticket · visto / })
        expect(screen.queryByRole('button', { name: /^En / })).toBeNull()

        await user.click(screen.getByRole('button', { name: 'Bebidas' }))
        expect(await screen.findByRole('link', { name: /^Coca / })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Bebidas' })).toHaveAttribute(
            'aria-pressed',
            'true',
        )
        expect(screen.getByRole('status')).toHaveTextContent('1 producto de Bebidas')

        await user.click(screen.getByRole('button', { name: 'Despensa' }))
        await screen.findByText('Nadie ha escaneado productos de Despensa en los últimos 60 días.')
        await user.click(screen.getByRole('button', { name: 'Ver todo' }))
        expect(screen.getByRole('button', { name: 'Todo' })).toHaveFocus()
        expect(await screen.findByRole('link', { name: /^Pan / })).toBeInTheDocument()
    })

    it('mientras carga otro filtro no deja los de antes, y nombra la ciudad si no hay', async () => {
        localStorage.setItem('comprecio:ciudad:v1', 'Los Mochis, Sin.')
        let answer!: (response: Response) => void
        vi.stubGlobal(
            'fetch',
            vi.fn((url: string) =>
                url.endsWith('near=1')
                    ? new Promise<Response>((resolve) => (answer = resolve))
                    : Promise.resolve(ok([popular('PAN')])),
            ),
        )
        const user = userEvent.setup()
        show(<Popular />)
        await screen.findByRole('link', { name: /^Pan / })

        await user.click(screen.getByRole('button', { name: 'En Los Mochis, Sin.' }))
        expect(screen.queryByRole('link')).toBeNull()
        expect(screen.getByRole('status')).toHaveTextContent('Cargando…')

        await act(async () => answer(ok([])))
        expect(
            await screen.findByText(
                'Nadie ha escaneado en Los Mochis, Sin. en los últimos 60 días.',
            ),
        ).toBeInTheDocument()
    })

    it('con un servidor anterior no ofrece filtros', async () => {
        serve([product('1', 'PAN')])
        show(<Popular />)
        await screen.findByRole('link', { name: /^Pan / })
        expect(screen.queryByRole('group')).toBeNull()
        expect(screen.getByText('Entre todos los que usan Comprecio')).toBeInTheDocument()
    })

    function serve(data: unknown) {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ok(data)),
        )
    }
})
