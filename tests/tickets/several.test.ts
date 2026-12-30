/** Varios tickets en una foto y un ticket en varias fotos. */
import { describe, expect, it } from 'vitest'
import { joinReadings } from '@/src/lib/tickets/join'
import { parseBoxes, type TextBox } from '@/src/lib/tickets/parse'
import { readTicket } from '@/src/lib/tickets/read'
import { splitTickets } from '@/src/lib/tickets/split'
import { oneLine, ticketBoxes, twoLines, type Line } from './boxes'

const move = (boxes: TextBox[], dx: number, dy = 0) =>
    boxes.map((b) => ({ ...b, box: { ...b.box, x: b.box.x + dx, y: b.box.y + dy } }))
const names = (boxes: TextBox[][]) =>
    boxes.map((b) => parseBoxes(b).ticket.items.map((i) => i.name))

const other: Line[] = [
    [[100, 'FARMACIA DEL SOL']],
    [
        [100, 'CANT. DESCRIPCION'],
        [800, 'PRECIO'],
        [1100, 'IMPORTE'],
    ],
    [
        [100, '1'],
        [200, 'JABON NEUTRO 100G'],
        [800, '18.00'],
        [1100, '18.00'],
    ],
    [
        [100, '1'],
        [200, 'CEPILLO DENTAL'],
        [800, '32.00'],
        [1100, '32.00'],
    ],
    [
        [700, 'TOTAL'],
        [1100, '50.00'],
    ],
    [
        [700, 'EFECTIVO'],
        [1100, '50.00'],
    ],
]

describe('dos tickets en una foto', () => {
    it('lado a lado, cada quien con lo suyo', () => {
        const parts = splitTickets([...move(ticketBoxes(other), 1500, 20), ...ticketBoxes(oneLine)])
        expect(names(parts)).toEqual([
            ['LECHE ENTERA 1L', 'JITOMATE'],
            ['JABON NEUTRO 100G', 'CEPILLO DENTAL'],
        ])
        expect(parts.map((p) => parseBoxes(p).ticket.totalMatches)).toEqual([true, true])
    })

    it('uno abajo del otro', () => {
        const parts = splitTickets([...ticketBoxes(oneLine), ...move(ticketBoxes(other), 0, 900)])
        expect(parts).toHaveLength(2)
        expect(names(parts)[1]).toEqual(['JABON NEUTRO 100G', 'CEPILLO DENTAL'])
        expect(parts.map((p) => parseBoxes(p).several)).toEqual([false, false])
        expect(parseBoxes(parts[0]).ticket.store).toMatch(/ESQUINA/i)
        expect(parseBoxes(parts[1]).ticket.store).toMatch(/SOL/i)
    })

    it('tres a la vez', () => {
        const parts = splitTickets([
            ...ticketBoxes(oneLine),
            ...move(ticketBoxes(other), 1500),
            ...move(ticketBoxes(other), 1500, 700),
        ])
        expect(parts).toHaveLength(3)
    })

    it.each([
        ['en un renglón', oneLine],
        ['en dos renglones', twoLines],
        ['otro', other],
    ])('no parte un ticket solo por sus columnas: %s', (_, lines) => {
        expect(splitTickets(ticketBoxes(lines))).toHaveLength(1)
        expect(splitTickets(ticketBoxes(lines, { slope: 0.03 }))).toHaveLength(1)
    })

    it('no parte si un lado no es un ticket completo', () => {
        const note = ticketBoxes([[[100, 'COMPRAR PAN Y LECHE']], [[100, 'LLAMAR 12.50']]])
        expect(splitTickets([...ticketBoxes(oneLine), ...move(note, 1500)])).toHaveLength(1)
    })

    it('la lectura trae el segundo ticket detrás del primero', async () => {
        const boxes = [...ticketBoxes(oneLine), ...move(ticketBoxes(other), 1500)]
        const photo = { data: new Uint8Array(3000 * 900).fill(255), width: 3000, height: 900 }
        const reading = await readTicket(photo, async () => boxes)
        expect(reading.ticket.total).toBe(64.65)
        expect(reading.next?.ticket.total).toBe(50)
        expect(reading.next?.next).toBeUndefined()
        expect(reading.next?.ticket.items.every((i) => !i.needsReview)).toBe(true)
        // Cada recorte cae en su lado de la foto.
        expect(reading.next!.regions[0]!.x).toBeGreaterThan(1500)
    })
})

const head: Line[] = [
    [[100, 'ABARROTES LA ESQUINA']],
    [
        [100, 'CANT. DESCRIPCION'],
        [800, 'PRECIO'],
        [1100, 'IMPORTE'],
    ],
]
const product = (name: string, total: string): Line => [
    [100, '1'],
    [200, name],
    [800, total],
    [1100, total],
]
const foot = (total: string): Line[] => [
    [
        [700, 'TOTAL'],
        [1100, total],
    ],
    [[100, '05/03/2026 10:00']],
]
const read = (...lines: Line[]) => parseBoxes(ticketBoxes(lines))
const milk = product('LECHE LALA 1L', '28.00')
const rice = product('ARROZ SOS 900G', '40.00')
const tuna = product('ATUN TUNY 130G', '19.50')
const bread = product('PAN BLANCO BIMBO', '52.00')

describe('un ticket en varias fotos', () => {
    const list = (r: ReturnType<typeof read>) => r.ticket.items.map((i) => i.name)

    it('quita lo repetido y comprueba la suma de todo', () => {
        const joined = joinReadings(
            read(...head, milk, rice, tuna),
            read(rice, tuna, bread, ...foot('139.50')),
        )
        expect(list(joined)).toEqual([
            'LECHE LALA 1L',
            'ARROZ SOS 900G',
            'ATUN TUNY 130G',
            'PAN BLANCO BIMBO',
        ])
        expect(joined.ticket).toMatchObject({
            total: 139.5,
            totalMatches: true,
            date: '2026-03-05',
        })
        expect(joined.ticket.store).toMatch(/ESQUINA/i)
        expect(joined.ticket.items.some((i) => i.needsReview)).toBe(false)
        // Cada recorte sabe de qué foto salió.
        expect(joined.regions.map((r) => r?.photo ?? 0)).toEqual([0, 0, 0, 1])
    })

    it('sin nada repetido, solo las pone una tras otra', () => {
        const joined = joinReadings(read(...head, milk, rice), read(tuna, bread, ...foot('139.50')))
        expect(joined.ticket).toMatchObject({ totalMatches: true })
        expect(joined.ticket.items).toHaveLength(4)
    })

    it('dos compras iguales de verdad no se pierden: manda la suma', () => {
        const joined = joinReadings(read(...head, milk, rice), read(rice, bread, ...foot('160.00')))
        expect(list(joined)).toEqual([
            'LECHE LALA 1L',
            'ARROZ SOS 900G',
            'ARROZ SOS 900G',
            'PAN BLANCO BIMBO',
        ])
        expect(joined.ticket.totalMatches).toBe(true)
    })

    it('el renglón cortado en la orilla se toma de la otra foto', () => {
        const joined = joinReadings(
            read(...head, milk, rice, tuna, product('PNA BLNC', '5.00')),
            read(product('LOZ S', '4.00'), rice, tuna, bread, ...foot('139.50')),
        )
        expect(list(joined)).toEqual([
            'LECHE LALA 1L',
            'ARROZ SOS 900G',
            'ATUN TUNY 130G',
            'PAN BLANCO BIMBO',
        ])
        expect(joined.ticket.totalMatches).toBe(true)
    })

    it('si no cuadra, todo queda por revisar', () => {
        const joined = joinReadings(read(...head, milk), read(bread, ...foot('139.50')))
        expect(joined.ticket.totalMatches).toBe(false)
        expect(joined.ticket.items.every((i) => i.needsReview)).toBe(true)
    })

    it('da igual si primero fue la foto de abajo', () => {
        const joined = joinReadings(
            read(rice, tuna, bread, ...foot('139.50')),
            read(...head, milk, rice, tuna),
        )
        expect(list(joined)[0]).toBe('LECHE LALA 1L')
        expect(joined.ticket.totalMatches).toBe(true)
        expect(joined.regions.map((r) => r?.photo ?? 0)).toEqual([1, 1, 1, 0])
    })

    it('tres fotos', () => {
        const two = joinReadings(read(...head, milk, rice), read(rice, tuna))
        const all = joinReadings(two, read(tuna, bread, ...foot('139.50')))
        expect(all.ticket.totalMatches).toBe(true)
        expect(all.regions.map((r) => r?.photo ?? 0)).toEqual([0, 0, 1, 2])
    })
})
