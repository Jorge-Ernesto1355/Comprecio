/** Fallos encontrados con los datos de las rondas (docs/casos.md). */
import { describe, expect, it } from 'vitest'
import { findDate, findStore } from '@/src/lib/tickets/header'
import { toDraft } from '@/src/lib/tickets/draft'
import { findProblems } from '@/src/lib/tickets/problems'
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
