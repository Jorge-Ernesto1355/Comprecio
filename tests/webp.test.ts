import { afterEach, expect, it, vi } from 'vitest'
import { thumbnail } from '@/src/lib/webp'

const photo = () => new File(['original'], 'ticket.jpg', { type: 'image/jpeg' })

function camera(width: number, height: number) {
    const drawImage = vi.fn()
    vi.stubGlobal('createImageBitmap', async () => ({ width, height, close: () => {} }))
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
        drawImage,
    } as unknown as CanvasRenderingContext2D & null)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) =>
        done(new Blob(['x'], { type })),
    )
    return drawImage
}

afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

it('la miniatura es WebP, conserva la proporción y no toca la original', async () => {
    const draw = camera(3000, 4000)
    const file = photo()
    const small = await thumbnail(file)
    expect(small.type).toBe('image/webp')
    expect(draw.mock.calls[0].slice(-2)).toEqual([800, 1067])
    expect([file.size, file.type]).toEqual([8, 'image/jpeg'])
    // La misma foto se reduce una sola vez.
    expect(await thumbnail(file)).toBe(small)
    expect(draw).toHaveBeenCalledTimes(1)
})

it('nunca agranda y, si no se puede reducir, muestra la original', async () => {
    const draw = camera(640, 900)
    const little = photo()
    expect(await thumbnail(little)).toBe(little)
    expect(draw).not.toHaveBeenCalled()
    vi.stubGlobal('createImageBitmap', async () => Promise.reject(new Error('formato')))
    const odd = photo()
    expect(await thumbnail(odd)).toBe(odd)
})
