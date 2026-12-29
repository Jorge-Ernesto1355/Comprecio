import { describe, expect, it } from 'vitest'
import { parseBoxes, parseMoney } from '@/src/lib/tickets/parse'
import { ticketBoxes, type Line } from './boxes'

const row = (name: string, amount: string): Line => [
    [100, name],
    [1100, amount],
]
const parse = (body: Line[], total: string) =>
    parseBoxes(ticketBoxes([...body, row('TOTAL', total)])).ticket
const seen = (body: Line[], total: string) =>
    parse(body, total).items.map((i) => [i.name, i.quantity, i.unitPrice, i.needsReview])

describe('números del nombre', () => {
    it.each(['PANAL HUGGIES ETAPA 4', 'CERVEZA MODELO 6 PACK', 'PAPEL PETALO 12 ROLLOS'])(
        'no toma como cantidad el de "%s"',
        (name) => {
            expect(seen([row(name, '189.00')], '189.00')).toEqual([[name, 1, 189, false]])
        },
    )

    it('propone la cantidad de antes del nombre, pero pide revisarla', () => {
        expect(seen([row('2 HUEVO', '40.00')], '40.00')).toEqual([['HUEVO', 2, 20, true]])
    })
})

describe('cantidad x precio en su propio renglón o dentro de la fila', () => {
    const bread = row('PAN BIMBO', '45.00')
    const times: Line = [[200, '2 X $15.00']]
    const coke = row('COCA COLA 600ML', '30.00')
    const read = ['COCA COLA 600ML', 2, 15, false]

    it('antes del producto', () => {
        expect(seen([bread, times, coke], '75.00')[1]).toEqual(read)
    })

    it('después del producto', () => {
        expect(seen([coke, times, bread], '75.00')[0]).toEqual(read)
    })

    it.each(['2 X 15.00', '2@15.00', '2 PZA X $15.00'])('dentro de la fila: "%s"', (text) => {
        const line: Line = [
            [100, 'COCA COLA 600ML'],
            [600, text],
            [1100, '30.00'],
        ]
        expect(seen([line], '30.00')).toEqual([read])
    })

    it('por kilo, con el nombre arriba', () => {
        const body: Line[] = [[[100, 'JITOMATE SALADET']], row('0.455 kg X $39.90/kg', '$18.15')]
        expect(seen(body, '18.15')).toEqual([['JITOMATE SALADET', 0.455, 39.9, false]])
    })

    it('por kilo, en el renglón de abajo', () => {
        const body: Line[] = [row('JITOMATE SALADET', '18.15'), [[200, '0.455 kg X $39.90']]]
        expect(seen(body, '18.15')).toEqual([['JITOMATE SALADET', 0.455, 39.9, false]])
    })

    it('marca si no da el importe', () => {
        const items = parse([times, row('COCA COLA', '45.00')], '45.00').items
        expect(items).toMatchObject([{ quantity: 1, total: 45, needsReview: true }])
    })

    it('marca un peso impreso que no se pudo comprobar', () => {
        expect(seen([row('KIWI 0.455 kg', '45.45')], '45.45')[0].at(-1)).toBe(true)
    })
})

describe('descuentos, letra de IVA y código de barras', () => {
    it.each(['-15.00', '15.00-'])('resta el descuento %s al producto de arriba', (amount) => {
        const ticket = parse(
            [row('SHAMPOO SEDAL', '45.00'), row('REBAJA SEDAL', amount), row('PAN', '45.00')],
            '75.00',
        )
        expect(ticket.totalMatches).toBe(true)
        expect(ticket.items).toHaveLength(2)
        expect(ticket.items[0]).toMatchObject({
            total: 30,
            unitPrice: 30,
            regularPrice: 45,
            needsReview: true,
        })
    })

    it('reconoce el importe con la letra de IVA pegada', () => {
        expect(['26.50A', '$45.00B', '1.50L'].map(parseMoney)).toEqual([26.5, 45, null])
        expect(parse([row('LECHE', '26.50A')], '26.50').totalMatches).toBe(true)
    })

    it('quita el código de barras del nombre', () => {
        const line: Line = [
            [100, 'LECHE LALA 1L'],
            [600, '7501020515343'],
            [1100, '26.50'],
        ]
        expect(parse([line], '26.50').items[0].name).toBe('LECHE LALA 1L')
    })
})

describe('ajustes de todo el ticket', () => {
    const body = [row('PAN BIMBO', '45.00'), row('ARROZ VERDE', '30.00')]

    it.each([
        'REDONDEO',
        'DESCUENTO EMPLEADO',
        'CUPON',
        'MONEDERO',
        'DESCUENTO GENERAL',
        'DESC TOTAL',
    ])('no le resta "%s" al último producto', (label) => {
        const ticket = parse([...body, row(label, '-5.00')], '70.00')
        expect(ticket.items.map((i) => i.total)).toEqual([45, 30])
        expect(ticket.totalMatches).toBe(false)
    })

    it('tampoco si la etiqueta viene en el renglón de arriba', () => {
        const ticket = parse([...body, [[100, 'CUPON']], [[1100, '-5.00']]], '70.00')
        expect(ticket.items.map((i) => i.total)).toEqual([45, 30])
    })
})
