/** Dos tickets en una foto, un ticket en dos fotos y precios cambiados, en pantalla. */
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Scanner } from '@/app/tickets/escanear/scanner'
import { scanPhoto } from '@/src/lib/tickets/client'
import { parseBoxes, type Reading } from '@/src/lib/tickets/parse'
import { loadTickets } from '@/src/lib/tickets/storage'
import { swapItems, type Swap } from '@/src/lib/tickets/swap'
import { ticketBoxes, type Line } from './boxes'

vi.mock('@/src/lib/tickets/client', async (original) => ({
    ...(await original<typeof import('@/src/lib/tickets/client')>()),
    scanPhoto: vi.fn(),
    cancelScan: vi.fn(),
}))

const row = (name: string, total: string): Line => [
    [100, '1'],
    [200, name],
    [800, total],
    [1100, total],
]
const head: Line = [
    [100, 'CANT. DESCRIPCION'],
    [800, 'PRECIO'],
    [1100, 'IMPORTE'],
]
const foot = (total: string): Line => [
    [700, 'TOTAL'],
    [1100, total],
]
const read = (...lines: Line[]) => parseBoxes(ticketBoxes(lines))
const milk = row('LECHE LALA 1L', '40.00')
const rice = row('ARROZ SOS 900G', '28.00')
const soap = row('JABON NEUTRO 100G', '18.00')

let swaps: Swap[] = []
const uploads: string[] = []
beforeEach(() => {
    localStorage.clear()
    swaps = []
    uploads.length = 0
    URL.createObjectURL = () => 'blob:x'
    URL.revokeObjectURL = () => {}
    vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
            uploads.push(url.replace(/.*\/api\/v1/, ''))
            return new Response(JSON.stringify({ data: { swaps } }))
        }),
    )
})
afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.mocked(scanPhoto).mockReset()
})

const photo = (name: string) => new File(['x'], name, { type: 'image/jpeg' })
async function start(...readings: (Reading | Error)[]) {
    for (const one of readings)
        if (one instanceof Error) vi.mocked(scanPhoto).mockRejectedValueOnce(one)
        else vi.mocked(scanPhoto).mockResolvedValueOnce(one)
    const user = userEvent.setup()
    render(<Scanner />)
    await user.upload(screen.getByLabelText('Subir una foto'), photo('a.jpg'))
    await screen.findByText(/productos? listos/)
    return user
}
const save = () => screen.getByRole('button', { name: 'Guardar ticket' })

it('después de guardar el primero abre el segundo, y se guardan aparte', async () => {
    const user = await start({
        ...read(head, milk, foot('40.00')),
        next: read(head, soap, foot('18.00')),
    })
    expect(screen.getByText(/más de un ticket/)).toBeInTheDocument()
    await user.click(save())
    expect(screen.getByText(/Ahora revisa el otro/)).toBeInTheDocument()
    await user.click(save())
    expect(screen.getByText('Ticket guardado en este dispositivo.')).toBeInTheDocument()
    expect(loadTickets().map((t) => t.total)).toEqual([40, 18])
})

it('descartar uno no pierde el otro', async () => {
    const user = await start({
        ...read(head, milk, foot('40.00')),
        next: read(head, soap, foot('18.00')),
    })
    await user.click(screen.getByRole('button', { name: 'Descartar y escanear otro' }))
    await user.click(save())
    expect(loadTickets().map((t) => t.total)).toEqual([18])
})

it('agrega la parte de abajo y la suma cuadra', async () => {
    const user = await start(read(head, milk, rice), read(rice, soap, foot('86.00')))
    await user.upload(screen.getByLabelText('Agregar otra foto'), photo('b.jpg'))
    expect(await screen.findByText('Juntamos 2 fotos.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Agregar otra foto')).not.toBeInTheDocument()
    expect(screen.getByAltText('Foto 2 de tu ticket')).toBeInTheDocument()
    await user.click(save())
    expect(loadTickets()[0]).toMatchObject({ total: 86, totalMatches: true })
    expect(loadTickets()[0].items).toHaveLength(3)
})

it('si la segunda foto no sirve, la primera sigue ahí', async () => {
    const user = await start(read(head, milk, rice), new Error('No se ve un ticket.'))
    await user.upload(screen.getByLabelText('Agregar otra foto'), photo('b.jpg'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Tu ticket sigue como estaba')
    expect(screen.getByLabelText('Agregar otra foto')).toBeInTheDocument()
})

it('un ticket completo no pide otra foto', async () => {
    await start(read(head, milk, foot('40.00')))
    expect(screen.queryByLabelText('Agregar otra foto')).not.toBeInTheDocument()
})

it('pregunta por los precios cambiados, los cambia y se puede deshacer', async () => {
    swaps = [{ items: [0, 1], whole: false }]
    const user = await start(read(head, milk, rice, foot('68.00')))
    await user.click(save())
    await user.click(await screen.findByRole('button', { name: 'Sí, cambiarlos' }))
    const items = () => loadTickets()[0].items.map((i) => [i.name, i.unitPrice, i.total])
    expect(items()).toEqual([
        ['LECHE LALA 1L', 28, 28],
        ['ARROZ SOS 900G', 40, 40],
    ])
    expect(loadTickets()).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(items()[0]).toEqual(['LECHE LALA 1L', 40, 40])
    await user.click(screen.getByRole('button', { name: 'No, están bien' }))
    expect(screen.queryByText(/cambiados de lugar/)).not.toBeInTheDocument()
})

it('cambia el renglón entero con todo y cantidad, o solo el importe', () => {
    const item = (name: string, quantity: number, unitPrice: number) => ({
        name,
        quantity,
        unitPrice,
        regularPrice: null,
        total: quantity * unitPrice,
        needsReview: false,
    })
    const figures = (whole: boolean) =>
        swapItems([item('A', 2, 20), item('B', 1, 56)], [{ items: [0, 1], whole }]).map((i) => [
            i.quantity,
            i.unitPrice,
            i.total,
        ])
    expect(figures(false)).toEqual([
        [2, 28, 56],
        [1, 40, 40],
    ])
    expect(figures(true)).toEqual([
        [1, 56, 56],
        [2, 20, 40],
    ])
})

it('no manda nada hasta guardar', async () => {
    const user = await start(read(head, milk, foot('40.00')))
    expect(uploads).toEqual([])
    await user.click(save())
    await waitFor(() => expect(uploads).toContain('/tickets/check'))
})
