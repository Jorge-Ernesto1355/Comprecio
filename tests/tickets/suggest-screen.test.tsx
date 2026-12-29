import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Review } from '@/app/tickets/escanear/review'
import { toDraft } from '@/src/lib/tickets/draft'
import type { Reason } from '@/src/lib/tickets/parse'
import { loadLearned, loadTickets } from '@/src/lib/tickets/storage'
import { openItem } from './open'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

function setup(
    name: string,
    reasons: Reason[],
    total = 20,
    flagged = reasons.length > 0 || total !== 20,
) {
    const item = { name, quantity: 1, unitPrice: 20, regularPrice: null, total: 20 }
    const ticket = {
        store: 'La Esquina',
        date: null,
        total,
        totalMatches: total === 20,
        items: [{ ...item, needsReview: flagged }],
    }
    render(
        <Review
            initial={toDraft(ticket, ticket, {
                reasons: [reasons],
                shifted: false,
                savingsDoubt: false,
            })}
            readStore="La Esquina"
            storeKeys={['rfc:AAA010101AAA']}
            onSaved={vi.fn()}
            onDiscard={() => {}}
        />,
    )
    return userEvent.setup()
}
const suggestion = () => screen.queryByRole('button', { name: '¿Es «PEPINO 1KG»?' })

describe('sugerencia en la pantalla', () => {
    it('un toque cambia el nombre, resuelve, se deshace y se aprende', async () => {
        const user = setup('EPINO 1KG', [{ kind: 'name' }])
        await user.click(suggestion()!)
        expect(screen.getByRole('status')).toHaveTextContent('Todo listo para guardar')
        expect(screen.getByRole('button', { name: 'Guardar ticket' })).toHaveFocus()

        await user.click(screen.getByRole('button', { name: 'Deshacer' }))
        expect(screen.getByRole('listitem', { name: 'Producto 1, por revisar' })).toHaveFocus()
        await user.click(suggestion()!)
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        expect(loadTickets()[0].items[0]).toMatchObject({ name: 'PEPINO 1KG', needsReview: false })
        expect(loadLearned().names['rfc:AAA010101AAA']).toEqual({ EPINO1KG: 'PEPINO 1KG' })
    })

    it('no da por buena la duda de cantidad', async () => {
        const user = setup('EPINO 1KG', [{ kind: 'name' }, { kind: 'unchecked' }])
        await user.click(suggestion()!)
        const card = screen.getByRole('listitem', { name: 'Producto 1, por revisar' })
        expect(card).toHaveTextContent('No se pudo comprobar cuántos fueron')
        expect(card).not.toHaveTextContent('El nombre no se lee bien')
    })

    it('se ofrece en la tarjeta de grupo sin dar por vista la suma', async () => {
        const user = setup('EPINO 1KG', [], 25)
        // La suma no cuadra: primero se corrige el total.
        await user.clear(screen.getByLabelText('Total del ticket'))
        await user.type(screen.getByLabelText('Total del ticket'), '20')
        await user.click(screen.getByRole('button', { name: 'Continuar' }))
        await user.click(suggestion()!)
        const group = screen.getByRole('listitem', { name: 'Dales un vistazo antes de guardar' })
        expect(group).toHaveTextContent('PEPINO 1KG')
        expect(group).toHaveFocus()
        await user.click(screen.getByRole('button', { name: 'Deshacer' }))
        expect(suggestion()).toBeInTheDocument()
    })

    it('al editar en la lista se recalcula o desaparece, y no marca nada', async () => {
        const user = setup('EPINO 1KG', [])
        expect(screen.getByRole('status')).toHaveTextContent('Todo listo para guardar')
        await openItem(user)
        expect(suggestion()).toBeInTheDocument()
        await user.clear(screen.getByRole('textbox', { name: 'Producto 1' }))
        await user.type(screen.getByRole('textbox', { name: 'Producto 1' }), 'CHE LALA')
        expect(suggestion()).not.toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: '¿Es «LECHE LALA»?' }))
        expect(screen.getByRole('textbox', { name: 'Producto 1' })).toHaveValue('LECHE LALA')
        expect(screen.queryByRole('button', { name: /¿Es/ })).not.toBeInTheDocument()
    })
})

describe('jerarquía de botones', () => {
    const primaries = () =>
        screen
            .getAllByRole('button')
            .filter((button) => button.classList.contains('bg-primary'))
            .map((button) => button.textContent)

    it('hay una sola acción principal: la sugerencia, y al quedar listo, guardar', async () => {
        const user = setup('EPINO 1KG', [{ kind: 'name' }])
        expect(primaries()).toEqual(['¿Es «PEPINO 1KG»?'])
        await user.click(suggestion()!)
        expect(primaries()).toEqual(['Guardar ticket'])
    })

    it('con arreglo numérico, ese es el principal y va antes que la sugerencia', () => {
        setup('EPINO 1KG', [{ kind: 'name' }, { kind: 'maybeOffer', price: 25 }])
        const fix = screen.getByRole('button', { name: 'Sí, el precio normal era $25.00' })
        expect(primaries()).toEqual([fix.textContent])
        expect(fix.compareDocumentPosition(suggestion()!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    })

    it('si la persona ya tecleó el nombre, la principal es "Está correcto"', async () => {
        const user = setup('EPINO 1KG', [{ kind: 'name' }])
        const field = screen.getByRole('textbox', { name: 'Producto 1' })
        await user.clear(field)
        await user.type(field, 'CHE LALA')
        expect(screen.getByRole('button', { name: '¿Es «LECHE LALA»?' })).toBeInTheDocument()
        expect(primaries()).toEqual(['Está correcto'])
    })

    it.each([[[{ kind: 'unchecked' }]], [[]]] as Reason[][][])(
        'sin duda del nombre la principal es "Está correcto" y la sugerencia va justo encima (%j)',
        (reasons) => {
            // Sin motivos, el producto va marcado y sin más causa que "Sin comprobar".
            setup('EPINO 1KG', reasons, 20, true)
            expect(primaries()).toEqual(['Está correcto'])
            const confirm = screen.getByRole('button', { name: 'Está correcto' })
            expect(confirm.previousElementSibling).toBe(suggestion())
        },
    )

    it('con la lista vacía, el botón de la suma lleva al producto con dudas', async () => {
        const user = setup('EPINO 1KG', [{ kind: 'name' }], 25)
        await user.click(screen.getByRole('button', { name: 'Ver el producto con dudas' }))
        expect(screen.getByRole('listitem', { name: 'Producto 1, por revisar' })).toHaveFocus()
        expect(suggestion()).toBeInTheDocument()
    })

    it('sin tarjetas, "Seguir revisando" es la principal', async () => {
        const user = setup('EPINO 1KG', [{ kind: 'name' }])
        await user.click(suggestion()!)
        await user.click(screen.getByRole('button', { name: 'Descartar y escanear otro' }))
        expect(primaries()).toEqual(['Seguir revisando'])
    })

    it('"Seguir revisando" es secundaria junto a una tarjeta, con el foco', async () => {
        const user = setup('EPINO 1KG', [{ kind: 'name' }, { kind: 'unchecked' }])
        await user.click(suggestion()!)
        await user.click(screen.getByRole('button', { name: 'Descartar y escanear otro' }))
        expect(primaries()).toEqual(['Está correcto'])
        expect(screen.getByRole('button', { name: 'Seguir revisando' })).toHaveFocus()
    })

    it('deshacer con la lista cerrada deja el foco en la lista', async () => {
        const user = setup('EPINO 1KG', [])
        await openItem(user)
        await user.click(suggestion()!)
        const list = screen.getByRole('button', { name: /^1 producto/ })
        await user.click(list)
        await user.click(screen.getByRole('button', { name: 'Deshacer' }))
        expect(list).toHaveFocus()
    })

    it('en la lista la sugerencia va después de los campos', async () => {
        const user = setup('EPINO 1KG', [])
        await openItem(user)
        const field = screen.getByRole('textbox', { name: 'Producto 1' })
        expect(field.compareDocumentPosition(suggestion()!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    })
})
