/** Descarga los archivos del lector y los conserva en el navegador para las siguientes veces. */
const CACHE = 'comprecio-lector-v1'

async function download(url: string, onBytes: (bytes: number) => void) {
    // Sin caché (por http, en modo privado o sin espacio) solo se vuelve a descargar.
    const cache = await globalThis.caches?.open(CACHE).catch(() => null)
    const hit = await cache?.match(url).catch(() => undefined)
    if (hit) return hit.arrayBuffer()
    const response = await fetch(url)
    if (!response.ok || !response.body) throw new Error(`No se pudo descargar ${url}`)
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

/** Los archivos llegaron, pero el lector no arrancó con ellos. */
export class StartError extends Error {}
/** Así se queja el motor de un archivo dañado; la falta de memoria dice otra cosa. */
const BAD_FILE = /protobuf|invalid model|ERROR_CODE: 7\b/i

export async function loadModel<T>(
    urls: string[],
    onBytes: (bytes: number) => void,
    create: (files: ArrayBuffer[]) => Promise<T>,
): Promise<T> {
    // Si un archivo falla, los que llegaron completos se quedan guardados.
    const files = await Promise.all(urls.map((url) => download(url, onBytes)))
    try {
        return await create(files)
    } catch (error) {
        // Solo un archivo dañado se vuelve a bajar.
        if (BAD_FILE.test(String(error)))
            await globalThis.caches?.delete(CACHE).catch(() => undefined)
        throw new StartError(String(error))
    }
}
