/** La foto que la persona le pone a un producto. Se queda en este teléfono: nunca se sube. */
const CACHE = 'comprecio-fotos-v1'
const SIZE = 480

const keyOf = (id: string) => `/fotos/${encodeURIComponent(id)}`

/** Falso donde el navegador no guarda archivos (por ejemplo, sin HTTPS). */
export const canKeepPhotos = () => typeof caches !== 'undefined'

export async function loadPhoto(id: string): Promise<Blob | null> {
    if (!canKeepPhotos()) return null
    const saved = await (await caches.open(CACHE)).match(keyOf(id))
    return saved ? saved.blob() : null
}

export async function savePhoto(id: string, photo: Blob) {
    await (await caches.open(CACHE)).put(keyOf(id), new Response(photo))
}

export async function deletePhoto(id: string) {
    await (await caches.open(CACHE)).delete(keyOf(id))
}

/** Todas, al salir de la cuenta o borrarla. */
export const forgetPhotos = async () => {
    if (canKeepPhotos()) await caches.delete(CACHE).catch(() => false)
}

/** Cuadrada y pequeña; volver a dibujarla también le quita la ubicación y demás datos ocultos. */
export async function shrink(file: File): Promise<Blob> {
    const image = await createImageBitmap(file)
    const side = Math.min(image.width, image.height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = Math.min(SIZE, side)
    canvas
        .getContext('2d')!
        .drawImage(
            image,
            (image.width - side) / 2,
            (image.height - side) / 2,
            side,
            side,
            0,
            0,
            canvas.width,
            canvas.height,
        )
    image.close()
    return new Promise((resolve, reject) =>
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('No se pudo leer la foto'))),
            'image/jpeg',
            0.8,
        ),
    )
}
