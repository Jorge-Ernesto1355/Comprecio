/**
 * El ticket que quedó a medias: su foto y lo que ya se había corregido. Vive solo en este
 * teléfono, uno a la vez, y se borra al guardarlo, al descartarlo o a los 7 días.
 */
import type { Draft } from './draft'
import type { Reading } from './parse'

const CACHE = 'comprecio-pendiente-v1'
const STATE = '/pendiente/estado'
const MAX_MS = 7 * 86_400_000

export interface Pending {
    savedAt: number
    photos: File[]
    /** Sin ella, la foto todavía no se ha leído. */
    review?: { reading: Reading; draft: Draft }
}

const available = () => typeof caches !== 'undefined'

// Una escritura a la vez: la última en llegar es la que queda.
let queue: Promise<unknown> = Promise.resolve()
const inOrder = <T>(run: () => Promise<T>): Promise<T | null> => {
    // Guardar a medias es una ayuda: si no se puede, el ticket sigue en la pantalla.
    const next = queue.then(run).catch(() => null)
    queue = next
    return next
}

export const keepPending = (photos: File[], review?: Pending['review']) =>
    inOrder(async () => {
        if (!available()) return
        const cache = await caches.open(CACHE)
        const known = await cache.match(STATE)
        const before = known ? ((await known.json()) as { names: string[] }).names : []
        const names = photos.map((file) => `${file.name}|${file.size}|${file.lastModified}`)
        // Las fotos pesan: solo se escriben las que cambian.
        await Promise.all(
            photos.map((file, i) =>
                names[i] === before[i]
                    ? null
                    : cache.put(
                          `/pendiente/foto-${i}`,
                          new Response(file, { headers: { 'content-type': file.type } }),
                      ),
            ),
        )
        await cache.put(STATE, new Response(JSON.stringify({ savedAt: Date.now(), names, review })))
    })

export const forgetPending = () =>
    inOrder(async () => {
        if (available()) await caches.delete(CACHE)
    })

export const loadPending = () =>
    inOrder(async (): Promise<Pending | null> => {
        if (!available()) return null
        const cache = await caches.open(CACHE)
        const saved = await cache.match(STATE)
        if (!saved) return null
        const { savedAt, names, review } = (await saved.json()) as Omit<Pending, 'photos'> & {
            names: string[]
        }
        const photos = await Promise.all(
            names.map(async (name, i) => {
                const blob = await (await cache.match(`/pendiente/foto-${i}`))!.blob()
                return new File([blob], name.split('|')[0], { type: blob.type })
            }),
        )
        const usable = !review || Array.isArray(review.draft?.items)
        if (!photos.length || !usable || Date.now() - savedAt > MAX_MS) {
            await caches.delete(CACHE)
            return null
        }
        return { savedAt, photos, review }
    })
