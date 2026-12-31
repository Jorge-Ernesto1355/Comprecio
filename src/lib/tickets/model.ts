/** Descarga los archivos del lector y los conserva en el navegador para las siguientes veces. */
const CACHE = 'comprecio-lector-v1'

/** Los tres archivos del lector ya están en este teléfono. */
export async function readerSaved() {
    try {
        return (await (await caches.open(CACHE)).keys()).length >= 3
    } catch {
        return false
    }
}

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

/**
 * El motor no dice si falló por memoria o por un archivo dañado. Se borran solo los guardados
 * cuyo tamaño el servidor no confirma; sin respuesta del servidor se conservan.
 */
async function dropDamaged(urls: string[], sizes: number[]) {
    const cache = await globalThis.caches?.open(CACHE).catch(() => null)
    await Promise.all(
        urls.map(async (url, i) => {
            const head = await fetch(url, { method: 'HEAD' }).catch(() => null)
            if (head?.ok && Number(head.headers.get('content-length')) !== sizes[i])
                await cache?.delete(url).catch(() => false)
        }),
    )
}

export async function loadModel<T>(
    urls: string[],
    onBytes: (bytes: number) => void,
    create: (files: ArrayBuffer[]) => Promise<T>,
): Promise<T> {
    // Si un archivo falla, los que llegaron completos se quedan guardados.
    const files = await Promise.all(urls.map((url) => download(url, onBytes)))
    const sizes = files.map((file) => file.byteLength)
    try {
        return await create(files)
    } catch (error) {
        await dropDamaged(urls, sizes)
        throw new StartError(String(error))
    }
}
