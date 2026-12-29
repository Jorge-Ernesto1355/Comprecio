import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyLearning, emptyLearned, learn } from '@/src/lib/tickets/learning'
import { loadLearned, loadTickets, saveTicket, StorageError } from '@/src/lib/tickets/storage'
import type { ParsedTicket } from '@/src/lib/tickets/types'

const keys = ['rfc:XXX010101AB1', 'nombre:LAESQUINA']
const item = (name: string) => ({
    name,
    quantity: 1,
    unitPrice: 10,
    regularPrice: null,
    total: 10,
    needsReview: false,
})
const ticket = (...names: string[]): ParsedTicket => ({
    store: 'La Esquina',
    date: null,
    items: names.map(item),
    total: 10 * names.length,
    totalMatches: true,
})
const correction = {
    keys,
    readStore: 'La Esquina',
    store: 'Tienda Don Pepe',
    names: [{ read: 'ECHE ENTERA 1/1L', final: 'LECHE ENTERA 1/1L' }],
}

describe('aprendizaje', () => {
    const learned = learn(emptyLearned(), correction)

    it('aplica el nombre de tienda y de producto en el siguiente ticket', () => {
        const next = applyLearning(ticket('ECHE ENTERA 1/1L', 'PAN'), keys, learned)
        expect(next.store).toBe('Tienda Don Pepe')
        expect(next.items.map((i) => i.name)).toEqual(['LECHE ENTERA 1/1L', 'PAN'])
    })

    it('tolera una letra mal leída pero no otro tamaño de producto', () => {
        const next = applyLearning(
            ticket('ECHE ENTERA 1/1l.', 'ECHE ENTERA 1/2L'),
            ['rfc:XXX010101A81'],
            learned,
        )
        expect(next.items.map((i) => i.name)).toEqual(['LECHE ENTERA 1/1L', 'ECHE ENTERA 1/2L'])
    })

    it('nunca cambia precios ni cantidades', () => {
        const read = ticket('ECHE ENTERA 1/1L')
        const [after] = applyLearning(read, keys, learned).items
        expect({ ...after, name: '' }).toEqual({ ...read.items[0], name: '' })
        expect(JSON.stringify(learned)).not.toMatch(/quantity|unitPrice|total/)
    })

    it('no aplica nada a otra tienda', () => {
        const other = applyLearning(ticket('ECHE ENTERA 1/1L'), ['nombre:OTRA'], learned)
        expect(other.items[0].name).toBe('ECHE ENTERA 1/1L')
    })

    it('olvida la corrección si la persona regresa al nombre leído', () => {
        const back = learn(learned, {
            ...correction,
            names: [{ read: 'ECHE ENTERA 1/1L', final: 'ECHE ENTERA 1/1L' }],
        })
        expect(back.names).toEqual({})
    })
})

describe('almacenamiento', () => {
    beforeEach(() => localStorage.clear())
    const data = { ...ticket('PAN'), totalMatches: true }

    it('guarda solo los campos del ticket', () => {
        saveTicket({ ...data, rawText: 'CLIENTE X' } as never, correction)
        expect(loadTickets()).toHaveLength(1)
        expect(localStorage.getItem('comprecio:tickets:v1')).not.toContain('CLIENTE X')
        expect(loadLearned().stores['rfc:XXX010101AB1']).toBe('Tienda Don Pepe')
    })

    it.each(['{roto', '[1,2]', '{"tickets":5,"stores":null}', 'null'])(
        'sigue funcionando con datos dañados: %s',
        (raw) => {
            localStorage.setItem('comprecio:tickets:v1', raw)
            expect(loadTickets()).toEqual([])
            saveTicket(data, correction)
            expect(loadTickets()).toHaveLength(1)
        },
    )

    it('conserva los tickets buenos y una copia de lo dañado', () => {
        saveTicket(data, correction)
        const stored = JSON.parse(localStorage.getItem('comprecio:tickets:v1')!)
        stored.tickets.push({ id: 'malo' })
        localStorage.setItem('comprecio:tickets:v1', JSON.stringify(stored))
        saveTicket(data, correction)
        expect(loadTickets()).toHaveLength(2)
        expect(localStorage.getItem('comprecio:tickets:v1:danado')).toContain('malo')
    })

    it('avisa en español si no hay espacio', () => {
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('full', 'QuotaExceededError')
        })
        expect(() => saveTicket(data, correction)).toThrow(StorageError)
        expect(() => saveTicket(data, correction)).toThrow(/No hay espacio/)
    })
})

describe('sucursales', () => {
    it('el nombre de una sucursal no se extiende a las demás', () => {
        const learned = learn(emptyLearned(), {
            ...correction,
            keys: ['suc:CENTRO', 'rfc:XXX010101AB1'],
        })
        expect(learned.stores).toEqual({ 'suc:CENTRO': 'Tienda Don Pepe' })
    })
})
