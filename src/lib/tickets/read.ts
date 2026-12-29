/** Lectura completa de una foto ya decodificada. La usan igual el navegador y Node. */
import { enhance, findSkew, rotate, type Gray } from './image'
import { parseBoxes, type Reading, type TextBox } from './parse'

export type Recognize = (image: Gray) => Promise<TextBox[]>

function score(reading: Reading, confidence: number) {
    const { items, total, totalMatches } = reading.ticket
    return (
        (totalMatches ? 1000 : 0) +
        items.filter((i) => !i.needsReview).length * 20 +
        items.length * 5 +
        (total === null ? 0 : 10) +
        confidence * 10
    )
}

export async function readTicket(photo: Gray, recognize: Recognize) {
    const clean = enhance(photo)

    const attempt = async (turn: number) => {
        const turned = rotate(clean, turn)
        const skew = findSkew(turned)
        const image = Math.abs(skew) >= 1 ? rotate(turned, skew) : turned
        return read(image, turn)
    }
    const read = async (image: Gray, turn: number) => {
        const boxes = await recognize(image)
        const confidence = boxes.reduce((s, b) => s + b.confidence, 0) / (boxes.length || 1)
        const tall = boxes.filter((b) => b.box.height > b.box.width * 1.5).length
        return {
            image,
            turn,
            reading: parseBoxes(boxes),
            confidence,
            boxes: boxes.length,
            sideways: tall > boxes.length * 0.4,
        }
    }

    let best = await attempt(0)
    const keep = (next: typeof best) => {
        if (score(next.reading, next.confidence) > score(best.reading, best.confidence)) best = next
    }
    const readsWell = (a: typeof best) =>
        !a.sideways &&
        (a.reading.ticket.totalMatches ||
            (a.reading.ticket.items.length > 0 && a.confidence >= 0.85) ||
            // Texto bien leído que no es un ticket: girarlo no lo convierte en uno.
            (a.boxes >= 5 && a.confidence >= 0.9))

    if (!readsWell(best) && best.boxes > 0) {
        const turns = best.sideways ? [90, 270, 180] : [180, 90, 270]
        for (const turn of turns) {
            const next = await attempt(turn)
            keep(next)
            if (readsWell(next)) break
        }
    }

    if (!best.reading.ticket.totalMatches && best.boxes > 0) {
        // Segundo intento a otra escala: a veces recupera un dígito que no se leyó bien.
        keep(await read(scale(best.image, 0.75), best.turn))
    }
    return best.reading
}

function scale({ data, width, height }: Gray, factor: number): Gray {
    const w = Math.max(1, Math.round(width * factor))
    const h = Math.max(1, Math.round(height * factor))
    const out = new Uint8Array(w * h)
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const sx = Math.min(width - 2, Math.floor(x / factor))
            const sy = Math.min(height - 2, Math.floor(y / factor))
            const at = Math.max(0, sy * width + sx)
            out[y * w + x] =
                (data[at] + data[at + 1] + data[at + width] + data[at + width + 1]) >> 2
        }
    }
    return { data: out, width: w, height: h }
}

export const isTicket = ({ ticket }: Reading) => ticket.items.length > 0 || ticket.total !== null
