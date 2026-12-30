import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Scanner } from '@/app/tickets/escanear/scanner'
import { SCAN_ERRORS } from '@/src/lib/tickets/errors'
import type { Progress } from '@/src/lib/tickets/ocr.worker'

const workers: FakeWorker[] = []
const last = () => workers.at(-1)!
class FakeWorker {
    onmessage: ((event: { data: unknown }) => void) | null = null
    onerror: (() => void) | null = null
    terminate = vi.fn()
    postMessage = vi.fn()
    constructor() {
        workers.push(this)
    }
}

beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('Worker', FakeWorker)
    URL.createObjectURL = vi.fn(() => 'blob:foto')
    URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

const start = () => {
    render(<Scanner />)
    fireEvent.change(screen.getByLabelText('Subir una foto'), {
        target: { files: [new File(['x'], 't.jpg', { type: 'image/jpeg' })] },
    })
}
const send = (progress: Progress) =>
    act(() => last().onmessage!({ data: { type: 'progress', ...progress } }))
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const current = () => screen.getByRole('list').querySelector('[aria-current=step]')!.textContent

describe('arrastrar y soltar', () => {
    const photo = () => new File(['x'], 't.jpg', { type: 'image/jpeg' })
    const drag = (type: 'dragOver' | 'drop', files: File[]) =>
        // `false`: se atrapó y el navegador no abre el archivo.
        fireEvent[type](document.body, { dataTransfer: { types: ['Files'], files } })

    it('avisa dónde soltar, se apaga al salir y lee la foto soltada', async () => {
        render(<Scanner />)
        expect(drag('dragOver', [])).toBe(false)
        expect(screen.getByText('Suelta la foto aquí')).toBeInTheDocument()
        await wait(400)
        expect(screen.queryByText('Suelta la foto aquí')).not.toBeInTheDocument()
        drag('dragOver', [])
        expect(drag('drop', [photo()])).toBe(false)
        expect(screen.getByText('Foto agregada')).toBeInTheDocument()
        expect(last().postMessage).toHaveBeenCalledOnce()
    })

    it('explica si sueltan varias fotos o algo que no es una foto', async () => {
        render(<Scanner />)
        drag('drop', [photo(), photo()])
        expect(screen.getByRole('alert')).toHaveTextContent('Suelta una sola foto a la vez.')
        drag('drop', [new File(['x'], 'lista.pdf', { type: 'application/pdf' })])
        await wait(0)
        expect(screen.getByRole('alert')).toHaveTextContent(SCAN_ERRORS.notImage)
    })

    it('mientras lee, otra foto soltada no interrumpe ni abre el archivo', () => {
        start()
        const reading = last()
        expect(drag('drop', [photo()])).toBe(false)
        expect(last()).toBe(reading)
        expect(reading.postMessage).toHaveBeenCalledOnce()
    })
})

describe('pantalla de lectura', () => {
    it('muestra la foto y la etapa de verdad, sin porcentaje inventado', async () => {
        start()
        await wait(0)
        expect(screen.getByAltText('La foto que elegiste')).toHaveAttribute('src', 'blob:foto')
        expect(current()).toBe('Abrir la foto')
        send({ stage: 'download', megas: 12 })
        expect(current()).toBe('Descargar el lector (solo la primera vez)')
        expect(screen.getByText(/12 MB de 31/)).toBeInTheDocument()
        send({ stage: 'read' })
        expect(current()).toBe('Leer el ticket')
        expect(screen.queryByText(/%/)).not.toBeInTheDocument()
    })

    it('explica la tardanza y, si la descarga se corta, culpa a la conexión', async () => {
        start()
        send({ stage: 'download', megas: 3 })
        await wait(8000)
        expect(screen.getByText(/La descarga va lenta/)).toBeInTheDocument()
        send({ stage: 'download', megas: 4 })
        expect(screen.queryByText(/La descarga va lenta/)).not.toBeInTheDocument()
        await wait(120_000)
        expect(screen.getByRole('alert')).toHaveTextContent(SCAN_ERRORS.model)
    })

    it.each(['open', 'prepare', 'read', 'check'] as const)(
        'cancela en la etapa %s y ya no hace caso de respuestas tardías',
        (stage) => {
            start()
            send({ stage })
            const old = last()
            fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
            expect(old.terminate).toHaveBeenCalled()
            act(() => old.onmessage!({ data: { type: 'progress', stage: 'read' } }))
            expect(screen.getByLabelText('Tomar foto')).toHaveFocus()
            expect(screen.queryByRole('alert')).not.toBeInTheDocument()
        },
    )
})
