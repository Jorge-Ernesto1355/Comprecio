import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Review } from '@/app/tickets/escanear/review'
import { Scanner } from '@/app/tickets/escanear/scanner'
import { parseAmount, toDraft } from '@/src/lib/tickets/draft'
import { loadTickets, saveTicket } from '@/src/lib/tickets/storage'
import { rotate } from '@/src/lib/tickets/image'
import { openItem } from './open'

const ticket = {
    store: 'La Esquina',
    date: null,
    total: 25,
    totalMatches: false,
    items: [
        {
            name: 'PAN',
            quantity: 1,
            unitPrice: 20,
            regularPrice: null,
            total: 20,
            needsReview: true,
        },
    ],
}

const nothingLearned = { keys: [], readStore: null, store: null, names: [] }

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('revisión', () => {
    const setup = (shown = ticket) => {
        const onSaved = vi.fn()
        render(
            <Review
                initial={toDraft(shown, shown)}
                readStore="La Esquina"
                storeKeys={['nombre:LAESQUINA']}
                onSaved={onSaved}
                onDiscard={() => {}}
            />,
        )
        return { onSaved, user: userEvent.setup() }
    }

    it('avisa de la suma y de lo dudoso, y pide confirmar antes de guardar así', async () => {
        const { onSaved, user } = setup()
        expect(screen.getByText(/La suma no cuadra: faltan \$5\.00/)).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /sin comprobar/ })).toBeInTheDocument()
        expect(screen.queryByText('Todo listo para guardar')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        expect(onSaved).not.toHaveBeenCalled()
        await user.click(screen.getByRole('button', { name: 'Guardar de todos modos' }))
        expect(onSaved).toHaveBeenCalled()
        expect(loadTickets()[0].items[0].needsReview).toBe(true)
    })

    it('un precio muy distinto al que ya pagó pide confirmar', async () => {
        const known = { ...ticket.items[0], needsReview: false }
        saveTicket({ ...ticket, total: 20, totalMatches: true, items: [known] }, nothingLearned)
        const odd = { ...known, unitPrice: 2000, total: 2000 }
        const { onSaved, user } = setup({
            ...ticket,
            total: 2000,
            totalMatches: true,
            items: [odd],
        })
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        expect(onSaved).not.toHaveBeenCalled()
        expect(screen.getByRole('alert')).toHaveTextContent(
            'PAN: escribiste $2,000.00 y la última vez pagaste $20.00.',
        )
        await user.click(screen.getByRole('button', { name: 'Guardar de todos modos' }))
        expect(onSaved).toHaveBeenCalled()
    })

    it.each([
        ['2099-01-05', 'La fecha del ticket (5 de enero de 2099) todavía no llega.'],
        ['2001-01-01', 'La fecha del ticket (1 de enero de 2001) es de hace más de un año.'],
    ])('una fecha rara (%s) pide confirmar', async (date, message) => {
        const items = [{ ...ticket.items[0], needsReview: false }]
        const { onSaved, user } = setup({
            ...ticket,
            date: date as unknown as null,
            total: 20,
            totalMatches: true,
            items,
        })
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        expect(onSaved).not.toHaveBeenCalled()
        expect(screen.getByRole('alert')).toHaveTextContent(message)
        await user.click(screen.getByRole('button', { name: 'Guardar de todos modos' }))
        expect(onSaved).toHaveBeenCalled()
    })

    it('un 3x2 se arregla de un toque con el precio que sí se pagó', async () => {
        const item = {
            ...ticket.items[0],
            quantity: 3,
            unitPrice: 20,
            total: 40,
            needsReview: false,
        }
        const { onSaved, user } = setup({
            ...ticket,
            total: 40,
            totalMatches: true,
            items: [item],
        })
        expect(screen.getByText('Llevaste 3 y pagaste 2.')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Sí, era 3x2: $13.33 cada uno' }))
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        expect(onSaved).toHaveBeenCalled()
        expect(loadTickets()[0].items[0]).toMatchObject({
            quantity: 3,
            unitPrice: 13.33,
            regularPrice: 20,
            total: 40,
            needsReview: false,
        })
    })

    it('un aumento normal no estorba al guardar', async () => {
        const known = { ...ticket.items[0], needsReview: false }
        saveTicket({ ...ticket, total: 20, totalMatches: true, items: [known] }, nothingLearned)
        const items = [{ ...known, unitPrice: 26, total: 26 }]
        const { onSaved, user } = setup({ ...ticket, total: 26, totalMatches: true, items })
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        expect(onSaved).toHaveBeenCalled()
    })

    it('muestra la foto y libera su URL al salir', async () => {
        URL.createObjectURL = vi.fn(() => 'blob:foto')
        URL.revokeObjectURL = vi.fn()
        const view = render(
            <Review
                initial={toDraft(ticket, ticket)}
                photos={[new File(['x'], 'foto.jpg', { type: 'image/jpeg' })]}
                readStore={null}
                storeKeys={[]}
                onSaved={() => {}}
                onDiscard={() => {}}
            />,
        )
        expect(await screen.findByAltText('Foto de tu ticket')).toHaveAttribute('src', 'blob:foto')
        view.unmount()
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:foto')
        expect(localStorage.length).toBe(0)
    })

    it('corregir un número no quita el aviso; "Está correcto" sí', async () => {
        const { user } = setup({ ...ticket, total: 20, totalMatches: true })
        const card = () => screen.queryByRole('listitem', { name: 'Producto 1, por revisar' })
        await user.type(screen.getByLabelText('Importe'), '5')
        expect(card()).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Está correcto' }))
        expect(card()).not.toBeInTheDocument()
    })

    it('pide confirmar si cantidad por precio no da el importe, aunque la suma cuadre', async () => {
        const odd = {
            ...ticket,
            totalMatches: true,
            items: [{ ...ticket.items[0], quantity: 2, total: 25, needsReview: false }],
        }
        const onSaved = vi.fn()
        render(
            <Review
                initial={toDraft(odd, odd)}
                readStore={null}
                storeKeys={[]}
                onSaved={onSaved}
                onDiscard={() => {}}
            />,
        )
        const user = userEvent.setup()
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        expect(onSaved).not.toHaveBeenCalled()
        await user.click(screen.getByRole('button', { name: 'Guardar de todos modos' }))
        expect(onSaved).toHaveBeenCalled()
    })

    it('muestra el dinero con dos decimales y el precio normal solo si se pide', async () => {
        const { user } = setup()
        await openItem(user)
        expect(screen.getByLabelText('Importe')).toHaveValue('20.00')
        expect(screen.getByLabelText('Total del ticket')).toHaveValue('25.00')
        expect(screen.queryByLabelText('Precio normal')).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: /agregar precio normal/ }))
        await user.type(screen.getByLabelText('Precio normal'), '21.90')
        await user.clear(screen.getByLabelText('Precio normal'))
        expect(screen.getByLabelText('Precio normal')).toBeInTheDocument()
    })

    it('permite agregar un producto y no guarda precios vacíos', async () => {
        const { onSaved, user } = setup()
        await user.click(screen.getByRole('button', { name: 'Agregar producto' }))
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        expect(screen.getByRole('alert')).toHaveTextContent('Producto 2: escribe el nombre.')
        await user.click(screen.getByRole('button', { name: /Quitar producto 2/ }))
        expect(screen.queryByLabelText('Producto 2')).not.toBeInTheDocument()
        expect(onSaved).not.toHaveBeenCalled()
    })
})

describe('entrada y utilidades', () => {
    it('rechaza un archivo que no es imagen', async () => {
        render(<Scanner />)
        const input = screen.getByLabelText('Subir una foto')
        await userEvent
            .setup({ applyAccept: false })
            .upload(input, new File(['hola'], 'nota.txt', { type: 'text/plain' }))
        expect(await screen.findByRole('alert')).toHaveTextContent('no es una foto')
    })

    it('entiende comas y miles', () => {
        expect(['12,5', '1,234.50', '$ 8', 'abc', ''].map(parseAmount)).toEqual([
            12.5,
            1234.5,
            8,
            null,
            null,
        ])
    })

    it('gira la imagen un cuarto de vuelta y regresa igual', () => {
        const image = { data: Uint8Array.from([1, 2, 3, 4, 5, 6]), width: 3, height: 2 }
        expect([...rotate(image, 90).data]).toEqual([4, 1, 5, 2, 6, 3])
        expect(rotate(rotate(image, 90), 270)).toEqual(image)
        expect([...rotate(rotate(image, 180), 180).data]).toEqual([...image.data])
    })
})
