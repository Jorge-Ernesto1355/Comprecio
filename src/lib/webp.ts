/** Copias ligeras de una foto para mostrarla. La original no se toca: es la que lee el OCR. */

/** WebP donde el navegador sabe hacerlo; si no (Safari entrega un PNG enorme), JPEG. */
export async function encode(canvas: HTMLCanvasElement): Promise<Blob> {
    const make = (type: string) =>
        new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.8))
    const webp = await make('image/webp')
    const blob = webp?.type === 'image/webp' ? webp : await make('image/jpeg')
    if (!blob) throw new Error('No se pudo leer la foto')
    return blob
}

/** Se ve a unos 350 px de ancho: el doble y un poco más para pantallas finas. */
const WIDTH = 800
const made = new WeakMap<Blob, Promise<Blob>>()

/** Miniatura de la foto del ticket. Si no se puede hacer, la misma foto. */
export function thumbnail(photo: Blob): Promise<Blob> {
    const ready = made.get(photo) ?? shrinkTo(photo).catch(() => photo)
    made.set(photo, ready)
    return ready
}

async function shrinkTo(photo: Blob) {
    const image = await createImageBitmap(photo)
    try {
        // Nunca más grande que la original.
        if (image.width <= WIDTH) return photo
        const canvas = document.createElement('canvas')
        canvas.width = WIDTH
        canvas.height = Math.round((image.height * WIDTH) / image.width)
        const context = canvas.getContext('2d')!
        context.imageSmoothingQuality = 'high'
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        return await encode(canvas)
    } finally {
        image.close()
    }
}
