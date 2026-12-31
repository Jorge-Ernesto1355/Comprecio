/** Guardar solo, el resultado, la ciudad que falta y la lista propuesta, en pantalla. */
import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BasketScreen } from '@/app/canasta/basket'
import { Scanner } from '@/app/tickets/escanear/scanner'
import type { TicketReview } from '@/src/lib/api'
import { saveCity } from '@/src/lib/city'
import { loadList, saveList } from '@/src/lib/list'
import { scanPhoto } from '@/src/lib/tickets/client'
import { parseBoxes } from '@/src/lib/tickets/parse'
import { loadLearned, loadTickets } from '@/src/lib/tickets/storage'
import { ticketBoxes, type Line } from './boxes'

vi.mock('@/src/lib/tickets/client', async (original) => ({
    ...(await original<typeof import('@/src/lib/tickets/client')>()),
    scanPhoto: vi.fn(),
    cancelScan: vi.fn(),
}))

const today = new Intl.DateTimeFormat('en-CA').format(new Date())
const nothing: TicketReview = {
    products: 1,
    compared: 0,
    cheaper: null,
    rises: [],
    average: null,
    elsewhere: [],
}
/** Un producto que en Ley estaba $8 más barato. */
const found = (productId: string, extra = {}) => ({
    productId,
    name: `ARROZ ${productId}`,
    store: 'Ley',
    quantity: 1,
    paid: 38,
    price: 30,
    saving: 8,
    date: today,
    ...extra,
})
const compared = (difference: number, stores: number, extra = {}): TicketReview => ({
    ...nothing,
    products: 4,
    compared: 3,
    average: { difference, stores },
    ...extra,
})
let review: TicketReview = nothing
let usual: unknown[] = []
let calls: string[] = []

beforeEach(() => {
    localStorage.clear()
    review = nothing
    usual = []
    calls = []
    URL.createObjectURL = () => 'blob:x'
    URL.revokeObjectURL = () => {}
    vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init: RequestInit = {}) => {
            const path = url.replace(/.*\/api\/v1/, '')
            calls.push(`${init.method ?? 'GET'} ${path}`)
            const data = path.endsWith('/review')
                ? review
                : path === '/usual'
                  ? usual
                  : { swaps: [] }
            return new Response(JSON.stringify({ data }))
        }),
    )
})
afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

/** Un ticket limpio: tienda, fecha de hoy y cuenta exacta. */
function clean() {
    const lines: Line[] = [
        [[100, 'SORIANA']],
        [
            [100, 'CANT. DESCRIPCION'],
            [800, 'PRECIO'],
            [1100, 'IMPORTE'],
        ],
        [
            [100, '1'],
            [200, 'LECHE LALA 1L'],
            [800, '40.00'],
            [1100, '40.00'],
        ],
        [
            [700, 'TOTAL'],
            [1100, '40.00'],
        ],
    ]
    const reading = parseBoxes(ticketBoxes(lines))
    return { ...reading, ticket: { ...reading.ticket, date: today } }
}

async function scan() {
    vi.mocked(scanPhoto).mockResolvedValue(clean())
    const user = userEvent.setup()
    render(<Scanner />)
    await user.upload(
        screen.getByLabelText('Subir una foto'),
        new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
    )
    await screen.findByText('La cuenta cuadró y lo guardamos solo.')
    return user
}

describe('resultado al guardar', () => {
    it('guarda solo sin enseñar nombres y revisa después de subir', async () => {
        await scan()
        expect(loadTickets()).toHaveLength(1)
        expect(loadLearned()).toEqual({ stores: {}, names: {} })
        await screen.findByText('Sin la ciudad donde compraste no podemos comparar precios.')
        const upload = calls.indexOf('POST /tickets')
        const asked = calls.findIndex((call) => call.endsWith('/review'))
        expect(upload).toBeGreaterThanOrEqual(0)
        expect(asked).toBeGreaterThan(upload)
        expect(screen.getByRole('link', { name: 'Ver mi lista' })).toHaveAttribute(
            'href',
            '/canasta',
        )
    })

    /** Que aparezcan en este orden en la pantalla. */
    const inOrder = (...nodes: HTMLElement[]) =>
        nodes.slice(1).forEach((node, i) => {
            expect(nodes[i].compareDocumentPosition(node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
        })

    it('ordena aviso, ciudad, resultado y acciones, sin repetir la explicación', async () => {
        await scan()
        inOrder(
            screen.getByText('Ticket guardado en este dispositivo.'),
            screen.getByText('¿En qué ciudad compraste?'),
            await screen.findByText('Sin la ciudad donde compraste no podemos comparar precios.'),
            screen.getByRole('button', { name: 'Revisar o corregir' }),
            screen.getByRole('link', { name: 'Ver mi lista' }),
        )
        expect(screen.queryByText('Revisa tu súper')).not.toBeInTheDocument()
        expect(screen.queryByText(/De frente, con buena luz/)).not.toBeInTheDocument()
        expect(screen.getByText(/La foto no sale de tu teléfono/)).toBeInTheDocument()
    })

    it.each<[number, number, string, string]>([
        [25, 3, 'Te ahorraste $25.00', 'contra el precio promedio en otras tiendas de tu ciudad.'],
        [1, 1, 'Te ahorraste $1.00', 'comparado con otra tienda de tu ciudad.'],
        [-25, 3, 'Pagaste $25.00 más', 'que el precio promedio en otras tiendas de tu ciudad.'],
        [-1, 1, 'Pagaste $1.00 más', 'que en otra tienda de tu ciudad.'],
        [0.5, 2, 'Pagaste casi lo mismo', 'que el precio promedio en otras tiendas de tu ciudad.'],
        [-0.5, 1, 'Pagaste casi lo mismo', 'que en otra tienda de tu ciudad.'],
    ])('con diferencia %s en %s tiendas dice «%s»', async (difference, stores, title, sentence) => {
        review = compared(difference, stores)
        await scan()
        expect(await screen.findByText(title)).toBeInTheDocument()
        expect(screen.getByText(sentence)).toBeInTheDocument()
        const where = stores === 1 ? '1 tienda' : `${stores} tiendas`
        expect(
            screen.getByText(`Pudimos comparar 3 de 4 productos en ${where}.`),
        ).toBeInTheDocument()
        expect(
            screen.getByText('En ninguno te ahorrabas $1 o más en otra tienda de tu ciudad.'),
        ).toBeInTheDocument()
    })

    it('enseña tres más baratos, el resto plegado, y en cuál tienda conviene', async () => {
        review = compared(25, 2, {
            elsewhere: [
                found('a', { quantity: 2, saving: 16 }),
                found('b', { quantity: 0.455, saving: 3.64 }),
                ...['c', 'd', 'e'].map((id) => found(id)),
            ],
            cheaper: { store: 'Ley', saving: 12, items: ['b', 'c'].map((id) => found(id)) },
            rises: [{ productId: 'z', name: 'ACEITE 1L', amount: 6, since: '2026-10-03' }],
        })
        await scan()
        const list = await screen.findByRole('region', { name: 'Más baratos en otra tienda' })
        const rows = within(list).getAllByRole('listitem')
        expect(rows).toHaveLength(5)
        const more = screen.getByText('Ver 2 más').closest('details')!
        expect(rows.filter((row) => more.contains(row))).toEqual(rows.slice(3))
        expect(more).not.toHaveAttribute('open')
        expect(rows[0]).toHaveTextContent('$16.00 menos en total')
        expect(rows[0]).toHaveTextContent(
            'En Ley a $30.00 cada uno, visto hoy.Pagaste $38.00 cada uno.',
        )
        expect(rows[1]).toHaveTextContent('$3.64 menos en total')
        expect(rows[1]).toHaveTextContent('En Ley a $30.00 el kilo, visto hoy.')
        expect(rows[1]).toHaveTextContent('Pagaste $38.00 el kilo.')
        expect(rows[2]).toHaveTextContent('$8.00 menos')
        expect(rows[2]).not.toHaveTextContent('en total')
        expect(rows[2]).toHaveTextContent('En Ley a $30.00, visto hoy.Pagaste $38.00.')
        expect(
            screen.getByText(
                'Si compras en una sola, te conviene Ley: $12.00 menos en 2 productos.',
            ),
        ).toBeInTheDocument()
        expect(screen.getByText(/También te subió Aceite 1L: \$6\.00/)).toBeInTheDocument()
    })

    it('con un solo producto en esa tienda no la recomienda ni pliega nada', async () => {
        review = compared(8, 1, {
            products: 1,
            compared: 1,
            elsewhere: [found('a')],
            cheaper: { store: 'Ley', saving: 8, items: [found('a')] },
        })
        await scan()
        expect(
            await screen.findByText('Pudimos comparar tu producto en 1 tienda.'),
        ).toBeInTheDocument()
        expect(screen.queryByText(/Si compras en una sola/)).not.toBeInTheDocument()
        expect(screen.queryByText(/^Ver \d/)).not.toBeInTheDocument()
    })

    it('sin comparación, lo que subió es el resultado', async () => {
        const rise = (productId: string, name: string) => ({
            productId,
            name,
            amount: 6,
            since: '2026-10-03',
        })
        review = { ...nothing, rises: [rise('d', 'ACEITE 1L'), rise('e', 'PAN')] }
        await scan()
        expect(await screen.findByText('Aceite 1L te subió $6.00')).toBeInTheDocument()
        expect(screen.getByText('Ver qué más subió')).toBeInTheDocument()
        expect(screen.queryByText('Más baratos en otra tienda')).not.toBeInTheDocument()
        expect(screen.queryByText(/Ninguno estaba/)).not.toBeInTheDocument()
    })

    it('pregunta la ciudad, corrige el ticket y vuelve a revisar', async () => {
        saveCity('Culiacán, Sin.')
        // La ciudad guardada no se pone sola.
        const user = await scan()
        const before = loadTickets()[0]
        expect(before.city).toBeUndefined()
        await screen.findByText('Sin la ciudad donde compraste no podemos comparar precios.')
        review = { ...nothing, products: 2 }
        await user.click(screen.getByRole('button', { name: 'Culiacán, Sin.' }))
        expect(
            await screen.findByText('Todavía no hay precios para comparar en tu ciudad.'),
        ).toBeInTheDocument()
        expect(screen.getByText(/Guardamos tus 2 productos/)).toBeInTheDocument()
        const [after] = loadTickets()
        expect(after).toMatchObject({ city: 'Culiacán, Sin.' })
        expect(after.id).not.toBe(before.id)
        expect(calls).toContain(`DELETE /tickets/${before.id}`)
        expect(calls).toContain(`GET /tickets/${after.id}/review`)
        expect(screen.queryByText('¿En qué ciudad compraste?')).not.toBeInTheDocument()
    })

    it('sin internet el ticket queda guardado y se compara al volver', async () => {
        const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
        await scan()
        expect(
            await screen.findByText(
                'Tu ticket está guardado. Cuando tengas internet lo comparamos.',
            ),
        ).toBeInTheDocument()
        expect(calls.filter((call) => call.endsWith('/review'))).toEqual([])
        online.mockReturnValue(true)
        window.dispatchEvent(new Event('online'))
        expect(await screen.findByText(/Sin la ciudad donde compraste/)).toBeInTheDocument()
    })

    it('lo guardado solo se puede corregir', async () => {
        const user = await scan()
        await user.click(screen.getByRole('button', { name: 'Revisar o corregir' }))
        await user.click(
            await screen.findByRole(
                'button',
                { name: /^Editar tienda, ciudad/ },
                { timeout: 5000 },
            ),
        )
        await user.type(screen.getByLabelText('Tienda'), ' Centro')
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument()
        expect(loadTickets().map((ticket) => ticket.store)).toEqual(['Soriana Centro'])
        expect(screen.queryByText('La cuenta cuadró y lo guardamos solo.')).not.toBeInTheDocument()
    })

    it('lo guardado solo se borra, pero primero pregunta', async () => {
        const user = await scan()
        const [{ id }] = loadTickets()
        await user.click(screen.getByRole('button', { name: 'Borrar' }))
        await user.click(screen.getByRole('button', { name: 'No' }))
        expect(loadTickets()).toHaveLength(1)
        await user.click(screen.getByRole('button', { name: 'Borrar' }))
        await user.click(screen.getByRole('button', { name: 'Sí, borrar' }))
        expect(loadTickets()).toEqual([])
        expect(screen.getByText('Ticket borrado.').closest('[role=status]')).toHaveFocus()
        // Sin ticket guardado vuelve la explicación, ya sin el aviso de la descarga.
        expect(screen.getByText('Revisa tu súper')).toBeInTheDocument()
        expect(screen.queryByText(/La primera vez se descarga/)).not.toBeInTheDocument()
        await waitFor(() => expect(calls).toContain(`DELETE /tickets/${id}`))
    })
})

describe('lista que se hace sola', () => {
    const show = () => {
        render(
            <QueryClientProvider client={new QueryClient()}>
                <BasketScreen />
            </QueryClientProvider>,
        )
        return userEvent.setup()
    }
    const often = [
        { productId: 'a', name: 'ARROZ 1KG', times: 3 },
        { productId: 'b', name: 'LECHE 1L', times: 2 },
    ]

    it('vacía, propone lo que se compra seguido y no cambia nada sola', async () => {
        usual = often
        const user = show()
        await screen.findByText('Tu próxima compra: la hicimos con lo que compras seguido')
        expect(loadList()).toEqual([])
        await user.click(screen.getByRole('button', { name: 'Usar esta lista' }))
        expect(loadList().map((item) => item.productId)).toEqual(['a', 'b'])
    })

    it('empezada, ofrece lo que falta y la manda sin gasto ni tickets', async () => {
        usual = often
        saveList([{ productId: 'a', name: 'ARROZ 1KG', quantity: 2 }])
        const user = show()
        const share = vi.fn(async () => {})
        vi.stubGlobal('navigator', { ...navigator, share })
        await user.click(
            await screen.findByRole('button', { name: 'Agregar lo que compras seguido (1)' }),
        )
        expect(loadList()).toHaveLength(2)
        await user.click(screen.getByRole('button', { name: 'Mandar lista' }))
        expect(share).toHaveBeenCalledWith({
            text: `Lista del súper:\n2 × Arroz 1kg\n1 × Leche 1L\n${location.origin}`,
        })
    })

    it('sin compartir del teléfono abre WhatsApp', async () => {
        saveList([{ productId: 'a', name: 'ARROZ 1KG', quantity: 1 }])
        const open = vi.spyOn(window, 'open').mockReturnValue(null)
        const user = show()
        await user.click(screen.getByRole('button', { name: 'Mandar lista' }))
        expect(open.mock.calls[0][0]).toMatch(/^https:\/\/wa\.me\/\?text=Lista%20del%20s/)
    })
})
