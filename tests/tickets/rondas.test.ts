/** Fallos encontrados con los datos de las rondas (docs/casos.md). */
import { describe, expect, it } from 'vitest'
import { findDate, findStore } from '@/src/lib/tickets/header'
import { draftMatches, toDraft, toResult } from '@/src/lib/tickets/draft'
import { findProblems, findSuspect } from '@/src/lib/tickets/problems'
import { parseBoxes } from '@/src/lib/tickets/parse'
import { oneLine, ticketBoxes, type Line } from './boxes'

const read = (lines: Line[]) => parseBoxes(ticketBoxes(lines))
const row = (name: string, amount: string): Line => [
    [100, name],
    [1100, amount],
]
/** Sin encabezado de columnas, como en las cadenas. */
const chain = (...rows: Line[]): Line[] => [[[300, 'SORIANA HIPER']], ...rows]

describe('dos tickets en la misma foto', () => {
    const second: Line[] = [
        [[300, 'OXXO']],
        [[100, 'CANT DESCRIPCION IMPORTE']],
        [
            [100, '1'],
            [200, 'AGUA CIEL 1L'],
            [1100, '14.00'],
        ],
        row('TOTAL', '14.00'),
    ]
    it('lee el primero completo y avisa', () => {
        const reading = read([
            ...chain(row('ARROZ SOS 900G', '36.00'), row('ATUN TUNY 130G', '19.00')),
            row('TOTAL', '55.00'),
            ...second,
        ])
        expect(reading.ticket).toMatchObject({ store: 'Soriana', total: 55, totalMatches: true })
        expect(reading.ticket.items.map((i) => i.name)).toEqual([
            'ARROZ SOS 900G',
            'ATUN TUNY 130G',
        ])
        expect(reading.several).toBe(true)
        expect(reading.ticket.items.every((i) => i.needsReview)).toBe(true)
        const draft = toDraft(reading.ticket, reading.ticket, reading)
        expect(findProblems(draft, new Set())).toEqual(['list'])
    })
    it('un solo ticket no avisa', () => {
        expect(read(oneLine).several).toBe(false)
    })
})

describe('cargos entre los productos', () => {
    it.each(['PAGO CFE', 'PAGO TELMEX', 'PAGO DE SERVICIO', 'PAGO SERVICIO AGUA'])(
        '%s no cierra la lista',
        (charge) => {
            const { ticket } = read(
                chain(
                    row('ARROZ SOS 900G', '36.00'),
                    row(charge, '312.00'),
                    row('ATUN TUNY 130G', '19.00'),
                    row('TOTAL', '367.00'),
                ),
            )
            expect(ticket).toMatchObject({ total: 367, totalMatches: true })
            expect(ticket.items).toHaveLength(3)
        },
    )
    it('PAGO y PAGO CON TARJETA sí la cierran', () => {
        for (const label of ['SU PAGO', 'PAGO CON TARJETA', 'PAGO EFECTIVO']) {
            const { ticket } = read(chain(row('ARROZ SOS 900G', '36.00'), row(label, '36.00')))
            expect(ticket.items, label).toHaveLength(1)
        }
    })
})

describe('condición de la promoción', () => {
    it.each([
        ['PROMOCION 2X1', '2x1'],
        ['PROMO 3X2', '3x2'],
        ['2DO A MITAD', 'segundo'],
        ['PRECIO SOCIO', 'socio'],
        ['MAYOREO', 'mayoreo'],
    ])('«%s» se guarda con el precio normal y el pagado', (label, promo) => {
        const reading = read(
            chain(row('ATUN TUNY 130G', '40.00'), row(label, '-10.00'), row('TOTAL', '30.00')),
        )
        expect(reading.ticket.items).toMatchObject([
            { unitPrice: 30, regularPrice: 40, total: 30, promo, needsReview: true },
        ])
        const draft = toDraft(reading.ticket, reading.ticket, reading)
        expect(toResult(draft).items[0].promo).toBe(promo)
        // Sin precio normal ya no hay oferta de qué hablar.
        draft.items[0].regularPrice = ''
        expect(toResult(draft).items[0]).not.toHaveProperty('promo')
    })
})

describe('impuesto aparte', () => {
    const reading = read(
        chain(
            row('ATUN TUNY 130G', '20.00'),
            row('JABON DOVE 135G', '30.00'),
            row('SUBTOTAL', '50.00'),
            row('IVA 16%', '8.00'),
            row('TOTAL', '58.00'),
        ),
    )
    const draft = () => toDraft(reading.ticket, reading.ticket, reading)
    it('lo reconoce sin tocar ningún precio', () => {
        expect(reading.taxApart).toBe(8)
        expect(reading.ticket).toMatchObject({ total: 58, totalMatches: false })
        expect(reading.ticket.items.map((i) => i.total)).toEqual([20, 30])
        expect(findProblems(draft(), new Set())).toEqual(['list'])
    })
    it('aunque la persona confirme, esos precios no se publican', () => {
        const confirmed = draft()
        confirmed.items.forEach((item) => (item.needsReview = false))
        expect(toResult(confirmed).items.every((i) => i.needsReview)).toBe(true)
    })
    it('un IVA que ya viene incluido no cambia nada', () => {
        const included = read(
            chain(row('ATUN TUNY 130G', '58.00'), row('IVA 16%', '8.00'), row('TOTAL', '58.00')),
        )
        expect(included.taxApart).toBeNull()
        expect(included.ticket.totalMatches).toBe(true)
    })
})

describe('qué producto descuadra la suma', () => {
    const make = (amounts: string[], total: string, quantity = '1') => {
        const { ticket } = read(
            chain(...amounts.map((a, i) => row(`PRODUCTO ${'ABC'[i]}X`, a)), row('TOTAL', total)),
        )
        const draft = toDraft(ticket, ticket)
        draft.items[0].quantity = quantity
        return draft
    }
    it('diez veces mayor', () => {
        const draft = make(['185.00', '20.00', '31.00'], '69.50')
        const suspect = findSuspect(draft)!
        expect(suspect.item.id).toBe(0)
        expect(suspect.apply).toEqual({ total: '18.50', unitPrice: '18.50' })
        Object.assign(draft.items[0], suspect.apply)
        expect(draftMatches(draft)).toBe(true)
    })
    it('una cifra cambiada', () => {
        expect(findSuspect(make(['78.00', '20.00'], '38.00'))!.apply.total).toBe('18.00')
    })
    it('cantidad por precio dice cuál es', () => {
        const draft = make(['78.00', '68.00'], '86.00', '2')
        draft.items[0].unitPrice = '9.00'
        expect(findSuspect(draft)!.apply).toEqual({ total: '18.00' })
    })
    it('con dos posibles o ninguno no adivina', () => {
        expect(findSuspect(make(['78.00', '78.00'], '96.00'))).toBeNull()
        expect(findSuspect(make(['20.00', '30.00'], '97.13'))).toBeNull()
        expect(findSuspect(make(['20.00', '30.00'], '50.00'))).toBeNull()
    })
})

describe('el encabezado no es un producto', () => {
    it.each(['NUEVA WAL MART DE MEXICO S DE RL DE CV', 'TSO991022PB6', 'SUC. JUAREZ', 'OXXO'])(
        'si no se lee el primer nombre, «%s» no lo sustituye',
        (heading) => {
            const { ticket } = read([
                [[300, heading]],
                [[1100, '18.00']],
                row('ATUN TUNY 130G', '20.00'),
                row('TOTAL', '38.00'),
            ])
            expect(ticket.items.map((i) => i.name)).not.toContain(heading)
        },
    )
})

describe('datos personales', () => {
    it.each([
        'CLIENTE MARIA FICTICIA',
        'SOCIO 4455667788',
        'MEMBRESIA 4455667788',
        'TEL 6671234567 RECIBO',
        'LE ATENDIO JUAN DE PRUEBA',
        'RFC PEPJ800101AB1',
    ])('«%s» nunca es un producto, aunque traiga un importe', (line) => {
        const { ticket } = read(
            chain(row('ARROZ SOS 900G', '36.00'), row(line, '12.00'), row('TOTAL', '36.00')),
        )
        expect(ticket.items.map((i) => i.name)).toEqual(['ARROZ SOS 900G'])
        expect(ticket.totalMatches).toBe(true)
    })
})

describe('tiendas mexicanas', () => {
    it.each(['BODEGA AURRERA', "SAM'S CLUB", 'WALMART'])(
        '%s conserva su nombre junto a la razón social que comparten',
        (name) =>
            expect(findStore(['NUEVA WAL MART DE MEXICO S DE RL DE CV', name])?.toUpperCase()).toBe(
                name,
            ),
    )
    it.each([
        [['FARMACIAS GUADALAJARA', 'FARMACIA GUADALAJARA SA DE CV'], 'Farmacias Guadalajara'],
        [['SUPER FARMACIA GUADALAJARA', 'SUC. JUAREZ'], 'Farmacias Guadalajara'],
        [['FARMACIAS DEL AHORRO'], 'Farmacias del Ahorro'],
        [['FARMACIAS SIMILARES'], 'Farmacias Similares'],
        [['FARMACIAS BENAVIDES'], 'Farmacias Benavides'],
        [['MERCADO LAS FLORES', 'LOCAL 22'], 'Mercado Las Flores'],
        [['SUPER MARTINEZ'], 'Super Martinez'],
        [['ABARROTES LUPITA SA DE CV'], 'Abarrotes Lupita'],
        [['ROTERA LA PAZ'], 'Abarrotera La Paz'],
    ])('%j es %s', (lines, store) => expect(findStore(lines)).toBe(store))
})

describe('fechas como se imprimen en México', () => {
    it.each([
        ['05/03/26 13:42', '2026-03-05'],
        ['05-03-26', '2026-03-05'],
        ['05/MAR/2026 10:00', '2026-03-05'],
        ['05-MAR-26', '2026-03-05'],
        ['5 DE MARZO DE 2026', '2026-03-05'],
        ['05 MAR 2026', '2026-03-05'],
        ['03/04/2026', '2026-04-03'],
    ])('%s es %s', (line, date) => expect(findDate([line])).toBe(date))

    it.each(['31/02/26', '45/13/26', '12:05:26', '10/05/26/7', '1.05/03/26', '05/MAL/2026'])(
        '%s no es una fecha',
        (line) => expect(findDate([line])).toBeNull(),
    )
    it('la de cuatro cifras manda sobre la corta', () => {
        expect(findDate(['VIGENCIA 01/01/27', '05/03/2026'])).toBe('2026-03-05')
    })
})
