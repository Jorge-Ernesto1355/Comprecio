/** Manda la foto al proceso lector y vigila que no se quede colgado. */
import { SCAN_ERRORS, type ScanErrorCode } from './errors'
import type { Progress, WorkerMessage } from './ocr.worker'
import type { Reading } from './parse'

const MAX_BYTES = 30_000_000
/** Sin ninguna señal en este tiempo se da por colgado (teléfono sin memoria, red muerta). */
const SILENCE_MS = 120_000

let worker: Worker | null = null
let timer: ReturnType<typeof setTimeout> | undefined

export function checkFile(file: File): ScanErrorCode | null {
    const image = file.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)
    if (!image || file.size === 0) return 'notImage'
    return file.size > MAX_BYTES ? 'tooBig' : null
}

const startWorker = () =>
    new Worker(new URL('./ocr.worker.ts', import.meta.url), { type: 'module' })

/** Baja el lector antes de la foto. La lectura usa el mismo proceso: no se descarga dos veces. */
export function preloadReader() {
    // Con un proceso andando ya se bajó o se está bajando.
    if (worker) return
    try {
        worker = startWorker()
        worker.postMessage({ prepare: true })
    } catch {
        // Se intentará al tomar la foto.
    }
}

export function cancelScan() {
    // Sin esto, el reloj de una lectura cancelada mataría la siguiente.
    clearTimeout(timer)
    worker?.terminate()
    worker = null
}

/** Una falla con su causa: la pantalla decide si ofrece reintentar. */
export class ScanFailure extends Error {
    constructor(readonly code: ScanErrorCode) {
        super(SCAN_ERRORS[code])
    }
}

export function scanPhoto(
    file: File,
    onProgress: (progress: Progress) => void,
    force = false,
): Promise<Reading> {
    return new Promise((resolve, reject) => {
        const invalid = checkFile(file)
        if (invalid) return reject(new ScanFailure(invalid))
        const fail = (code: ScanErrorCode) => {
            cancelScan()
            const offline = code === 'model' && navigator.onLine === false
            reject(new ScanFailure(offline ? 'offline' : code))
        }
        // Una descarga que se detiene es de conexión, no de la foto.
        let downloading = false
        const watch = () => {
            clearTimeout(timer)
            timer = setTimeout(() => fail(downloading ? 'model' : 'failed'), SILENCE_MS)
        }
        try {
            worker ??= startWorker()
        } catch {
            return reject(new ScanFailure('unsupported'))
        }
        worker.onerror = () => fail('failed')
        worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
            if (data.type === 'progress') downloading = data.stage === 'download'
            watch()
            if (data.type === 'progress') return onProgress(data)
            if (data.type === 'error') return fail(data.code)
            clearTimeout(timer)
            resolve(data.reading)
        }
        watch()
        worker.postMessage({ file, force })
    })
}
