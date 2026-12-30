/** Dictar en el buscador, con un reconocedor falso: el de verdad solo existe en el teléfono. */
import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProductSearch } from '@/app/_home/search'
import { tidySpeech } from '@/src/lib/dictation'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }))

let mics: FakeMic[] = []
class FakeMic {
    lang = ''
    onresult?: (event: unknown) => void
    onerror?: (event: unknown) => void
    onend?: () => void
    start = vi.fn()
    stop = vi.fn()
    abort = vi.fn()
    constructor() {
        mics.push(this)
    }
    say(text: string) {
        act(() => this.onresult?.({ results: [[{ transcript: text }]] }))
    }
}
function show() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const view = render(
        <QueryClientProvider client={client}>
            <ProductSearch />
        </QueryClientProvider>,
    )
    return { user: userEvent.setup(), ...view }
}
const field = () => screen.getByRole('combobox')
const mic = () => screen.getByRole('button', { name: 'Buscar con la voz' })

beforeEach(() => {
    mics = []
    vi.stubGlobal('webkitSpeechRecognition', FakeMic)
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response(JSON.stringify({ data: [] }))),
    )
})
afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
})

describe('dictar', () => {
    it('sin reconocedor no hay botón y se escribe como siempre', async () => {
        vi.stubGlobal('webkitSpeechRecognition', undefined)
        const { user } = show()
        expect(screen.queryByRole('button', { name: 'Buscar con la voz' })).toBeNull()
        await user.type(field(), 'leche')
        expect(field()).toHaveValue('leche')
    })

    it('el micrófono se prende solo al tocar, escribe lo dicho y se puede parar', async () => {
        const { user } = show()
        expect(mics).toHaveLength(0)
        await user.click(mic())
        expect(mics[0].lang).toBe('es-MX')
        expect(mics[0].start).toHaveBeenCalledOnce()
        expect(screen.getByText(/Te escucho/)).toBeInTheDocument()
        mics[0].say('Leche Lala de 1.5 litros.')
        expect(field()).toHaveValue('Leche Lala de 1.5 litros')
        await user.click(screen.getByRole('button', { name: 'Dejar de escuchar' }))
        expect(mics[0].stop).toHaveBeenCalledOnce()
        expect(screen.queryByText(/Te escucho/)).toBeNull()
    })

    it('lo que se escribe a mano no lo pisa el dictado', async () => {
        const { user } = show()
        await user.click(mic())
        mics[0].say('arroz')
        await user.type(field(), ' sos')
        expect(mics[0].abort).toHaveBeenCalled()
        mics[0].say('otra cosa')
        expect(field()).toHaveValue('arroz sos')
    })

    it('sin permiso lo dice y deja escribir', async () => {
        const { user } = show()
        await user.click(mic())
        act(() => {
            mics[0].onerror?.({ error: 'not-allowed' })
            mics[0].onend?.()
        })
        expect(screen.getByText(/No hay permiso/)).toBeInTheDocument()
        expect(mic()).toBeInTheDocument()
    })

    it('al cerrar la pantalla suelta el micrófono', async () => {
        const { user, unmount } = show()
        await user.click(mic())
        unmount()
        expect(mics[0].abort).toHaveBeenCalled()
    })

    it('quita los signos del dictado', () => {
        expect(tidySpeech('¿Huevo San Juan, 18 piezas?')).toBe('Huevo San Juan 18 piezas')
    })
})
