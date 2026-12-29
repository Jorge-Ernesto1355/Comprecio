import { describe, expect, it } from 'vitest'
import { rotate, unrotate } from '@/src/lib/tickets/image'
import { parseBoxes } from '@/src/lib/tickets/parse'
import { oneLine, ticketBoxes } from './boxes'

describe('posición del renglón en la foto', () => {
    it('regresa un punto de la imagen girada a la original', () => {
        const size = { width: 40, height: 20 }
        const data = new Uint8Array(size.width * size.height)
        // Mancha de 3x3 centrada en (30.5, 5.5).
        for (let y = 4; y <= 6; y++) data.fill(255, y * size.width + 29, y * size.width + 32)
        for (const degrees of [0, 90, 180, 270, 7]) {
            const turned = rotate({ ...size, data }, degrees)
            let [sx, sy, mass] = [0, 0, 0]
            turned.data.forEach((ink, i) => {
                sx += ink * ((i % turned.width) + 0.5)
                sy += ink * (Math.floor(i / turned.width) + 0.5)
                mass += ink
            })
            const [x, y] = unrotate([sx / mass, sy / mass], degrees, size)
            expect(Math.hypot(x - 30.5, y - 5.5)).toBeLessThan(1)
        }
    })

    it('da una caja por producto, en orden de arriba abajo', () => {
        const { regions, ticket } = parseBoxes(ticketBoxes(oneLine))
        expect(regions).toHaveLength(ticket.items.length)
        expect(regions[0]!.y).toBeLessThan(regions[1]!.y)
    })
})
