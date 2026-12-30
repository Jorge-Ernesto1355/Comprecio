import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Review } from '@/app/tickets/escanear/review'
import { toDraft } from '@/src/lib/tickets/draft'
import { parseBoxes, type Reason } from '@/src/lib/tickets/parse'
import { itemCauses } from '@/src/lib/tickets/problems'
import { readTicket } from '@/src/lib/tickets/read'
import { ticketBoxes, type Line } from './boxes'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

function setup(
    names: string[],
    { reasons = [] as Reason[][], total = names.length * 20, shifted = false } = {},
) {
    const items = names.map((name, i) => ({
        name,
        quantity: 1,
        unitPrice: 20,
        regularPrice: null,
        total: 20,
        needsReview: !!reasons[i]?.length || total !== names.length * 20 || shifted,
    }))
    const ticket = {
        store: 'La Esquina',
        date: null,
        total,
        totalMatches: total === names.length * 20,
        items,
    }
    const onSaved = vi.fn()
    render(
        <Review
            initial={toDraft(ticket, ticket, {
                reasons: names.map((_, i) => reasons[i] ?? []),
                shifted,
                savingsDoubt: false,
            })}
            readStore={null}
            storeKeys={[]}
            onSaved={onSaved}
            onDiscard={() => {}}
        />,
    )
    return { onSaved, user: userEvent.setup() }
}
type User = ReturnType<typeof userEvent.setup>
const click = (user: User, name: string | RegExp) =>
    user.click(screen.getByRole('button', { name }))
const field = (label: string) => screen.getByLabelText(label)
const retype = async (user: User, label: string, value: string) => {
    await user.clear(field(label))
    await user.type(field(label), value)
}
const unchecked: Reason[][] = [[{ kind: 'unchecked' }]]

describe('deshacer devuelve lo de justo antes del toque', () => {
    it.each(['Está correcto', /^Quitar producto 1/])('después de teclear: %s', async (button) => {
        const { user } = setup(['PAN', 'SAL'], { reasons: unchecked })
        await retype(user, 'Cantidad', '2')
        await click(user, button)
        await click(user, 'Deshacer')
        expect(field('Cantidad')).toHaveValue('2')
        expect(screen.getByText(/No se pudo comprobar cuántos fueron/)).toBeInTheDocument()
    })

    it('con "Poner importe"', async () => {
        const { user } = setup(['PAN'], { reasons: unchecked })
        await retype(user, 'Cantidad', '2')
        await click(user, 'Poner importe $40.00')
        await click(user, 'Deshacer')
        expect(field('Cantidad')).toHaveValue('2')
        expect(screen.getByText('Producto 1: 2 × $20.00 = $20.00')).toBeInTheDocument()
    })

    it('con "Usar..."', async () => {
        const reasons: Reason[][] = [[{ kind: 'maybeOffer', price: 25 }, { kind: 'name' }]]
        const { user } = setup(['PAN'], { reasons })
        await retype(user, 'Producto 1', 'BOLILLO')
        await click(user, 'Sí, el precio normal era $25.00')
        await click(user, 'Deshacer')
        expect(field('Producto 1')).toHaveValue('BOLILLO')
    })

    it('un producto agregado a mano no queda en blanco', async () => {
        const { user } = setup(['PAN'])
        await click(user, 'Agregar producto')
        await user.type(field('Producto 2'), 'HUEVO')
        await user.type(field('Precio pagado'), '30')
        await user.type(field('Importe'), '30')
        await click(user, 'Está correcto')
        await click(user, 'Deshacer')
        expect(field('Producto 2')).toHaveValue('HUEVO')
        expect(field('Importe')).toHaveValue('30')
    })
})

describe('panel Editar', () => {
    const openPanel = (user: User) => click(user, 'Cambiar tienda, ciudad, fecha o total')

    it('el total no se muda a una tarjeta mientras se teclea', async () => {
        const { user, onSaved } = setup(['PAN'], { total: 20 })
        await openPanel(user)
        const input = field('Total del ticket') as HTMLInputElement
        await user.type(input, '3', { initialSelectionStart: 0, initialSelectionEnd: 1 })
        expect(field('Total del ticket')).toBe(input)
        expect(input).toHaveValue('30.00')
        expect(input).toHaveFocus()
        await click(user, /^Guardar/)
        expect(onSaved).not.toHaveBeenCalled()
        expect(screen.getByRole('button', { name: 'Guardar de todos modos' })).toBeInTheDocument()
        await openPanel(user)
        expect(screen.getByRole('listitem', { name: /La suma no cuadra/ })).toBeInTheDocument()
    })

    it('la fecha a medias se queda en el panel y aun así no se guarda', async () => {
        const { user, onSaved } = setup(['PAN'])
        await openPanel(user)
        const input = field('Fecha')
        input.focus()
        fireEvent.change(input, { target: { value: '0002-03-05' } })
        expect(field('Fecha')).toBe(input)
        expect(input).toHaveFocus()
        await click(user, /^Guardar/)
        expect(onSaved).not.toHaveBeenCalled()
        expect(screen.getByRole('alert')).toHaveTextContent('Revisa la fecha')
        await openPanel(user)
        expect(screen.getByRole('listitem', { name: 'La fecha no es válida' })).toBeInTheDocument()
    })
})

describe('papel corrido con la suma sin cuadrar', () => {
    it('lo dice la tarjeta de la suma y la confirmación de guardado', async () => {
        const { user } = setup(['PAN'], { total: 35, shifted: true })
        const card = screen.getByRole('listitem', { name: /La suma no cuadra/ })
        expect(card).toHaveTextContent(/pueden estar en otro producto/)
        await click(user, 'Guardar ticket')
        expect(screen.getByRole('alert')).toHaveTextContent(/pueden estar en otro producto/)
    })
})

it('la tarjeta de grupo muestra cantidad × precio', () => {
    setup(['PAN'], { shifted: true })
    expect(screen.getByRole('listitem', { name: /recorridos/ })).toHaveTextContent('1 × $20.00')
})

const header: Line = [
    [100, 'CANT. DESCRIPCION'],
    [800, 'PRECIO'],
    [1100, 'IMPORTE'],
]
const row = (name: string, total: string): Line => [
    [100, '1'],
    [200, name],
    [800, total],
    [1100, total],
]
const causesOf = (reading: ReturnType<typeof parseBoxes>) =>
    toDraft(reading.ticket, reading.ticket, reading).items.map(itemCauses)

describe('dos lecturas con nombres repetidos', () => {
    const read = async (first: string[], second: string[], total = '45.00') => {
        let pass = 0
        const lines = (amounts: string[]) => [
            header,
            ...amounts.map((a) => row('JITOMATE', a)),
            [
                [700, 'TOTAL'],
                [1100, total],
            ] as Line,
        ]
        return readTicket(
            { data: new Uint8Array(1400 * 700).fill(255), width: 1400, height: 700 },
            async () => ticketBoxes(lines(pass++ === 0 ? first : second)),
        )
    }

    it('empareja por orden: no ofrece el precio del otro jitomate', async () => {
        const reading = await read(['10.00', '85.00'], ['10.00', '35.00'])
        const [first, second] = causesOf(reading)
        expect(first).toEqual([])
        expect(second.map((c) => c.fix?.label)).not.toContain('Usar importe $10.00')
        // La diferencia real entre lecturas sigue avisando.
        expect(reading.ticket.items[1].needsReview).toBe(true)
    })

    it('si no se puede emparejar, avisa sin botón', async () => {
        const reading = await read(['35.00'], ['10.00', '35.00'])
        const [first, second] = causesOf(reading)
        expect(first.length).toBeGreaterThan(0)
        expect([...first, ...second].some((c) => c.fix)).toBe(false)
        expect(reading.ticket.items[0].needsReview).toBe(true)
    })
})

it('un renglón suelto sin dueño avisa sin botón', () => {
    const reading = parseBoxes(
        ticketBoxes([
            header,
            row('PAN', '35.00'),
            [[200, '2 X $10.00']],
            row('CAFE', '45.00'),
            [
                [700, 'TOTAL'],
                [1100, '80.00'],
            ],
        ]),
    )
    for (const causes of causesOf(reading)) {
        expect(causes[0].message).toContain('2 × $10.00')
        expect(causes[0].fix).toBeUndefined()
    }
})

it('no recorta si el renglón de precios se juntó con el de abajo', () => {
    const boxes = ticketBoxes([
        header,
        [[200, 'PANELA ENTERA']],
        [
            [100, '1'],
            [800, '6.10'],
            [1100, '6.10'],
        ],
        [
            [700, 'TOTAL'],
            [1100, '6.10'],
        ],
    ])
    // Un número del producto de abajo cae en el renglón de precios y lo hace tres veces más alto.
    const stray = boxes.find((b) => b.text === '1')!
    stray.box = { ...stray.box, height: 70 }
    expect(parseBoxes(boxes).regions).toEqual([null])
})
