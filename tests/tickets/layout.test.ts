import { describe, expect, it } from 'vitest'
import { parseBoxes } from '@/src/lib/tickets/parse'
import { ticketBoxes, type Line } from './boxes'

const NAMES = ['LECHE ALPURA', 'PAN BIMBO', 'ARROZ VERDE', 'ATUN DOLORES', 'FRIJOL NEGRO']
const HEAD = ['SORIANA HIPER', 'TIENDA CENTRO', 'AV JUAREZ CENTRO', 'RFC XXX010101AB1']

/** Tickets al azar, con semilla fija: renglones parejos, de una y dos líneas. */
function tickets(count: number) {
    let seed = 1
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    return Array.from({ length: count }, () => {
        const head = HEAD.slice(0, Math.floor(rnd() * 5)).map((text): Line => [
            [100 + Math.floor(rnd() * 200), text],
        ])
        const want = NAMES.slice(0, 2 + Math.floor(rnd() * 4)).map(
            (name) => [name, 10 + Math.floor(rnd() * 90)] as const,
        )
        const body = want.flatMap(([name, price]): Line[] =>
            rnd() < 0.4
                ? [
                      [[100, name]],
                      [
                          [100, '7501055900000'],
                          [1100, price.toFixed(2)],
                      ],
                  ]
                : [
                      [
                          [100, name],
                          [1100, price.toFixed(2)],
                      ],
                  ],
        )
        const sum = want.reduce((total, [, price]) => total + price, 0).toFixed(2)
        const foot: Line[] = ['TOTAL', 'TARJETA'].map((label) => [
            [700, label],
            [1100, sum],
        ])
        const lines = [...head, ...body, ...foot, [[100, 'GRACIAS POR SU COMPRA']] as Line]
        return { lines, want, slope: (rnd() - 0.5) * 0.2, bend: (rnd() - 0.5) * 40 }
    })
}

/** Cuántos tickets dan por bueno un precio en el producto equivocado. */
function silent(
    shape: (ticket: ReturnType<typeof tickets>[number]) => ReturnType<typeof ticketBoxes>,
) {
    return tickets(500).filter((ticket) =>
        parseBoxes(shape(ticket)).ticket.items.some(
            (item) =>
                !item.needsReview &&
                !ticket.want.some(([name, price]) => name === item.name && price === item.total),
        ),
    ).length
}

describe('ningún precio en el producto equivocado sin avisar', () => {
    it('con el ticket derecho', () => {
        expect(silent(({ lines }) => ticketBoxes(lines))).toBe(0)
    })

    it('con inclinaciones de hasta 0.1', () => {
        expect(silent(({ lines, slope }) => ticketBoxes(lines, { slope }))).toBe(0)
    })

    it('con el papel curvo', () => {
        expect(
            silent(({ lines, bend }) =>
                ticketBoxes(lines).map((b) => ({
                    ...b,
                    box: { ...b.box, y: b.box.y + bend * ((b.box.x - 700) / 600) ** 2 },
                })),
            ),
        ).toBe(0)
    })
})
