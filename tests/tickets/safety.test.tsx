import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Review } from '@/app/tickets/escanear/review'
import { parseAmount, toDraft } from '@/src/lib/tickets/draft'
import { findStore, storeKeys } from '@/src/lib/tickets/header'
import { applyLearning, emptyLearned, learn, UNNAMED } from '@/src/lib/tickets/learning'
import { loadLearned, loadTickets, saveTicket } from '@/src/lib/tickets/storage'
import type { ParsedTicket } from '@/src/lib/tickets/types'
import { openData, openItem } from './open'

const KEY = 'comprecio:tickets:v1'
const item = { quantity: 1, unitPrice: 20, regularPrice: null, total: 20, needsReview: false }
const ticket = (...names: string[]): ParsedTicket => ({
    store: 'Walmart',
    date: null,
    total: names.length * 20,
    totalMatches: true,
    items: names.map((name) => ({ ...item, name })),
})
const keys = ['nombre:WALMART']
const learned = (...pairs: [string, string][]) =>
    learn(emptyLearned(), {
        keys,
        readStore: 'Walmart',
        store: 'Walmart',
        names: pairs.map(([read, final]) => ({ read, final })),
    })
const applied = (read: string, known: ReturnType<typeof learned>) =>
    applyLearning(ticket(read), keys, known).items[0]

beforeEach(() => localStorage.clear())
afterEach(cleanup)

describe('comas', () => {
    it('distingue la coma decimal de la de miles', () => {
        expect(['0,455', '1,234', '1,234.50', '1,234,567', '12,5'].map(parseAmount)).toEqual([
            0.455, 1234, 1234.5, 1234567, 12.5,
        ])
    })
})

describe('nombres aprendidos', () => {
    it('pide revisar un nombre aplicado solo por parecido', () => {
        const known = learned(['QUESO PANELA', 'Queso panela 400g'])
        expect(applied('QUESO PANELA', known)).toMatchObject({ needsReview: false })
        expect(applied('QUESO CANELA', known)).toMatchObject({
            name: 'Queso panela 400g',
            needsReview: true,
        })
    })

    it('no aplica ninguno si dos quedan igual de cerca', () => {
        const known = learned(['JABON ZOTE ROSA', 'Zote rosa'], ['JABON ZOTE ROJA', 'Zote roja'])
        expect(applied('JABON ZOTE ROLA', known).name).toBe('JABON ZOTE ROLA')
    })

    it('no aprende ni aplica el nombre de relleno', () => {
        expect(applied(UNNAMED, learned([UNNAMED, 'Leche'])).name).toBe(UNNAMED)
    })

    it('la sucursal no se comparte entre tiendas distintas', () => {
        const keysOf = (...lines: string[]) => storeKeys(lines, findStore(lines))
        const soriana = keysOf('SORIANA', 'SUCURSAL CENTRO')
        const oxxo = keysOf('OXXO', 'SUCURSAL CENTRO')
        const unnamed = keysOf('SUCURSAL CENTRO')
        expect(soriana.filter((k) => oxxo.includes(k))).toEqual([])
        expect(unnamed).toEqual(['suc:CENTRO'])
        expect(soriana).not.toContain('suc:CENTRO')
        expect(keysOf('RFC XXX010101AB1', 'SUC. CENTRO')).not.toContain('suc:CENTRO')
    })
})

describe('almacenamiento', () => {
    const saved = { id: 'a', savedAt: 'x', ...ticket('PAN'), store: 'A' }
    const save = () =>
        saveTicket(
            { ...ticket('PAN'), store: 'B' },
            { keys: [], readStore: null, store: null, names: [] },
        )

    it.each([
        { tickets: [saved], stores: { a: 'x', b: 5 }, names: {} },
        { tickets: [saved], stores: {}, names: { k: null } },
        { tickets: { 0: saved }, stores: {}, names: {} },
    ])('respalda el original si algo se descarta: %#', (data) => {
        localStorage.setItem(KEY, JSON.stringify(data))
        save()
        expect(localStorage.getItem(`${KEY}:danado`)).toBe(JSON.stringify(data))
    })

    it('no borra tickets viejos', () => {
        const tickets = Array.from({ length: 200 }, (_, i) => ({ ...saved, id: `t${i}` }))
        localStorage.setItem(KEY, JSON.stringify({ tickets, stores: {}, names: {} }))
        save()
        expect(loadTickets()).toHaveLength(201)
        expect(loadTickets()[0].id).toBe('t0')
    })
})

describe('revisión sin accidentes', () => {
    function setup(shown: ParsedTicket, read = shown) {
        const onSaved = vi.fn()
        const onDiscard = vi.fn()
        render(
            <Review
                initial={toDraft(read, shown)}
                readStore="Walmart"
                storeKeys={keys}
                onSaved={onSaved}
                onDiscard={onDiscard}
            />,
        )
        return { onSaved, onDiscard, user: userEvent.setup() }
    }
    const doubtful = (...names: string[]) => {
        const t = ticket(...names)
        return { ...t, items: t.items.map((i) => ({ ...i, needsReview: true })) }
    }

    it('"1,250" en cantidad no se guarda sin confirmar si la cuenta no da', async () => {
        const { onSaved, user } = setup(ticket('JITOMATE'))
        await openItem(user)
        const quantity = screen.getByLabelText('Cantidad')
        await user.clear(quantity)
        await user.type(quantity, '1,250')
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        expect(onSaved).not.toHaveBeenCalled()
        expect(screen.getByText('Cantidad por precio no da el importe.')).toBeInTheDocument()
    })

    it('Enter en un campo no guarda; en el botón sí', async () => {
        const { onSaved, user } = setup(ticket('PAN'))
        await openItem(user)
        await user.type(screen.getByRole('textbox', { name: 'Producto 1' }), '{Enter}{Enter}')
        expect(onSaved).not.toHaveBeenCalled()
        screen.getByRole('button', { name: 'Guardar ticket' }).focus()
        await user.keyboard('{Enter}')
        expect(onSaved).toHaveBeenCalled()
    })

    it('descarta directo si no hubo cambios', async () => {
        const { onDiscard, user } = setup(ticket('PAN'))
        await user.click(screen.getByRole('button', { name: 'Descartar y escanear otro' }))
        expect(onDiscard).toHaveBeenCalled()
    })

    it('pide confirmar antes de perder cambios', async () => {
        const { onDiscard, user } = setup(ticket('PAN'))
        await openData(user)
        await user.type(screen.getByLabelText('Tienda'), 'x')
        const discard = screen.getByRole('button', { name: 'Descartar y escanear otro' })
        await user.click(discard)
        await user.click(screen.getByRole('button', { name: 'Seguir revisando' }))
        expect(onDiscard).not.toHaveBeenCalled()
        expect(discard).toHaveFocus()
        await user.click(discard)
        await user.click(screen.getByRole('button', { name: 'Sí, descartar' }))
        expect(onDiscard).toHaveBeenCalled()
    })

    it('no pierde el foco al confirmar o quitar un producto', async () => {
        const { user } = setup(doubtful('PAN', 'SAL'))
        const card = (n: number) => screen.getByRole('listitem', { name: new RegExp(`o ${n}`) })
        // Al resolver se avanza al siguiente problema; sin más, a Guardar.
        await user.click(screen.getByRole('button', { name: 'Está correcto' }))
        expect(card(2)).toHaveFocus()
        await user.click(screen.getByRole('button', { name: /Quitar producto 2/ }))
        // Quitar crea otro problema: la suma. El foco va ahí.
        expect(screen.getByRole('listitem', { name: /La suma no cuadra/ })).toHaveFocus()
        await openItem(user)
        await user.click(screen.getByRole('button', { name: /Quitar producto 1/ }))
        expect(screen.getByRole('button', { name: 'Agregar producto' })).toHaveFocus()
    })

    it('muestra lo leído y no aprende un nombre sin confirmar', async () => {
        const read = ticket('QUESO CANELA')
        const { user } = setup(doubtful('Queso panela'), read)
        expect(screen.getByText('En la foto se leyó: QUESO CANELA')).toBeInTheDocument()
        await user.click(screen.getByRole('button', { name: 'Guardar ticket' }))
        await user.click(screen.getByRole('button', { name: 'Guardar de todos modos' }))
        expect(loadLearned().names).toEqual({})
    })
})
