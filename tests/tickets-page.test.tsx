import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Header } from '@/app/_home/chrome'
import { TicketsScreen } from '@/app/tickets/tickets'

const ticket = (id: string, extra: object = {}) => ({
    id,
    savedAt: '2026-12-29T18:00:00.000Z',
    store: `Tienda ${id}`,
    date: '2026-12-20',
    total: 45.45,
    totalMatches: true,
    items: [
        {
            name: 'KIWI',
            quantity: 0.455,
            unitPrice: 99.9,
            regularPrice: null,
            total: 45.45,
            needsReview: false,
        },
    ],
    ...extra,
})
const save = (tickets: unknown[], marks = { sent: [] as string[], rejected: [] as string[] }) => {
    localStorage.setItem('comprecio:tickets:v1', JSON.stringify({ tickets }))
    localStorage.setItem('comprecio:subidos:v1', JSON.stringify(marks))
}
const page = () => {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <TicketsScreen />
        </QueryClientProvider>,
    )
    return userEvent.setup()
}

beforeEach(() => {
    // Sin internet la subida falla una sola vez y no deja reintentos sueltos.
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => Promise.reject(new TypeError('sin red'))),
    )
})
afterEach(() => {
    cleanup()
    window.history.replaceState(null, '', '/')
    localStorage.clear()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

it('dibuja 20 tickets y luego más por bloques; el total cuenta todos', async () => {
    save(Array.from({ length: 45 }, (_, i) => ticket(`t${i}`)))
    const user = page()
    const cards = () => screen.getAllByRole('button', { name: /^Tienda t/ })
    expect(await screen.findByText(/^45 tickets/)).toBeInTheDocument()
    expect(cards()).toHaveLength(20)
    await user.click(screen.getByRole('button', { name: 'Ver más tickets' }))
    expect(cards()).toHaveLength(40)
    await user.click(screen.getByRole('button', { name: 'Ver más tickets' }))
    expect(cards()).toHaveLength(45)
    expect(screen.queryByRole('button', { name: 'Ver más tickets' })).not.toBeInTheDocument()
})

describe('menú del perfil', () => {
    const setup = () => {
        render(<Header notices={[]} />)
        return {
            user: userEvent.setup(),
            button: screen.getByRole('button', { name: 'Tu menú' }),
        }
    }

    it.each([
        [0, 'Aún no tienes'],
        [1, '1 guardado'],
        [3, '3 guardados'],
    ])('con %s tickets dice «%s»', async (count, text) => {
        save(Array.from({ length: count }, (_, i) => ticket(`${i}`)))
        const { user, button } = setup()
        await user.click(button)
        const link = screen.getByRole('link', { name: `Mis tickets ${text}` })
        expect(link).toHaveAttribute('href', '/tickets')
        expect(link).toHaveFocus()
    })

    it('se cierra con Escape, tocando fuera, con su botón y al elegir, y regresa el foco', async () => {
        const { user, button } = setup()
        const exits = [
            () => user.keyboard('{Escape}'),
            // El fondo oscuro es parte del panel: tocarlo es tocar el panel mismo.
            () => user.click(screen.getByRole('dialog')),
            () => user.click(screen.getByRole('button', { name: 'Cerrar' })),
        ]
        for (const exit of exits) {
            await user.click(button)
            await exit()
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
            expect(button).toHaveFocus()
        }
        await user.click(button)
        const link = screen.getByRole('link', { name: /Mis tickets/ })
        link.addEventListener('click', (event) => event.preventDefault())
        await user.click(link)
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        // Al terminar la salida ya no queda en la página.
        await waitFor(() => expect(link).not.toBeInTheDocument())
    })

    it('no conviven el menú y los avisos', async () => {
        const { user, button } = setup()
        await user.click(button)
        await user.click(screen.getByRole('button', { name: 'Avisos' }))
        expect(screen.getAllByRole('dialog')).toHaveLength(1)
        expect(screen.getByRole('dialog', { name: 'Avisos' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus()
        await user.click(button)
        expect(screen.getAllByRole('dialog')).toHaveLength(1)
        expect(screen.getByRole('dialog', { name: 'Tu menú' })).toBeInTheDocument()
    })
})

describe('página de mis tickets', () => {
    // La sección de la copia también es de nivel 2 y no es un mes.
    const months = () =>
        screen
            .getAllByRole('heading', { level: 2 })
            .map((h) => h.textContent)
            .filter((text) => text !== 'Guarda una copia de tus tickets')
    const cards = () =>
        screen
            .getAllByRole('button', { expanded: false })
            .map((button) => button.textContent!.split('$')[0])

    it('agrupa por mes del más nuevo al más viejo, también al cambiar de año', async () => {
        save([
            ticket('vieja', { date: '2025-12-31', savedAt: '2026-01-02T12:00:00Z' }),
            ticket('nueva', { date: '2026-01-01', savedAt: '2026-01-02T12:00:00Z' }),
            ticket('hoy', { date: '2026-12-20' }),
            // 05:00 UTC del día 1 todavía es 31 de octubre en Mazatlán.
            ticket('sinfecha', { date: null, savedAt: '2026-11-01T05:00:00Z' }),
            ticket('futura', { date: '2027-05-01', savedAt: '2026-10-29T20:00:00Z' }),
        ])
        page()
        await screen.findByText('Tienda hoy')
        expect(months()).toEqual(['Diciembre 2026', 'Octubre 2026', 'Enero 2026', 'Diciembre 2025'])
        expect(cards()).toEqual(
            ['hoy', 'sinfecha', 'futura', 'nueva', 'vieja'].map((id) => `Tienda ${id}`),
        )
        expect(screen.getByText(/Guardado el 31 de octubre/)).toBeInTheDocument()
        expect(screen.getByText(/Guardado el 29 de octubre/)).toBeInTheDocument()
        expect(screen.getByText('$227.25 en total')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Escanear ticket' })).toHaveAttribute(
            'href',
            '/tickets/escanear',
        )
    })

    it('sin total suma los productos y lo dice; sin tienda también', async () => {
        save([ticket('a', { total: null, store: null }), ticket('b', { total: 0 })])
        page()
        expect(await screen.findByText('Tienda sin nombre')).toBeInTheDocument()
        expect(screen.getAllByText('Suma de los productos')).toHaveLength(2)
        expect(screen.getByText('$90.90 en total')).toBeInTheDocument()
    })

    it('solo dice el estado de lo que no se ha sumado', async () => {
        save([ticket('subido'), ticket('pendiente'), ticket('rechazado')], {
            sent: ['subido'],
            rejected: ['rechazado'],
        })
        page()
        const card = (id: string) =>
            screen.getByRole('button', { name: new RegExp(`Tienda ${id}`) })
        await screen.findByText('Tienda subido')
        expect(card('pendiente')).toHaveTextContent('Pendiente de sumar')
        expect(card('rechazado')).toHaveTextContent('No pudimos sumarlo')
        expect(card('subido')).not.toHaveTextContent(/sumar/)
    })

    it('al entrar sube lo pendiente y la etiqueta se quita sola', async () => {
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => new Response('{}', { status: 201 })),
        )
        save([ticket('a')])
        page()
        await screen.findByText('Tienda a')
        await waitFor(() =>
            expect(screen.queryByText('Pendiente de sumar')).not.toBeInTheDocument(),
        )
    })

    it('abre y cierra el detalle; lo cerrado queda fuera de alcance y pueden abrirse varias', async () => {
        save([ticket('a'), ticket('b')])
        const user = page()
        const [first, second] = await screen.findAllByRole('button', { expanded: false })
        const detail = document.getElementById(first.getAttribute('aria-controls')!)!
        expect(detail).toHaveAttribute('inert')
        await user.click(first)
        await user.click(second)
        expect(first).toHaveAttribute('aria-expanded', 'true')
        expect(second).toHaveAttribute('aria-expanded', 'true')
        expect(detail).not.toHaveAttribute('inert')
        expect(within(detail).getByText('Kiwi')).toBeInTheDocument()
        expect(within(detail).getByText('0.455 × $99.90')).toBeInTheDocument()
        expect(within(detail).getByText('Total')).toBeInTheDocument()
        await user.click(first)
        expect(detail).toHaveAttribute('inert')
        expect(second).toHaveAttribute('aria-expanded', 'true')
    })

    it('vacío invita a escanear', async () => {
        page()
        expect(
            await screen.findByRole('heading', { name: 'Aún no tienes tickets' }),
        ).toBeInTheDocument()
        expect(screen.getByText('Escanea el primero y aquí lo verás.')).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Escanear ticket' })).toBeInTheDocument()
    })

    it('un ticket dañado no rompe la página', async () => {
        save([
            { id: 'roto' },
            ticket('raro', { savedAt: 'ayer', date: '2026-99-99' }),
            ticket('bien'),
        ])
        page()
        expect(await screen.findByText('Tienda bien')).toBeInTheDocument()
        expect(months()).toEqual(['Diciembre 2026', 'Sin fecha'])
        expect(screen.getByText('Tienda raro')).toBeInTheDocument()
    })
})
