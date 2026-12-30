import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Month } from '@/app/_home/summary'
import type { Home } from '@/src/lib/api'

const summary = (start: string, spent: number, tickets = 1) => ({
    start,
    spent,
    tickets,
    saved: tickets ? 5 : null,
    comparedItems: tickets,
})
const home = (extra: Partial<Home> = {}): Home => ({
    month: summary('2027-01-01', 0, 0),
    firstMonth: '2026-11-01',
    lastMonth: '2026-12-01',
    mostBought: [],
    cheapestIn: [],
    ...extra,
})

/** Cada petición de un mes queda esperando a que la prueba la conteste. */
function server() {
    const pending: Record<string, (response: Response) => void> = {}
    const fetch = vi.fn(
        (url: string) =>
            new Promise<Response>((resolve) => {
                pending[new URL(url).searchParams.get('month')!] = resolve
            }),
    )
    vi.stubGlobal('fetch', fetch)
    // react-query avisa en la siguiente vuelta: se espera antes de mirar la pantalla.
    const reply = (month: string, response: Response) =>
        act(async () => {
            pending[month](response)
            await new Promise((resolve) => setTimeout(resolve, 20))
        })
    return {
        fetch,
        answer: (month: string, spent: number, tickets = 1) =>
            reply(
                month,
                new Response(JSON.stringify({ data: summary(`${month}-01`, spent, tickets) })),
            ),
        fail: (month: string) => reply(month, new Response('{}', { status: 500 })),
    }
}

function show(data: Home) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const view = (value: Home) => (
        <QueryClientProvider client={client}>
            <Month home={value} first={false} />
        </QueryClientProvider>
    )
    const { rerender } = render(view(data))
    return { user: userEvent.setup(), update: (value: Home) => rerender(view(value)) }
}

const button = (name: string) => screen.getByRole('button', { name })
const title = () => screen.getByRole('heading').textContent
/** El atajo se llama igual que la flecha; la flecha va primero. */
const arrow = (name: string) => screen.getAllByRole('button', { name })[0]

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
})

describe('cambio de mes', () => {
    it('recorre de enero hacia atrás, con topes, sin atribuir cifras a otro mes', async () => {
        const api = server()
        const { user } = show(home())
        expect(title()).toBe('Tu gasto y ahorro en enero')
        expect(screen.getByText('Enero 2027')).toBeInTheDocument()
        expect(button('Ver febrero')).toHaveAttribute('aria-disabled', 'true')

        await user.click(arrow('Ver diciembre de 2026'))
        expect(title()).toBe('Tu gasto y ahorro en diciembre de 2026')
        // Mientras llega, las cifras de enero van atenuadas y fuera del lector.
        const old = screen.getByText('0 tickets este mes')
        expect(old.closest('[aria-busy="true"]')).not.toBeNull()
        expect(old.closest('[aria-hidden="true"]')).not.toBeNull()
        await api.answer('2026-12', 120)
        expect(screen.getByText('$120.00')).toBeInTheDocument()
        expect(screen.getByText('1 ticket en diciembre de 2026')).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: /Volver a/ })).not.toBeInTheDocument()

        await user.click(button('Ver noviembre de 2026'))
        await api.answer('2026-11', 0, 0)
        expect(screen.getByText('No tienes tickets de noviembre de 2026.')).toBeInTheDocument()
        expect(screen.queryByText(/este mes/)).not.toBeInTheDocument()
        expect(button('Ver octubre de 2026')).toHaveAttribute('aria-disabled', 'true')
        await user.click(button('Ver octubre de 2026'))
        expect(api.fetch).toHaveBeenCalledTimes(2)
        await user.click(button('Volver a enero'))
        expect(title()).toBe('Tu gasto y ahorro en enero')
    })

    it('con el mes actual vacío lleva directo al último con tickets', async () => {
        const api = server()
        const { user } = show(home())
        expect(screen.getByText('Todavía no tienes tickets de enero.')).toBeInTheDocument()
        await user.click(screen.getByText('Ver diciembre de 2026'))
        expect(screen.queryByText(/próxima compra|primer ticket/)).not.toBeInTheDocument()
        await api.answer('2026-12', 120)
        expect(screen.getByText('$120.00')).toBeInTheDocument()
    })

    it('una respuesta que llega tarde no pisa el mes elegido', async () => {
        const api = server()
        const { user } = show(home())
        await user.click(arrow('Ver diciembre de 2026'))
        await user.click(button('Ver noviembre de 2026'))
        await api.answer('2026-11', 77)
        await api.answer('2026-12', 120)
        expect(title()).toBe('Tu gasto y ahorro en noviembre de 2026')
        expect(screen.getByText('$77.00')).toBeInTheDocument()
        expect(screen.queryByText('$120.00')).not.toBeInTheDocument()
    })

    it('si falla lo dice, deja reintentar y no muestra cifras ajenas', async () => {
        const api = server()
        const { user } = show(home())
        await user.click(arrow('Ver diciembre de 2026'))
        await api.fail('2026-12')
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'No pudimos cargar diciembre de 2026.',
        )
        expect(screen.queryByText('Total gastado')).not.toBeInTheDocument()
        await user.click(button('Intentar de nuevo'))
        await api.answer('2026-12', 120)
        expect(screen.getByText('$120.00')).toBeInTheDocument()
    })

    it('sin meses anteriores no hay selector', () => {
        server()
        show(home({ firstMonth: null, lastMonth: null }))
        expect(screen.queryByRole('button')).not.toBeInTheDocument()
    })

    it('si cambia el mes a media noche no queda en uno futuro ni atorado', async () => {
        const api = server()
        const { user, update } = show(home())
        await user.click(arrow('Ver diciembre de 2026'))
        await api.answer('2026-12', 120)
        await user.click(button('Ver enero'))
        update(home({ month: summary('2027-02-01', 0, 0) }))
        expect(title()).toBe('Tu gasto y ahorro en febrero')
        expect(button('Ver marzo')).toHaveAttribute('aria-disabled', 'true')
    })
})
