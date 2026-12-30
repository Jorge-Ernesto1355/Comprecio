/** Lectura completa de una foto ya decodificada. La usan igual el navegador y Node. */
import { enhance, findSkew, rotate, unrotate, type Gray } from './image'
import { REJECTED } from './kind'
import { parseBoxes, type Reading, type Reason, type Region, type TextBox } from './parse'
import { splitTickets } from './split'

export type Recognize = (image: Gray) => Promise<TextBox[]>

function score({ ticket }: Reading, confidence: number) {
    const { items, total, totalMatches } = ticket
    return (
        (totalMatches ? 1000 : 0) +
        items.filter((i) => !i.needsReview).length * 20 +
        items.length * 5 +
        (total === null ? 0 : 10) +
        confidence * 10
    )
}

const scoreAll = (readings: Reading[], confidence: number) =>
    readings.reduce((sum, reading) => sum + score(reading, confidence), 0)

/** Lo que la foto es, si no es una compra que se pueda guardar. */
export const rejection = ({ kind }: Reading) =>
    kind in REJECTED ? (kind as keyof typeof REJECTED) : null

/** Lee la foto. Si trae varios tickets, los demás vienen encadenados en `next`. */
export async function readTicket(photo: Gray, recognize: Recognize) {
    const clean = enhance(photo)

    const attempt = async (turn: number) => {
        const turned = rotate(clean, turn)
        const skew = findSkew(turned)
        const tilt = Math.abs(skew) >= 1 ? skew : 0
        const image = tilt ? rotate(turned, tilt) : turned
        const next = await read(image, turn, tilt, 1)
        next.level = image === turned ? null : turned
        return next
    }
    const read = async (image: Gray, turn: number, tilt: number, size: number) => {
        const boxes = await recognize(size === 1 ? image : scale(image, size))
        const confidence = boxes.reduce((s, b) => s + b.confidence, 0) / (boxes.length || 1)
        const tall = boxes.filter((b) => b.box.height > b.box.width * 1.5).length
        const readings = splitTickets(boxes).map(parseBoxes)
        for (const reading of readings)
            reading.regions = reading.regions.map((r) => r && toPhoto(r, clean, turn, tilt, size))
        return {
            image,
            /** La foto sin enderezar, si se enderezó. */
            level: null as Gray | null,
            turn,
            tilt,
            readings,
            confidence,
            boxes: boxes.length,
            sideways: tall > boxes.length * 0.4,
        }
    }

    let best = await attempt(0)
    const keep = (next: typeof best) => {
        if (scoreAll(next.readings, next.confidence) > scoreAll(best.readings, best.confidence))
            best = next
    }
    const readsWell = (a: typeof best) =>
        !a.sideways &&
        (a.readings.every((r) => r.ticket.totalMatches) ||
            (a.readings[0].ticket.items.length > 0 && a.confidence >= 0.85) ||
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

    let { readings } = best
    if (!isTicket(readings[0]) || rejection(readings[0])) {
        if (readings.length === 1) return readings[0]
    }
    if (!readings.every((r) => r.ticket.totalMatches)) {
        // Segundo intento a otra escala: a veces recupera un dígito que no se leyó bien.
        const retry = await read(best.image, best.turn, best.tilt, 0.75)
        // Con otro número de tickets no se sabe cuál es cuál.
        if (retry.readings.length === readings.length)
            readings = readings.map((reading, i) => {
                const again = retry.readings[i]
                return score(again, retry.confidence) > score(reading, best.confidence)
                    ? crossCheck(again, reading)
                    : reading
            })
    }
    if (best.level && readings.some((r) => r.ticket.date === null)) {
        // En papel curvo, enderezar puede estropear el renglón de la fecha.
        const level = await read(best.level, best.turn, 0, 1)
        if (level.readings.length === readings.length)
            readings = readings.map((reading, i) => {
                const date = reading.ticket.date ?? level.readings[i].ticket.date
                return { ...reading, ticket: { ...reading.ticket, date } }
            })
    }
    // Un ticket en otra moneda, o el comprobante de la tarjeta, no impide leer el de al lado.
    const usable = readings.filter((r) => !r.foreign && !rejection(r))
    return (usable.length ? usable : readings).reduceRight((next, reading) => ({
        ...reading,
        next,
    }))
}

/** Si dos lecturas del mismo producto no coinciden, la persona debe revisarlo. */
function crossCheck(chosen: Reading, other: Reading): Reading {
    const reasons = [...chosen.reasons]
    const items = chosen.ticket.items.map((item, index) => {
        const twins = other.ticket.items.filter((o) => o.name === item.name)
        if (twins.length === 0) return item
        // Con homónimos solo el orden dice cuál es cuál, y solo si ambas lecturas vieron igual número.
        const mine = chosen.ticket.items.filter((o) => o.name === item.name)
        const twin = twins.length === mine.length ? twins[mine.indexOf(item)] : null
        const differs = (['quantity', 'unitPrice', 'regularPrice', 'total'] as const).flatMap(
            (field): Reason[] => {
                if (!twin)
                    return twins.every((t) => t[field] === item[field])
                        ? []
                        : [{ kind: 'differs', field }]
                return twin[field] === item[field]
                    ? []
                    : [{ kind: 'differs', field, other: twin[field] }]
            },
        )
        if (differs.length === 0) return item
        reasons[index] = [...reasons[index], ...differs]
        return { ...item, needsReview: true }
    })
    return { ...chosen, reasons, ticket: { ...chosen.ticket, items } }
}

/** Regresa la caja de la imagen leída (girada, enderezada, reducida) a la foto de la persona. */
function toPhoto(region: Region, photo: Gray, turn: number, tilt: number, size: number): Region {
    const turned = turn % 180 === 0 ? photo : { width: photo.height, height: photo.width }
    const straight = unrotate([region.x / size, region.y / size], tilt, turned)
    const [x, y] = unrotate(straight, turn, photo)
    return {
        x,
        y,
        width: region.width / size,
        height: region.height / size,
        angle: turn - tilt,
        frameWidth: photo.width,
        frameHeight: photo.height,
    }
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
