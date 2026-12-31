/** Lee la foto fuera del hilo de la pantalla. La foto no sale del dispositivo. */
import { env } from 'onnxruntime-web'
import { PaddleOcrService, V6_SMALL_MODEL } from 'ppu-paddle-ocr/web'
import type { ScanErrorCode } from './errors'
import { fromRgba, photoProblem, toRgba, workingSize, type Gray } from './image'
import { loadModel, StartError } from './model'
import type { Reading, TextBox } from './parse'
import { isTicket, readTicket, rejection } from './read'

export type Progress =
    { stage: 'open' | 'prepare' | 'read' | 'check' } | { stage: 'download'; megas: number }

export type WorkerMessage =
    | ({ type: 'progress' } & Progress)
    | { type: 'done'; reading: Reading }
    | { type: 'error'; code: ScanErrorCode }

export interface ScanRequest {
    file: File
    force: boolean
}

const send = (message: WorkerMessage) => self.postMessage(message)
// El motor se sirve desde la propia página, no desde un CDN ajeno.
env.wasm.wasmPaths = undefined

const MAX_PIXELS = 80_000_000

class ScanError extends Error {
    constructor(readonly code: ScanErrorCode) {
        super(code)
    }
}

async function start() {
    send({ type: 'progress', stage: 'prepare' })
    let received = 0
    let shown = -1
    const onBytes = (bytes: number) => {
        received += bytes
        const megas = Math.floor(received / 1_000_000)
        if (megas === shown) return
        shown = megas
        send({ type: 'progress', stage: 'download', megas })
    }
    try {
        const urls = [
            V6_SMALL_MODEL.detection,
            V6_SMALL_MODEL.recognition,
            V6_SMALL_MODEL.charactersDictionary,
        ] as string[]
        return await loadModel(urls, onBytes, async (files) => {
            // Ya bajó todo: lo que sigue es arrancar el lector, no descargar.
            send({ type: 'progress', stage: 'prepare' })
            const [detection, recognition, charactersDictionary] = files
            const service = new PaddleOcrService({
                model: { detection, recognition, charactersDictionary },
                // wasm da el mismo resultado en todos los teléfonos.
                session: { executionProviders: ['wasm'] },
            })
            await service.initialize()
            return service
        })
    } catch (error) {
        console.error(error)
        throw new ScanError(error instanceof StartError ? 'start' : 'model')
    }
}

let service: ReturnType<typeof start> | null = null

async function decode(file: File): Promise<Gray> {
    let bitmap: ImageBitmap
    try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
        const head = new TextDecoder().decode(await file.slice(4, 12).arrayBuffer())
        throw new ScanError(/ftyp(hei|hev|mif|msf)/.test(head) ? 'heic' : 'unreadable')
    }
    try {
        if (bitmap.width * bitmap.height > MAX_PIXELS) throw new ScanError('tooBig')
        const { width, height } = workingSize(bitmap.width, bitmap.height)
        const context = new OffscreenCanvas(width, height).getContext('2d')
        if (!context) throw new ScanError('unsupported')
        context.fillStyle = '#fff'
        context.fillRect(0, 0, width, height)
        // Reducir así conserva mejor la letra chica que drawImage.
        const resized = await createImageBitmap(bitmap, {
            resizeWidth: width,
            resizeHeight: height,
            resizeQuality: 'high',
        })
        context.drawImage(resized, 0, 0)
        resized.close()
        return fromRgba(context.getImageData(0, 0, width, height).data, width, height)
    } finally {
        bitmap.close()
    }
}

/** `force`: la persona ya vio el aviso de foto movida y quiere leerla igual. */
async function scan({ file, force }: ScanRequest) {
    if (typeof OffscreenCanvas === 'undefined') throw new ScanError('unsupported')
    send({ type: 'progress', stage: 'open' })
    const photo = await decode(file)
    const problem = !force && photoProblem(photo)
    if (problem) throw new ScanError(problem)
    service ??= start()
    const reader = await service.catch((error) => {
        service = null
        throw error
    })
    let pass = 0
    const recognize = async (image: Gray) => {
        send({ type: 'progress', stage: pass++ === 0 ? 'read' : 'check' })
        const canvas = new OffscreenCanvas(image.width, image.height)
        canvas
            .getContext('2d')!
            .putImageData(new ImageData(toRgba(image), image.width, image.height), 0, 0)
        const result = await reader.recognize(canvas as never, {
            flatten: true,
            noCache: true,
            strategy: 'per-box',
        })
        return (result as { results: TextBox[] }).results
    }
    const reading = await readTicket(photo, recognize)
    if (reading.ticket.total !== null && reading.foreign) throw new ScanError('currency')
    const rejected = rejection(reading)
    if (rejected) throw new ScanError(rejected)
    if (!isTicket(reading)) throw new ScanError('notTicket')
    send({ type: 'done', reading })
}

self.onmessage = ({ data }: MessageEvent<ScanRequest | { prepare: true }>) => {
    if ('prepare' in data) {
        service ??= start()
        service.catch(() => (service = null))
        return
    }
    scan(data).catch((error) => {
        if (!(error instanceof ScanError)) console.error(error)
        send({ type: 'error', code: error instanceof ScanError ? error.code : 'failed' })
    })
}
