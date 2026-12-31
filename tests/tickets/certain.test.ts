import { describe, expect, it } from 'vitest'
import { isCertain } from '@/src/lib/tickets/certain'
import { toDraft, toResult } from '@/src/lib/tickets/draft'
import type { Reading } from '@/src/lib/tickets/parse'
import type { SavedTicket } from '@/src/lib/tickets/storage'

const now = new Date('2026-10-12T12:00:00')
const item = {
    name: 'LECHE LALA 1L',
    quantity: 1,
    unitPrice: 40,
    regularPrice: null,
    total: 40,
    needsReview: false,
}
const base: Reading = {
    ticket: {
        store: 'Ley',
        date: '2026-10-11',
        total: 40,
        totalMatches: true,
        items: [item],
    },
    storeKeys: [],
    reasons: [[]],
    regions: [null],
    shifted: false,
    several: false,
    savingsDoubt: false,
    taxApart: null,
    foreign: false,
    kind: 'ticket',
    city: null,
    maybeStores: [],
}
const certain = (reading: Partial<Reading> = {}, saved: SavedTicket[] = []) => {
    const full = { ...base, ...reading }
    return isCertain(full, toDraft(full.ticket, full.ticket, full), saved, now)
}
const ticket = (extra: object) => ({ ticket: { ...base.ticket, ...extra } })
const saved = (extra: object): SavedTicket => ({
    ...toResult(toDraft(base.ticket, base.ticket)),
    id: 'a',
    savedAt: '2026-10-01T00:00:00Z',
    ...extra,
})

describe('guardar sin preguntar', () => {
    it('una lectura sin ninguna duda', () => {
        expect(certain()).toBe(true)
    })

    it.each<[string, Partial<Reading>]>([
        ['hay otro ticket en la foto', { next: base }],
        ['no se pudieron separar', { several: true }],
        ['es una nota', { kind: 'note' }],
        ['es una reimpresión', { kind: 'reprint' }],
        ['no hay tienda', ticket({ store: null })],
        ['la tienda está en duda', { maybeStores: ['Walmart', 'Bodega Aurrera'] }],
        ['no hay fecha', ticket({ date: null })],
        ['la fecha todavía no llega', ticket({ date: '2027-01-01' })],
        ['la fecha es de hace más de un año', ticket({ date: '2025-01-01' })],
        ['la suma no cuadra', ticket({ total: 41, totalMatches: false })],
        ['un renglón se debe revisar', ticket({ items: [{ ...item, needsReview: true }] })],
        ['un renglón tiene motivo', { reasons: [[{ kind: 'learned', read: 'LECHE' }]] }],
        ['la cuenta del renglón no da', ticket({ items: [{ ...item, quantity: 2 }] })],
        ['falta un precio', ticket({ items: [{ ...item, unitPrice: 0 }] })],
        ['los renglones se recorrieron', { shifted: true }],
        ['el ahorro no cuadra', { savingsDoubt: true }],
        ['el impuesto va aparte', { taxApart: 3 }],
    ])('no, si %s', (_, reading) => {
        expect(certain(reading)).toBe(false)
    })

    it('no, si ya estaba guardado o el precio es muy distinto', () => {
        expect(certain({}, [saved({})])).toBe(false)
        const before = { ...item, unitPrice: 400, total: 400 }
        expect(certain({}, [saved({ total: 400, items: [before] })])).toBe(false)
    })
})
