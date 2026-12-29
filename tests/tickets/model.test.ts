// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadModel } from '@/src/lib/tickets/model'

const fakeCaches = () => {
    const cache = { match: vi.fn(async () => undefined), put: vi.fn(async () => undefined) }
    return { cache, open: vi.fn(async () => cache), delete: vi.fn(async () => true) }
}
const serve = (broken = '') =>
    vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => new Response(url, { status: url === broken ? 500 : 200 })),
    )
const sizes = async (files: ArrayBuffer[]) => files.map((f) => f.byteLength)

afterEach(() => vi.unstubAllGlobals())

describe('descarga del lector', () => {
    it('lee aunque el navegador no tenga caché (página por http)', async () => {
        vi.stubGlobal('caches', undefined)
        serve()
        await expect(loadModel(['uno', 'dos2'], () => {}, sizes)).resolves.toEqual([3, 4])
    })

    it('no borra lo que llegó completo cuando otro archivo falla', async () => {
        const caches = fakeCaches()
        vi.stubGlobal('caches', caches)
        serve('malo')
        await expect(loadModel(['bueno', 'malo'], () => {}, sizes)).rejects.toThrow('malo')
        await vi.waitFor(() => expect(caches.cache.put).toHaveBeenCalledTimes(1))
        expect(caches.delete).not.toHaveBeenCalled()
    })

    it('borra los archivos guardados si el lector no arranca con ellos', async () => {
        const caches = fakeCaches()
        vi.stubGlobal('caches', caches)
        serve()
        const create = () => Promise.reject(new Error('dañado'))
        await expect(loadModel(['uno'], () => {}, create)).rejects.toThrow('dañado')
        expect(caches.delete).toHaveBeenCalled()
    })
})
