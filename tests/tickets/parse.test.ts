import { describe, expect, it } from 'vitest'
import { findDate, findStore } from '@/src/lib/tickets/header'
import { parseBoxes, parseMoney } from '@/src/lib/tickets/parse'
import { oneLine, ticketBoxes, twoLines, type Line } from './boxes'

const parse = (lines: Line[], options?: Parameters<typeof ticketBoxes>[1]) =>
    parseBoxes(ticketBoxes(lines, options)).ticket

const replace = (lines: Line[], from: string, to: string): Line[] =>
    lines.map((line) => line.map(([x, text]) => [x, text === from ? to : text]))

describe('intérprete de tickets', () => {
    it('lee un renglón por producto, con oferta, tienda, fecha y total', () => {
        const ticket = parse(oneLine)
        expect(ticket).toMatchObject({
            store: 'Abarrotes La Esquina',
            date: '2026-03-05',
            total: 64.65,
            totalMatches: true,
        })
        expect(ticket.items).toEqual([
            {
                name: 'LECHE ENTERA 1L',
                quantity: 2,
                unitPrice: 25.5,
                regularPrice: null,
                total: 51,
                needsReview: false,
            },
            {
                name: 'JITOMATE',
                quantity: 0.455,
                unitPrice: 30,
                regularPrice: 39.9,
                total: 13.65,
                needsReview: false,
            },
        ])
    })

    it('lee dos renglones por producto y usa el precio neto', () => {
        const { items, totalMatches } = parse(twoLines)
        expect(totalMatches).toBe(true)
        expect(items.map((i) => [i.name, i.quantity, i.unitPrice, i.total])).toEqual([
            ['VASO DESECHABLE 25PZ', 12, 48.26, 579.07],
            ['AZUCAR ESTANDAR 1/900gr', 6, 19.55, 117.3],
        ])
        expect(items.every((i) => !i.needsReview)).toBe(true)
    })

    it('aguanta una foto inclinada', () => {
        expect(parse(oneLine, { slope: 0.07 })).toEqual(parse(oneLine))
    })

    it('marca todo si la suma no cuadra y nunca cambia el total impreso', () => {
        const ticket = parse(replace(oneLine, '51.00', '57.00'))
        expect(ticket.totalMatches).toBe(false)
        expect(ticket.total).toBe(64.65)
        expect(ticket.items.every((i) => i.needsReview)).toBe(true)
    })

    it('marca la cantidad que no se pudo leer en vez de darla por buena', () => {
        const lines = replace(twoLines, '6', '&')
        const sugar = parse(lines).items[1]
        expect(sugar).toMatchObject({ unitPrice: 19.55, total: 117.3, needsReview: true })
    })

    it('no invierte cantidad y precio cuando se pierde el precio', () => {
        const ticket = parse([
            [[100, 'CANTIDAD PRECIO IMPORTE']],
            [[100, 'BOLSA CHICA']],
            [
                [100, '0.07'],
                [700, '56'],
                [1100, '3.91'],
            ],
            [
                [700, 'TOTAL'],
                [1100, '3.91'],
            ],
        ])
        expect(ticket.items[0]?.needsReview ?? true).toBe(true)
    })

    it('marca las lecturas con poca seguridad', () => {
        const ticket = parse(oneLine, { confidence: 0.6 })
        expect(ticket.items.every((i) => i.needsReview)).toBe(true)
    })

    it('marca una oferta sin precio normal legible', () => {
        const ticket = parse(replace(oneLine, '39.90 OFERTA 30.00', '0FERTA 30.00'))
        expect(ticket.items[1]).toMatchObject({ regularPrice: null, needsReview: true })
    })

    it('marca la oferta si el ahorro impreso no cuadra o no se lee', () => {
        for (const printed of ['9.50', '4.S~']) {
            const [milk, tomato] = parse(replace(oneLine, '4.50', printed)).items
            expect(milk.needsReview).toBe(false)
            expect(tomato.needsReview).toBe(true)
        }
    })

    it.each(['USTEDAHRRA', 'USTED AORRA', 'USTED AHORA', 'SU AHORRO'])(
        'lee el ahorro aunque la etiqueta salga como "%s"',
        (label) => {
            const { items } = parse(replace(oneLine, 'USTED AHORRA', label))
            expect(items[1].needsReview).toBe(false)
        },
    )

    it.each(['ARROZ', 'ZANAHORIA'])('no toma "%s" como el ahorro', (word) => {
        const { items } = parse(replace(oneLine, 'USTED AHORRA', word))
        expect(items[1].needsReview).toBe(true)
    })

    it('corrige un centavo del total solo si otro importe impreso cuadra', () => {
        const lines: Line[] = [
            ...replace(oneLine.slice(0, 6), '64.65', '64.64'),
            [
                [700, 'TARJETA'],
                [1100, '64.65'],
            ],
        ]
        expect(parse(lines)).toMatchObject({ total: 64.65, totalMatches: true })
    })

    it('reconoce el total aunque la etiqueta no se lea', () => {
        const ticket = parse(replace(oneLine, 'TOTAL', '~~'))
        expect(ticket.items).toHaveLength(2)
    })

    it('no inventa nada de una foto que no es ticket', () => {
        expect(parse([[[100, 'Lista de tareas']], [[100, 'comprar leche']]])).toMatchObject({
            store: null,
            date: null,
            items: [],
            total: null,
            totalMatches: false,
        })
        expect(parseBoxes([]).ticket.items).toEqual([])
    })
})

describe('encabezado e importes', () => {
    it('no inventa fechas cortadas o imposibles', () => {
        expect(findDate(['1/10/2026 10:23'])).toBeNull()
        expect(findDate(['1.03/2026'])).toBeNull()
        expect(findDate(['31/02/2026'])).toBeNull()
        expect(findDate(['Fecha: 30/10/2026 - 11:21'])).toBe('2026-10-30')
    })

    it('no confunde el régimen fiscal con una tienda y completa el margen cortado', () => {
        expect(findStore(['General de Ley Personas Morales'])).toBeNull()
        expect(findStore(['ROTERA LA PALMA'])).toBe('Abarrotera La Palma')
    })

    it('entiende los formatos de importe', () => {
        expect(['$1,234.50', 'S4.77', '1O.99', '-5.00'].map(parseMoney)).toEqual([
            1234.5, 4.77, 10.99, -5,
        ])
        expect(['48.255', '1/40gr', '12'].map(parseMoney)).toEqual([null, null, null])
    })
})

describe('productos que se llaman como una etiqueta', () => {
    it('no corta la lista en un producto con la palabra TOTAL', () => {
        const ticket = parse([
            [[100, 'CANTIDAD PRECIO IMPORTE']],
            [
                [100, '1 PAN DE CAJA'],
                [1100, '40.00'],
            ],
            [
                [100, '1 PASTA COLGATE TOTAL'],
                [1100, '35.00'],
            ],
            [
                [100, '1 CREMA'],
                [1100, '20.00'],
            ],
            [
                [700, 'TOTAL'],
                [1100, '95.00'],
            ],
        ])
        expect(ticket.items.map((i) => i.name)).toEqual([
            'PAN DE CAJA',
            'PASTA COLGATE TOTAL',
            'CREMA',
        ])
        expect(ticket.totalMatches).toBe(true)
    })
})

describe('tienda desconocida con la cantidad después del nombre', () => {
    it('no deja la cantidad pegada al nombre', () => {
        const [item] = parse([
            [[100, 'DESCRIPCION CANT PRECIO IMPORTE']],
            [
                [100, 'JABON 400G'],
                [600, '3'],
                [800, '17.00'],
                [1100, '51.00'],
            ],
        ]).items
        expect(item).toMatchObject({ name: 'JABON 400G', quantity: 3 })
    })
})

describe('etiqueta de cierre contra nombre de producto', () => {
    const list = (name: string) =>
        parse([
            [[100, 'CANTIDAD PRECIO IMPORTE']],
            [
                [100, `1 ${name}`],
                [1100, '35.00'],
            ],
            [
                [100, '1 CREMA'],
                [1100, '20.00'],
            ],
            [
                [700, 'TOTAL'],
                [1100, '55.00'],
            ],
        ])

    it.each([
        'COLGATE TOTAL 75ML',
        'COLGATE TOTAL',
        'TOTAL 90 JABON 150G',
        'GEL EFECTIVO',
        'PANAL RECAMBIO',
        'GALLETA PUNTOS',
        'CUBRE PUNTOS 3PZ',
        'SERVILLETA AHORRO',
    ])('"%s" es un producto', (name) => {
        const ticket = list(name)
        expect(ticket.items.map((i) => i.total)).toEqual([35, 20])
        expect(ticket.totalMatches).toBe(true)
    })

    it.each([
        'TOTAL',
        'GRAN TOTAL',
        'IMPORTE TOTAL',
        'TOTAL A PAGAR',
        'SUB TOTAL',
        'SU PAGO CON TARJETA',
        'SU CAMBIO',
        'PUNTOS ACUMULADOS',
        'USTED AHORRA',
        'IVA 16%',
    ])('"%s" no es un producto', (label) => {
        const { items } = parse([
            [[100, 'CANTIDAD PRECIO IMPORTE']],
            [
                [100, '1 CREMA'],
                [1100, '20.00'],
            ],
            [
                [100, label],
                [1100, '20.00'],
            ],
        ])
        expect(items.map((i) => i.name)).toEqual(['CREMA'])
    })
})

describe('nombres ilegibles', () => {
    it.each(['0142W *VWV*', '8177W', 'XK7 QRT', 'AB12CD'])('marca "%s" para revisar', (name) => {
        const [milk] = parse(replace(oneLine, 'LECHE ENTERA 1L', name)).items
        expect(milk).toMatchObject({ total: 51, needsReview: true })
    })
})
