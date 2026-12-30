import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useFailed } from '@/app/_home/ui'
import { Recover } from '@/app/tickets/recuperar/recover'
import { TicketsScreen } from '@/app/tickets/tickets'
import { loadDeleted, loadLearned, loadTickets } from '@/src/lib/tickets/storage'

const ticket = (id: string, store: string, total: number) => ({
    id,
    savedAt: '2026-12-29T18:00:00.000Z',
    store,
    date: '2026-12-20',
    total,
    totalMatches: true,
    items: [
        {
            name: 'PAN',
            quantity: 1,
            unitPrice: total,
            regularPrice: null,
            total,
            needsReview: false,
        },
    ],
})
const save = (...tickets: unknown[]) =>
    localStorage.setItem('comprecio:tickets:v1', JSON.stringify({ tickets }))
const page = (node: React.ReactNode) => {
    render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>)
    return userEvent.setup()
}
const click = (user: ReturnType<typeof userEvent.setup>, name: string | RegExp) =>
    user.click(screen.getByRole('button', { name }))

beforeEach(() => {
    localStorage.clear()
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => Promise.reject(new TypeError('sin red'))),
    )
})
afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

describe('mis tickets', () => {
    it('borrar pide confirmación, no pierde el foco y anuncia', async () => {
        save(ticket('a', 'Ley', 20))
        const user = page(<TicketsScreen />)
        await user.click(await screen.findByRole('button', { expanded: false }))
        await click(user, 'Borrar')
        expect(screen.getByRole('alert')).toHaveTextContent('Ya no contará en tu gasto.')
        expect(screen.getByRole('button', { name: 'No' })).toHaveFocus()
        await click(user, 'No')
        expect(screen.getByRole('button', { name: 'Borrar' })).toHaveFocus()
        await click(user, 'Borrar')
        await click(user, 'Sí, borrar')
        expect(screen.getByText('Ticket borrado.').closest('[role=status]')).toHaveFocus()
        expect(
            await screen.findByRole('heading', { name: 'Aún no tienes tickets' }),
        ).toBeInTheDocument()
        expect(loadDeleted()).toEqual(['a'])
    })

    it('corregir guarda otro en su lugar, sin hablar de foto ni enseñar nombres', async () => {
        save(ticket('a', 'Ley', 20))
        const user = page(<TicketsScreen />)
        await user.click(await screen.findByRole('button', { expanded: false }))
        await click(user, 'Corregir')
        expect(
            await screen.findByRole('heading', { name: 'Corrige tu ticket' }),
        ).toBeInTheDocument()
        expect(document.body.textContent).not.toMatch(/foto|escane/i)
        await click(user, 'Editar tienda, ciudad, fecha o total')
        await user.clear(screen.getByLabelText('Tienda'))
        await user.type(screen.getByLabelText('Tienda'), 'Soriana')
        await click(user, 'Guardar ticket')
        expect(await screen.findByText('Soriana')).toBeInTheDocument()
        expect(screen.getByText('Cambios guardados.').closest('[role=status]')).toHaveFocus()
        expect(loadTickets()).toHaveLength(1)
        expect(loadDeleted()).toEqual(['a'])
        expect(loadLearned()).toEqual({ stores: {}, names: {} })
    })

    it('al corregir hasta quedar igual a otro avisa, y deja guardar o no', async () => {
        save(ticket('a', 'Ley', 20), ticket('b', 'Soriana', 20))
        const user = page(<TicketsScreen />)
        await user.click((await screen.findAllByRole('button', { expanded: false }))[0])
        await user.click(screen.getAllByRole('button', { name: 'Corregir' })[0])
        await click(user, 'Editar tienda, ciudad, fecha o total')
        const other = screen.getByLabelText<HTMLInputElement>('Tienda')
        const name = other.value === 'Ley' ? 'Soriana' : 'Ley'
        await user.clear(other)
        await user.type(other, name)
        await click(user, 'Guardar ticket')
        expect(screen.getByRole('alert')).toHaveTextContent(`${name} · 20 de diciembre`)
        expect(screen.getByRole('button', { name: 'No guardarlo otra vez' })).toHaveFocus()
        expect(loadDeleted()).toEqual([])
        // Cambiar algo después del aviso lo vuelve a evaluar.
        await user.type(other, ' Centro')
        expect(screen.queryByText('Parece que ya guardaste este ticket')).not.toBeInTheDocument()
        await user.clear(other)
        await user.type(other, name)
        await click(user, 'Guardar ticket')
        await click(user, 'Guardar de todos modos')
        expect(loadTickets().map((t) => t.store)).toEqual([name, name])
    })

    it('el enlace lleva el token en el fragmento y, sin compartir ni copiar, se muestra', async () => {
        const user = page(<TicketsScreen />)
        const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValueOnce()
        await user.click(await screen.findByRole('button', { name: 'Guardar mi enlace' }))
        expect(writeText.mock.calls[0][0]).toMatch(/\/tickets\/recuperar#[\w-]{43}$/)
        expect(screen.getByText(/Enlace copiado/)).toBeInTheDocument()
        writeText.mockRejectedValue(new Error('no'))
        await click(user, 'Guardar mi enlace')
        expect(screen.getByText(/\/tickets\/recuperar#/)).toBeInTheDocument()
    })
})

describe('recuperar', () => {
    it('quita el token de la barra y pregunta antes de pedir nada', async () => {
        history.replaceState(null, '', `/tickets/recuperar#${'z'.repeat(43)}`)
        const user = page(<Recover />)
        const button = await screen.findByRole('button', { name: 'Recuperar mis tickets' })
        expect(location.hash).toBe('')
        expect(fetch).not.toHaveBeenCalled()
        await user.click(button)
        expect(await screen.findByText('No se pudo recuperar')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Intentar de nuevo' })).toBeInTheDocument()
    })

    it('dice cuántos venían dañados', async () => {
        const { id: clientId, savedAt, store, date, total, items } = ticket('a', 'Ley', 20)
        const good = { clientId, savedAt, store, date, total, items }
        const bad = { ...good, clientId: 'b', total: -20 }
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => new Response(JSON.stringify({ data: [good, bad] }))),
        )
        history.replaceState(null, '', `/tickets/recuperar#${'z'.repeat(43)}`)
        const user = page(<Recover />)
        await user.click(await screen.findByRole('button', { name: 'Recuperar mis tickets' }))
        expect(await screen.findByText('Recuperamos 1 ticket')).toBeInTheDocument()
        expect(screen.getByText('Un ticket venía dañado y no se pudo traer.')).toBeInTheDocument()
    })

    it('un enlace roto se dice claro', async () => {
        history.replaceState(null, '', '/tickets/recuperar#corto')
        page(<Recover />)
        expect(await screen.findByText('Este enlace no sirve')).toBeInTheDocument()
    })
})

describe('avisar la falla', () => {
    const setup = (failureCount: number, errorUpdateCount = 0) => {
        vi.useFakeTimers()
        return renderHook((query) => useFailed({ data: undefined, errorUpdateCount, ...query }), {
            initialProps: { failureCount },
        })
    }
    const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))

    it('con un intento fallido a los 5 s; sin respuesta, a los 10 s', () => {
        const silent = setup(0)
        pass(9999)
        expect(silent.result.current).toBe(false)
        silent.rerender({ failureCount: 1 })
        expect(silent.result.current).toBe(true)
        silent.rerender({ failureCount: 0 })
        pass(1)
        expect(silent.result.current).toBe(true)
        silent.unmount()

        const failing = setup(1)
        pass(4999)
        expect(failing.result.current).toBe(false)
        pass(1)
        expect(failing.result.current).toBe(true)
    })

    it('con el error final, de inmediato', () => {
        expect(setup(0, 1).result.current).toBe(true)
    })
})
