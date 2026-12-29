import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Review } from '@/app/tickets/escanear/review'
import { toDraft } from '@/src/lib/tickets/draft'
import { applyLearning, emptyLearned, learn } from '@/src/lib/tickets/learning'
import { parseBoxes, type Reading, type Reason } from '@/src/lib/tickets/parse'
import { findProblems, itemCauses } from '@/src/lib/tickets/problems'
import { loadTickets } from '@/src/lib/tickets/storage'
import { oneLine, ticketBoxes, twoLines, type Line } from './boxes'
import { openItem } from './open'

beforeEach(() => localStorage.clear())
afterEach(cleanup)

const replace = (lines: Line[], from: string, to: string): Line[] =>
    lines.map((line) => line.map(([x, text]) => [x, text === from ? to : text]))
const kinds = (reading: Reading) => reading.reasons.map((list) => list.map((r) => r.kind))

describe('motivos de la lectura', () => {
    const read = (lines: Line[]) => parseBoxes(ticketBoxes(lines))

    it('un ticket bien leído no trae motivos', () => {
        const reading = read(oneLine)
        expect(kinds(reading)).toEqual([[], []])
        expect(reading).toMatchObject({ shifted: false, savingsDoubt: false })
    })

    it('dice que la cantidad no se pudo comprobar', () => {
        expect(kinds(read(replace(twoLines, '6', '&')))[1]).toContain('unchecked')
    })

    it('si la suma no cuadra, no inventa motivos por producto', () => {
        const reading = read(replace(oneLine, '64.65', '70.65'))
        expect(reading.ticket.items.every((i) => i.needsReview)).toBe(true)
        expect(kinds(reading)).toEqual([[], []])
    })

    it('separa el ahorro que no cuadra', () => {
        const reading = read(replace(oneLine, '4.50', '9.50'))
        expect(reading.savingsDoubt).toBe(true)
        expect(kinds(reading)).toEqual([[], []])
    })

    it('junta varios motivos en el mismo producto', () => {
        const boxes = ticketBoxes(oneLine).map((b) =>
            b.text === 'LECHE ENTERA 1L' || b.text === '51.00' ? { ...b, confidence: 0.6 } : b,
        )
        const [milk] = parseBoxes(boxes).reasons
        expect(milk).toEqual([{ kind: 'name' }, { kind: 'blurry', fields: ['total'] }])
    })

    it('todo producto marcado aparece entre los problemas, aun con fotos malas', () => {
        let seed = 7
        const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
        const bad = ['', '1.00', 'XQ', '2X', 'OFERTA', '-3.00', '999.99', 'TOTAL', 'PAN']
        for (let i = 0; i < 600; i++) {
            const lines = (i % 2 ? oneLine : twoLines).map((line): Line =>
                line.map(([x, text]) => [
                    x,
                    rnd() < 0.08 ? bad[Math.floor(rnd() * bad.length)] : text,
                ]),
            )
            const reading = parseBoxes(
                ticketBoxes(lines).map((b) => ({ ...b, confidence: rnd() < 0.1 ? 0.6 : 0.98 })),
            )
            const draft = toDraft(reading.ticket, reading.ticket, reading)
            const problems = findProblems(draft, new Set())
            const seen = problems.some((p) => p === 'sum' || p === 'list' || p === 'savings')
            reading.ticket.items.forEach((item, id) => {
                if (reading.reasons[id].length) expect(item.needsReview).toBe(true)
                if (item.needsReview) expect(problems.includes(`item-${id}`) || seen).toBe(true)
            })
        }
    })
})

const item = { quantity: 1, unitPrice: 20, regularPrice: null, total: 20, needsReview: false }
function setup(
    names: string[],
    {
        reasons = [] as Reason[][],
        total = names.length * 20,
        shifted = false,
        savingsDoubt = false,
        offers = false,
    } = {},
) {
    const items = names.map((name, i) => ({
        ...item,
        name,
        regularPrice: offers ? 25 : null,
        needsReview: !!reasons[i]?.length || total !== names.length * 20 || shifted || savingsDoubt,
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
                savingsDoubt,
            })}
            readStore="La Esquina"
            storeKeys={[]}
            onSaved={onSaved}
            onDiscard={() => {}}
        />,
    )
    return { onSaved, user: userEvent.setup() }
}
const click = (user: ReturnType<typeof userEvent.setup>, name: string | RegExp) =>
    user.click(screen.getByRole('button', { name }))
const save = () => screen.getByRole('button', { name: /^Guardar/ })

describe('revisión por problemas', () => {
    it('sin problemas se guarda con un toque y no muestra campos', async () => {
        const { onSaved, user } = setup(['PAN', 'SAL'])
        expect(screen.getByText('Todo listo para guardar')).toBeInTheDocument()
        expect(screen.getByText('2 de 2 productos listos')).toBeInTheDocument()
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
        await user.click(save())
        expect(onSaved).toHaveBeenCalled()
    })

    it('solo muestra lo que falló, dice por qué y pide el dato en duda', () => {
        setup(['PAN', 'SAL'], { reasons: [[], [{ kind: 'unchecked' }]] })
        expect(screen.getByText(/No se pudo comprobar cuántos fueron/)).toBeInTheDocument()
        expect(screen.getByLabelText('Cantidad')).toBeInTheDocument()
        expect(screen.queryByLabelText('Importe')).not.toBeInTheDocument()
        expect(screen.queryByRole('listitem', { name: /Producto 1/ })).not.toBeInTheDocument()
    })

    it('la suma es un solo problema, y agregar lo que falta la cuadra', async () => {
        const { user } = setup(['PAN', 'SAL'], { total: 55 })
        expect(screen.getByText('Hay 1 cosa por resolver')).toBeInTheDocument()
        expect(screen.queryByRole('listitem', { name: /^Producto/ })).not.toBeInTheDocument()
        await click(user, 'Agregar el producto que falta ($15.00)')
        await user.type(screen.getByRole('textbox', { name: 'Producto 3' }), 'HUEVO')
        expect(screen.getByText('La suma ya cuadra')).toBeInTheDocument()
        await click(user, 'Está correcto')
        // Lo que se marcó por la suma todavía se confirma, en bloque y a la vista.
        await click(user, 'Los 2 están correctos')
        expect(screen.getByText('Todo listo para guardar')).toBeInTheDocument()
        await user.click(save())
        expect(loadTickets()[0].items.map((i) => i.name)).toEqual(['PAN', 'SAL', 'HUEVO'])
    })

    it('quita el repetido cuando sobra justo su importe', async () => {
        const { user } = setup(['PAN', 'SAL'], { total: 20 })
        await click(user, /^Quitar «PAN»/)
        expect(screen.getByText('La suma ya cuadra')).toBeInTheDocument()
        await click(user, 'Deshacer')
        expect(screen.getByText(/sobran \$20\.00/)).toBeInTheDocument()
    })

    it('avanza al siguiente y deja deshacer, con sus motivos de vuelta', async () => {
        const reasons: Reason[][] = [[{ kind: 'name' }], [{ kind: 'unchecked' }]]
        const { user, onSaved } = setup(['PAN', 'SAL'], { reasons })
        await click(user, 'Está correcto')
        expect(screen.getByRole('listitem', { name: 'Producto 2, por revisar' })).toHaveFocus()
        await click(user, 'Deshacer')
        expect(screen.getByRole('listitem', { name: 'Producto 1, por revisar' })).toHaveFocus()
        expect(screen.getByText('El nombre no se lee bien.')).toBeInTheDocument()
        await user.click(save())
        expect(onSaved).not.toHaveBeenCalled()
    })

    it('corregir un importe crea el problema de la suma', async () => {
        const { user } = setup(['PAN'])
        await openItem(user)
        await user.type(screen.getByLabelText('Importe'), '{Backspace}5')
        await click(user, 'Cerrar producto 1: PAN')
        expect(screen.getByText('Hay 2 cosas por resolver')).toBeInTheDocument()
        expect(screen.getByRole('listitem', { name: /La suma no cuadra/ })).toBeInTheDocument()
        expect(screen.getByRole('listitem', { name: /Producto 1/ })).toBeInTheDocument()
    })

    it('la acción sugerida quita solo su motivo', async () => {
        const reasons: Reason[][] = [[{ kind: 'maybeOffer', price: 25 }, { kind: 'name' }]]
        const { user } = setup(['PAN'], { reasons })
        await click(user, 'Sí, el precio normal era $25.00')
        expect(screen.getByLabelText('Precio normal')).toHaveValue('25.00')
        expect(screen.getByText('El nombre no se lee bien.')).toBeInTheDocument()
        expect(screen.queryByText(/¿Era una oferta\?/)).not.toBeInTheDocument()
    })

    it('un nombre aprendido por parecido explica qué se leyó', () => {
        const learned = learn(emptyLearned(), {
            keys: ['nombre:X'],
            readStore: null,
            store: null,
            names: [{ read: 'QUESO PANELA', final: 'Queso panela' }],
        })
        const similar: number[] = []
        const ticket = {
            store: null,
            date: null,
            total: 20,
            totalMatches: true,
            items: [{ ...item, name: 'QUESO CANELA' }],
        }
        applyLearning(ticket, ['nombre:X'], learned, (i) => similar.push(i))
        expect(similar).toEqual([0])
    })

    it('con 40 productos y dudas, lo correcto va plegado', () => {
        const names = Array.from({ length: 40 }, (_, i) => `PRODUCTO ${i}`)
        const reasons = names.map((_, i): Reason[] => (i % 4 ? [] : [{ kind: 'name' }]))
        setup(names, { reasons })
        expect(screen.getByText('Hay 10 cosas por resolver')).toBeInTheDocument()
        expect(screen.getAllByRole('listitem', { name: /^Producto/ })).toHaveLength(10)
        expect(screen.getAllByRole('textbox')).toHaveLength(1)
        expect(
            screen.getByRole('button', { name: '30 productos sin problemas' }),
        ).toBeInTheDocument()
    })

    it('un segundo toque en el mismo lugar no confirma lo que sigue', () => {
        setup(['PAN', 'SAL'], { reasons: [[{ kind: 'name' }], [{ kind: 'name' }]] })
        const tap = () =>
            fireEvent.click(screen.getByRole('button', { name: 'Está correcto' }), {
                clientX: 100,
                clientY: 300,
                detail: 1,
            })
        tap()
        tap()
        expect(screen.getByText('Hay 1 cosa por resolver')).toBeInTheDocument()
    })

    it('corregir el nombre no borra la duda del precio normal', async () => {
        const reasons: Reason[][] = [[{ kind: 'learned', read: 'PAM' }]]
        const { user, onSaved } = setup(['PAN'], { reasons, savingsDoubt: true, offers: true })
        await click(user, 'No, es «PAM»')
        expect(screen.getByText(/ahorro impreso no coincide/)).toBeInTheDocument()
        expect(screen.getByText('0 de 1 productos listos')).toBeInTheDocument()
        await user.click(save())
        expect(onSaved).not.toHaveBeenCalled()
    })

    it('"Está correcto" no cubre dudas del ticket que la tarjeta no dijo', async () => {
        const reasons: Reason[][] = [[{ kind: 'name' }], []]
        const { user } = setup(['PAN', 'SAL'], { reasons, shifted: true })
        await click(user, 'Está correcto')
        // Sigue pendiente, ahora dicho junto a su botón.
        expect(screen.getByText(/papel se ve corrido/)).toBeInTheDocument()
        await click(user, 'Los 2 están correctos')
        expect(screen.getByText('Todo listo para guardar')).toBeInTheDocument()
    })

    it('el grupo de precios normales dice también las otras dudas que cubre', () => {
        setup(['PAN'], { savingsDoubt: true, shifted: true, offers: true })
        expect(screen.getByText(/ahorro impreso.*papel se ve corrido/)).toBeInTheDocument()
    })

    it('el botón del peso dice la cuenta completa', () => {
        const [cause] = itemCauses({
            ...toDraft(
                { store: null, date: null, total: 30, totalMatches: true, items: [] },
                {
                    store: null,
                    date: null,
                    total: 30,
                    totalMatches: true,
                    items: [{ ...item, name: 'UVA', unitPrice: 30, total: 30, needsReview: true }],
                },
            ).items[0],
            reasons: [{ kind: 'weight', weight: 1.5 }],
        })
        expect(cause.fix?.label).toBe('Usar 1.5 kg × $20.00 = $30.00')
    })

    it('Guardar es el botón principal solo sin problemas', async () => {
        const { user } = setup(['PAN'], { reasons: [[{ kind: 'name' }]] })
        expect(save().className).not.toContain('bg-primary ')
        await click(user, 'Está correcto')
        expect(save().className).toContain('bg-primary ')
    })

    it('pasado el instante de la transición, el mismo lugar sí responde', () => {
        setup(['PAN', 'SAL'], { reasons: [[{ kind: 'name' }], [{ kind: 'name' }]] })
        const tap = (at: number) => {
            const button = screen.getByRole('button', { name: 'Está correcto' })
            const event = createEvent.click(button, { clientX: 100, clientY: 300 })
            Object.defineProperty(event, 'timeStamp', { value: at })
            fireEvent(button, event)
        }
        tap(1000)
        tap(1400)
        expect(screen.getByText('Todo listo para guardar')).toBeInTheDocument()
    })
})
