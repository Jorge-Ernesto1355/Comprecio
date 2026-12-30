/** Tickets de México: cadenas, documentos que no son ticket, cargos, fechas y ciudad. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { indexPath, storesIndex } from '@/scripts/cadenas'
import { toDraft, toResult } from '@/src/lib/tickets/draft'
import { findDate, findStore } from '@/src/lib/tickets/header'
import { parseBoxes } from '@/src/lib/tickets/parse'
import { findCity, tidyCity } from '@/src/lib/tickets/place'
import { PROFILES } from '@/src/lib/tickets/stores'
import { identify } from '@/src/lib/tickets/stores/identify'
import { ticketBoxes, type Line } from './boxes'

const read = (lines: Line[]) => parseBoxes(ticketBoxes(lines))
const row = (name: string, amount: string): Line => [
    [100, name],
    [1100, amount],
]
const text = (line: string): Line => [[100, line]]

describe('perfiles de cadena', () => {
    it('la lista está al día con los archivos (npm run cadenas)', () => {
        const flat = (code: string) => code.replace(/\s|,(?=\s*\])/g, '')
        expect(flat(readFileSync(indexPath, 'utf8'))).toBe(flat(storesIndex()))
    })
    it('sin tickets reales no hay formato propio', () => {
        for (const { name, verified, layout } of PROFILES) expect(!!layout, name).toBe(verified > 0)
    })
    it.each([
        ['CASA LEY SA DE CV', 'Ley'],
        ['TIENDAS 3B', 'Tiendas 3B'],
        ['FARMACIAS GUADALAJARA', 'Farmacias Guadalajara'],
        ['TIENDAS NETO', 'Tiendas Neto'],
        ['SUPER KIOSKO', 'Kiosko'],
        ['TORTILLERIA LA ESPERANZA', 'Tortilleria La Esperanza'],
    ])('%s es %s', (line, name) => expect(findStore([line])).toBe(name))
    it.each(['CANT P.NETO IMPORTE', 'QUESO EXTRA 1KG', 'GENERAL DE LEY PERSONAS MORALES'])(
        '%s no es una tienda',
        (line) => expect(findStore([line])).toBeNull(),
    )
    it('la empresa de Walmart opera tres marcas: sola no se adivina', () => {
        const company = ['NUEVA WAL MART DE MEXICO S DE RL DE CV', 'RFC NWM9709244W4']
        expect(findStore(company)).toBeNull()
        expect(identify(company).maybe.toSorted()).toEqual([
            'Bodega Aurrera',
            "Sam's Club",
            'Walmart',
        ])
        expect(findStore(['BODEGA AURRERA EXPRESS', ...company])).toBe('Bodega Aurrera')
        expect(findStore(['WALMART SUPERCENTER', ...company])).toBe('Walmart')
    })
    it('un RFC con una letra mal leída basta si la empresa es de una sola tienda', () => {
        expect(identify(['SAPI DE CV RFC CLE8I0525EA1']).profile?.name).toBe('Ley')
        expect(identify(['RFC TSO991022PB6'])).toEqual({ profile: null, maybe: ['Soriana'] })
    })
    it('si el nombre y el RFC no coinciden, pregunta', () => {
        const { profile, maybe } = identify(['OXXO', 'RFC TSO991022PB6'])
        expect(profile).toBeNull()
        expect(maybe).toEqual(['Oxxo', 'Soriana'])
    })
    const ley = (total: string): Line[] => [
        text('CASA LEY RFC CLE810525EA1'),
        text('CANT. DESCRIPCION P. UNIT PROM. OFERTA TOTAL'),
        [
            [100, '2'],
            [200, 'LECHE LALA 1L'],
            [600, '30.00'],
            [800, '25.00'],
            [1100, '50.00'],
        ],
        row('TOTAL', total),
        row('USTED AHORRA', '10.00'),
    ]
    it('el formato de Ley reconoce la oferta aunque no se lea la palabra', () => {
        const reading = read(ley('50.00'))
        expect(reading.chain).toEqual({ name: 'Ley', verified: 2, layout: true })
        expect(reading.ticket.items[0]).toMatchObject({
            quantity: 2,
            unitPrice: 25,
            regularPrice: 30,
            needsReview: false,
        })
    })
    it('si ninguno cuadra, todo va a revisión', () => {
        const reading = read(ley('77.00'))
        expect(reading.ticket.totalMatches).toBe(false)
        expect(reading.ticket.items.every((i) => i.needsReview)).toBe(true)
    })
    it('si el formato de la cadena cambió, usa el genérico que sí cuadra', () => {
        const reading = read([
            text('CASA LEY'),
            text('DESCRIPCION CANTIDAD PRECIO IMPORTE'),
            [
                [100, 'LECHE LALA 1L'],
                [600, '2'],
                [800, '25.00'],
                [1100, '50.00'],
            ],
            row('TOTAL', '50.00'),
        ])
        expect(reading.chain?.layout).toBe(false)
        expect(reading.ticket).toMatchObject({ total: 50, totalMatches: true })
        expect(reading.ticket.items).toMatchObject([
            { quantity: 2, unitPrice: 25, needsReview: false },
        ])
    })
})

describe('documentos que parecen ticket', () => {
    const kind = (...lines: Line[]) => read(lines).kind
    const product = row('ARROZ SOS 900G', '36.00')
    const total = row('TOTAL', '36.00')
    it.each<[string, string, Line[]]>([
        [
            'comprobante de tarjeta',
            'voucher',
            [
                text('BANCO DE PRUEBA'),
                text('AFILIACION 0001'),
                text('AUTORIZACION 000001'),
                text('COPIA CLIENTE'),
                total,
            ],
        ],
        ['cotización', 'quote', [text('COTIZACION 12'), product, total]],
        ['devolución', 'refund', [text('SORIANA'), text('DEVOLUCION'), product, total]],
        [
            'recarga',
            'service',
            [text('OXXO'), row('RECARGA TELCEL', '50.00'), row('TOTAL', '50.00')],
        ],
        [
            'folleto',
            'flyer',
            [
                text('OFERTAS DE LA SEMANA'),
                text('VALIDO DEL 1 AL 7 DE MARZO'),
                product,
                row('ATUN TUNY 130G', '19.00'),
            ],
        ],
        ['etiqueta', 'label', [text('PRECIO POR KG 39.90'), product]],
        [
            'otro país',
            'foreign',
            [text('TIENDA LIMA RUC 20123456789'), product, text('IGV 18%'), total],
        ],
        ['restaurante', 'restaurant', [text('MESA 4'), text('MESERO 12'), product, total]],
        [
            'gasolina',
            'fuel',
            [
                text('BOMBA 3'),
                text('LITROS 20.000'),
                row('MAGNA', '480.00'),
                row('TOTAL', '480.00'),
            ],
        ],
        [
            'pedido en línea',
            'online',
            [text('RESUMEN DEL PEDIDO'), text('ENVIO A DOMICILIO'), product, total],
        ],
        ['factura', 'invoice', [text('FOLIO FISCAL 0000'), text('CFDI 4.0'), product, total]],
        ['nota de venta', 'note', [text('NOTA DE VENTA 12'), product, total]],
        ['reimpresión', 'reprint', [text('REIMPRESION'), product, total]],
    ])('%s', (_, expected, lines) => expect(kind(...lines)).toBe(expected))
    it('un ticket normal con pie de devoluciones y pago con tarjeta sigue siendo un ticket', () => {
        expect(
            kind(
                text('SORIANA'),
                product,
                total,
                text('AUTORIZACION 000001 AFILIACION 0001'),
                text('CAMBIOS Y DEVOLUCIONES EN 30 DIAS'),
                text('FACTURA EN LINEA'),
                text('CONSULTE NUESTRAS OFERTAS'),
            ),
        ).toBe('ticket')
    })
    it('restaurante y gasolina se guardan, pero no se comparan', () => {
        const reading = read([text('MESA 4'), text('MESERO 12'), product, total])
        const draft = toDraft(reading.ticket, reading.ticket, reading)
        expect(toResult(draft).items[0].needsReview).toBe(true)
    })
    it('el pedido en línea guarda su canal y no una ciudad', () => {
        const reading = read([text('TU PEDIDO'), text('COSTO DE ENVIO GRATIS'), product, total])
        expect(toResult(toDraft(reading.ticket, reading.ticket, reading)).online).toBe(true)
        expect(reading.city).toBeNull()
    })
})

describe('cargos que no son productos', () => {
    const product = row('ARROZ SOS 900G', '36.00')
    it.each([
        ['REDONDEO', '0.50', '36.50'],
        ['DONATIVO REDONDEO', '0.50', '36.50'],
        ['BOLSA', '2.00', '38.00'],
        ['ENVASE RETORNABLE', '15.00', '51.00'],
        ['DEPOSITO ENVASE', '15.00', '51.00'],
        ['SERVICIO A DOMICILIO', '35.00', '71.00'],
        ['RECARGA TELCEL', '50.00', '86.00'],
    ])('%s cuenta en el total y no se publica', (label, amount, total) => {
        const reading = read([text('SORIANA'), product, row(label, amount), row('TOTAL', total)])
        expect(reading.ticket.totalMatches).toBe(true)
        const [rice, charge] = toResult(toDraft(reading.ticket, reading.ticket, reading)).items
        expect(rice.needsReview).toBe(false)
        expect(charge).toMatchObject({ total: Number(amount), needsReview: true })
    })
    it('también si va después del subtotal', () => {
        const { ticket } = read([
            text('SORIANA'),
            product,
            row('SUBTOTAL', '36.00'),
            row('COSTO DE ENVIO', '49.00'),
            row('TOTAL', '85.00'),
        ])
        expect(ticket).toMatchObject({ total: 85, totalMatches: true })
        expect(ticket.items).toHaveLength(2)
    })
    it.each(['BOLSA BASURA JUMBO', 'ENVASE HERMETICO 1L'])('%s sí es un producto', (name) => {
        const reading = read([text('SORIANA'), row(name, '36.00'), row('TOTAL', '36.00')])
        const draft = toDraft(reading.ticket, reading.ticket, reading)
        expect(toResult(draft).items[0].needsReview).toBe(false)
    })
    it.each(['VALES DE DESPENSA', 'MONEDERO ELECTRONICO', '6 MESES SIN INTERESES'])(
        'la forma de pago «%s» no es un producto ni cambia el total',
        (label) => {
            const { ticket } = read([
                text('SORIANA'),
                product,
                row('TOTAL', '36.00'),
                row(label, '36.00'),
            ])
            expect(ticket).toMatchObject({ total: 36, totalMatches: true })
            expect(ticket.items).toHaveLength(1)
        },
    )
})

describe('fecha', () => {
    it.each([
        ['30DIC26 14:05', '2026-12-30'],
        ['30/12/2026 02:05 PM', '2026-12-30'],
        ['30 DE DICIEMBRE DE 2026', '2026-12-30'],
        ['30-DIC-2026', '2026-12-30'],
        ['05/03/2026', '2026-03-05'],
    ])('%s', (line, date) => expect(findDate([line])).toBe(date))
    it.each(['31FEB26', '12PZA24', 'LOTE A30DIC26B'])('%s no es una fecha', (line) =>
        expect(findDate([line])).toBeNull(),
    )
})

describe('ciudad de la tienda', () => {
    it('usa la sucursal y no el domicilio fiscal', () => {
        const lines = [
            'CALZ. EJEMPLO 1 CP 80020 CULIACAN DE ROSALES SINALOA',
            'SUC. LEY EXPRESS MOCHICAHUI #1311',
            'LOCALIDAD MOCHICAHUI CP.8189O EL FUERTE SINALOA',
        ]
        expect(findCity(lines, false)).toBe('Mochicahui, Sin.')
    })
    it('una cadena sin sucursal impresa no tiene ciudad segura', () => {
        const lines = ['AV. EJEMPLO 1', 'CP 64000 MONTERREY NUEVO LEON']
        expect(findCity(lines, true)).toBeNull()
        expect(findCity(lines, false)).toBe('Monterrey, N.L.')
    })
    it('con dos ciudades distintas no adivina', () => {
        const lines = ['CP 64000 MONTERREY NUEVO LEON', 'CP 80020 CULIACAN SINALOA']
        expect(findCity(lines, false)).toBeNull()
    })
    it.each([
        ['mazatlan sinaloa', 'Mazatlan, Sin.'],
        ['Mazatlán, Sinaloa', 'Mazatlán, Sin.'],
        ['Ciudad de México', 'CDMX'],
        ['La Paz, B.C.S.', 'La Paz, B.C.S.'],
        ['Tijuana', 'Tijuana'],
        [' ', null],
    ])('lo escrito «%s» queda como «%s»', (typed, city) => expect(tidyCity(typed)).toBe(city))
})
