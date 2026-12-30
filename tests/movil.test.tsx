/** Uso con una mano: «atrás» cierra lo abierto, búsquedas recientes, deshacer y errores de campo. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SearchSheet } from '@/app/_home/search'
import { Sheet, useBack } from '@/app/_home/sheet'
import { BasketScreen } from '@/app/canasta/basket'
import { Field } from '@/app/tickets/escanear/ui'
import { loadList, saveList } from '@/src/lib/list'
import { loadSearches, rememberSearch } from '@/src/lib/searches'

const replace = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }))

const show = (node: React.ReactNode) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
    return userEvent.setup()
}
const goBack = () =>
    act(async () => {
        const done = new Promise((resolve) =>
            window.addEventListener('popstate', resolve, { once: true }),
        )
        window.history.back()
        await done
    })

beforeEach(() => {
    localStorage.clear()
    replace.mockClear()
    vi.stubGlobal(
        'fetch',
        vi.fn(
            async () =>
                new Response(JSON.stringify({ data: [{ id: '7', name: 'LECHE 1L', best: null }] })),
        ),
    )
})
afterEach(() => {
    cleanup()
    window.history.replaceState(null, '', '/')
    vi.unstubAllGlobals()
})

it('«atrás» cierra el panel, y cerrarlo con su botón no deja una parada de más', async () => {
    function Page() {
        const [open, setOpen] = useState(false)
        return (
            <>
                <button onClick={() => setOpen(true)}>Abrir</button>
                {open && (
                    <Sheet label="Panel" onClose={() => setOpen(false)}>
                        <p>Dentro</p>
                    </Sheet>
                )}
            </>
        )
    }
    window.history.replaceState({ page: 1 }, '')
    const user = show(<Page />)
    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    expect(window.history.state).toMatchObject({ comprecioAbierto: true })
    await goBack()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(window.history.state).toEqual({ page: 1 })

    await user.click(screen.getByRole('button', { name: 'Abrir' }))
    await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    await waitFor(() => expect(window.history.state).toEqual({ page: 1 }))
})

it('si lo abierto pide confirmar, «atrás» vuelve a preguntar', async () => {
    const back = vi.fn(() => true)
    function Page() {
        useBack(true, back)
        return null
    }
    show(<Page />)
    await goBack()
    await goBack()
    expect(back).toHaveBeenCalledTimes(2)
    expect(window.history.state).toMatchObject({ comprecioAbierto: true })
})

it('buscar desde la barra: recuerda lo que sirvió, lo repite de un toque y se puede borrar', async () => {
    rememberSearch('Leche')
    rememberSearch('pan')
    rememberSearch('leche')
    expect(loadSearches()).toEqual(['leche', 'pan'])
    const user = show(<SearchSheet onClose={() => {}} />)
    const input = screen.getByRole('combobox', { name: 'Busca un producto' })
    await user.click(screen.getByRole('button', { name: 'pan' }))
    expect(input).toHaveValue('pan')
    await user.click(await screen.findByRole('option', { name: /Leche 1L/ }))
    expect(replace).toHaveBeenCalledWith('/productos/7')
    expect(loadSearches()).toEqual(['pan', 'leche'])
    await user.click(screen.getByRole('button', { name: 'Borrar' }))
    await user.click(screen.getByRole('button', { name: 'Borrar recientes' }))
    expect(loadSearches()).toEqual([])
})

it('lo que se quita de la lista se puede regresar a su lugar, aunque fuera lo último', async () => {
    const [a, b] = [
        { productId: 'a', name: 'ARROZ', quantity: 3 },
        { productId: 'b', name: 'PAN', quantity: 1 },
    ]
    saveList([a, b])
    const user = show(<BasketScreen />)
    await user.click(screen.getByRole('button', { name: 'Quitar ARROZ de la lista' }))
    expect(loadList()).toEqual([b])
    await user.click(screen.getByRole('button', { name: /Deshacer/ }))
    expect(loadList()).toEqual([a, b])

    act(() => saveList([a]))
    await user.click(screen.getByRole('button', { name: 'Quitar ARROZ de la lista' }))
    expect(screen.getByText('Tu lista está vacía')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Deshacer/ }))
    expect(loadList()).toEqual([a])
})

it('el error de un campo se lee con él y no le cambia el nombre', () => {
    render(<Field id="x" label="Tu usuario" value="" onChange={() => {}} error="Falta" />)
    const input = screen.getByRole('textbox', { name: 'Tu usuario' })
    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription('Falta')
})
