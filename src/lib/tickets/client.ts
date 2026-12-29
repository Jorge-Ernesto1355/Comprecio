/** Manda la foto al proceso lector y vigila que no se quede colgado. */
import { SCAN_ERRORS, type ScanErrorCode } from './errors'
import type { WorkerMessage } from './ocr.worker'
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

export function cancelScan() {
    // Sin esto, el reloj de una lectura cancelada mataría la siguiente.
    clearTimeout(timer)
    worker?.terminate()
    worker = null
}

export function scanPhoto(
    file: File,
    onProgress: (label: string, percent: number | null) => void,
): Promise<Reading> {
    return new Promise((resolve, reject) => {
        const invalid = checkFile(file)
        if (invalid) return reject(new Error(SCAN_ERRORS[invalid]))
        const fail = (code: ScanErrorCode) => {
            cancelScan()
            reject(new Error(SCAN_ERRORS[code]))
        }
        const watch = () => {
            clearTimeout(timer)
            timer = setTimeout(() => fail('failed'), SILENCE_MS)
        }
        try {
            worker ??= new Worker(new URL('./ocr.worker.ts', import.meta.url), { type: 'module' })
        } catch {
            return reject(new Error(SCAN_ERRORS.unsupported))
        }
        worker.onerror = () => fail('failed')
        worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
            watch()
            if (data.type === 'progress') return onProgress(data.label, data.percent)
            if (data.type === 'error') return fail(data.code)
            clearTimeout(timer)
            resolve(data.reading)
        }
        watch()
        worker.postMessage(file)
    })
}
