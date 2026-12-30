import { PaddleOcrService, V6_SMALL_MODEL } from 'ppu-paddle-ocr'
import sharp from 'sharp'
import { fromRgba, workingSize, type Gray } from '../src/lib/tickets/image'
import { readTicket } from '../src/lib/tickets/read'
import type { Reading, TextBox } from '../src/lib/tickets/parse'
import type { ParsedTicket } from '../src/lib/tickets/types'

let service: Promise<PaddleOcrService> | null = null

async function start() {
    // canvas-native es el motor del navegador: el examen mide lo mismo que verá la persona.
    const reader = new PaddleOcrService({
        model: V6_SMALL_MODEL,
        processing: { engine: 'canvas-native' },
    })
    await reader.initialize()
    return reader
}

async function recognize({ data, width, height }: Gray): Promise<TextBox[]> {
    const reader = await (service ??= start())
    const png = await sharp(data, { raw: { width, height, channels: 1 } })
        .png()
        .toBuffer()
    const result = await reader.recognize(new Uint8Array(png).buffer, {
        flatten: true,
        noCache: true,
        strategy: 'per-box',
    })
    return (result as { results: TextBox[] }).results
}

export async function readTicketFile(
    filePath: string,
    /** Recibe las cajas de cada intento. */
    onBoxes?: (boxes: TextBox[]) => void,
): Promise<Reading> {
    const upright = await sharp(filePath).rotate().toBuffer({ resolveWithObject: true })
    const size = workingSize(upright.info.width, upright.info.height)
    const rgba = await sharp(upright.data)
        .resize(size.width, size.height)
        .ensureAlpha()
        .raw()
        .toBuffer()
    return readTicket(fromRgba(rgba, size.width, size.height), async (image) => {
        const boxes = await recognize(image)
        onBoxes?.(boxes)
        return boxes
    })
}

export const scanTicketFile = async (filePath: string): Promise<ParsedTicket> =>
    (await readTicketFile(filePath)).ticket
