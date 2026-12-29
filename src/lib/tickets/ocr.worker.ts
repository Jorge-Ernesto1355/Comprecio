/** Lee la foto fuera del hilo de la pantalla. La foto no sale del dispositivo. */
import { env } from 'onnxruntime-web'
import { PaddleOcrService, V6_SMALL_MODEL } from 'ppu-paddle-ocr/web'
import type { ScanErrorCode } from './errors'
import { fromRgba, toRgba, workingSize, type Gray } from './image'
import type { Reading, TextBox } from './parse'
import { isTicket, readTicket } from './read'

export type WorkerMessage =
    | { type: 'progress'; label: string; percent: number | null }
    | { type: 'done'; reading: Reading }
    | { type: 'error'; code: ScanErrorCode }

const send = (message: WorkerMessage) => self.postMessage(message)
// El motor se sirve desde la propia página, no desde un CDN ajeno.
env.wasm.wasmPaths = undefined

const CACHE = 'comprecio-lector-v1'
const MAX_PIXELS = 80_000_000

class ScanError extends Error {
    constructor(readonly code: ScanErrorCode) {
        super(code)
    }
}

/** Descarga un archivo del lector y lo conserva en el navegador para las siguientes veces. */
async function download(url: string, onBytes: (bytes: number) => void) {
    // Sin caché (modo privado, sin espacio) se sigue funcionando: solo se vuelve a descargar.
    const cache = await caches.open(CACHE).catch(() => null)
    const hit = await cache?.match(url).catch(() => undefined)
    if (hit) return hit.arrayBuffer()
    const response = await fetch(url)
    if (!response.ok || !response.body) throw new ScanError('model')
    const chunks: Uint8Array<ArrayBuffer>[] = []
    const reader = response.body.getReader()
    for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        onBytes(value.length)
    }
    const blob = new Blob(chunks)
    await cache?.put(url, new Response(blob)).catch(() => undefined)
    return blob.arrayBuffer()
}

async function start() {
    send({ type: 'progress', label: 'Preparando el lector', percent: null })
    let received = 0
    let shown = -1
    const onBytes = (bytes: number) => {
        received += bytes
        const megas = Math.floor(received / 1_000_000)
        if (megas === shown) return
        shown = megas
        send({
            type: 'progress',
            label: `Descargando el lector (solo la primera vez): ${megas} MB de 31`,
            percent: Math.min(99, Math.round((megas / 31) * 100)),
        })
    }
    try {
        const [detection, recognition, charactersDictionary] = await Promise.all(
            [
                V6_SMALL_MODEL.detection,
                V6_SMALL_MODEL.recognition,
                V6_SMALL_MODEL.charactersDictionary,
            ].map((url) => download(url as string, onBytes)),
        )
        const service = new PaddleOcrService({
            model: { detection, recognition, charactersDictionary },
            // wasm da el mismo resultado en todos los teléfonos.
            session: { executionProviders: ['wasm'] },
        })
        await service.initialize()
        return service
    } catch (error) {
        console.error(error)
        // Un archivo a medias no debe quedar guardado.
        await caches.delete(CACHE).catch(() => undefined)
        throw new ScanError('model')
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

async function scan(file: File) {
    if (typeof OffscreenCanvas === 'undefined') throw new ScanError('unsupported')
    const photo = await decode(file)
    service ??= start()
    const reader = await service.catch((error) => {
        service = null
        throw error
    })
    let pass = 0
    const recognize = async (image: Gray) => {
        send({
            type: 'progress',
            label: pass++ === 0 ? 'Leyendo el ticket' : 'Comprobando la lectura',
            percent: null,
        })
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
    if (!isTicket(reading)) throw new ScanError('notTicket')
    send({ type: 'done', reading })
}

self.onmessage = ({ data }: MessageEvent<File>) => {
    scan(data).catch((error) => {
        if (!(error instanceof ScanError)) console.error(error)
        send({ type: 'error', code: error instanceof ScanError ? error.code : 'failed' })
    })
}
