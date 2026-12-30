import { describe, expect, it } from 'vitest'
import { parseBoxes } from '@/src/lib/tickets/parse'
import { oneLine, ticketBoxes, type Line } from './boxes'

const read = (lines: Line[]) => parseBoxes(ticketBoxes(lines))
const row = (...parts: string[]): Line =>
    parts.map((text, i) => [i === 0 ? 700 : 1100, text] as [number, string])
const withTotal = (...rows: Line[]) => [...oneLine.slice(0, 5), ...rows]
const write = (change: (text: string) => string) =>
    oneLine.map((line) => line.map(([x, text]): [number, string] => [x, change(text)]))

describe('solo pesos mexicanos', () => {
    it.each([
        ['TOTAL USD', '64.65'],
        ['TOTAL DLLS', '64.65'],
        ['TOTAL', 'US$64.65'],
        ['TOTAL EUR', '64.65'],
    ])('%s %s no es un ticket en pesos', (label, amount) => {
        expect(read(withTotal(row(label, amount))).foreign).toBe(true)
    })

    it('tampoco si el encabezado declara otra moneda', () => {
        expect(read([[[100, 'MONEDA: USD']], ...oneLine]).foreign).toBe(true)
        expect(read([[[100, 'MONEDA: MXN']], ...oneLine]).foreign).toBe(false)
    })

    it.each([[0], [1]])('en la frontera manda el total en pesos (orden %i)', (order) => {
        const totals = [row('TOTAL', '64.65'), row('TOTAL DLLS', '3.69')]
        const reading = read(withTotal(...(order ? totals.toReversed() : totals)))
        expect(reading.foreign).toBe(false)
        expect(reading.ticket).toMatchObject({ total: 64.65, totalMatches: true })
    })

    it('el tipo de cambio no es el cambio que se devolvió', () => {
        const reading = read(
            withTotal(
                row('TOTAL', '64.64'),
                row('EFECTIVO', '82.15'),
                row('TIPO DE CAMBIO', '17.50'),
            ),
        )
        expect(reading.foreign).toBe(false)
        expect(reading.ticket).toMatchObject({ total: 64.64, totalMatches: false })
    })

    it.each([
        ['18.50 MXN', (t: string) => t.replace(/(\d\.\d{2})$/, '$1 MXN')],
        ['18.50MN', (t: string) => t.replace(/(\d\.\d{2})$/, '$1MN')],
        ['18.50 M.N.', (t: string) => t.replace(/(\d\.\d{2})$/, '$1 M.N.')],
        ['MX$18.50', (t: string) => t.replace(/^(\d+\.\d{2})$/, 'MX$$$1')],
        ['$ 18.50', (t: string) => t.replace(/^(\d+\.\d{2})$/, '$$ $1')],
    ])('lee el precio escrito como %s', (_, change) => {
        const reading = read(write(change))
        expect(reading.foreign).toBe(false)
        expect(reading.ticket).toMatchObject({ total: 64.65, totalMatches: true })
        expect(reading.ticket.items.map((i) => i.total)).toEqual([51, 13.65])
    })

    it('un producto que nombra otra moneda no cambia la del ticket', () => {
        const lines = oneLine.map((line) =>
            line.map(([x, t]): [number, string] => [x, t === 'JITOMATE' ? 'JUGO EURO USD' : t]),
        )
        expect(read(lines).foreign).toBe(false)
    })
})
