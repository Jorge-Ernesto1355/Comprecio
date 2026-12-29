// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadModel, StartError } from '@/src/lib/tickets/model'

const fakeCaches = () => {
    const cache = {
        match: vi.fn(async () => undefined),
        put: vi.fn(async () => undefined),
        delete: vi.fn(async () => true),
    }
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

    const failStart = async (length: (url: string) => string | null, online = true) => {
        const caches = fakeCaches()
        vi.stubGlobal('caches', caches)
        vi.stubGlobal(
            'fetch',
            vi.fn(async (url: string, init?: RequestInit) => {
                if (init?.method !== 'HEAD') return new Response(url)
                if (!online) throw new TypeError('sin red')
                const size = length(url)
                return new Response(null, { headers: size ? { 'content-length': size } : {} })
            }),
        )
        const create = () => Promise.reject(new Error('Can not create a session'))
        await expect(loadModel(['uno', 'dos2'], () => {}, create)).rejects.toBeInstanceOf(
            StartError,
        )
        expect(caches.delete).not.toHaveBeenCalled()
        return caches.cache.delete.mock.calls.flat()
    }

    it('si no arranca por memoria no borra lo que tiene el tamaño correcto', async () => {
        expect(await failStart((url) => String(url.length))).toEqual([])
    })

    it('borra el archivo cuyo tamaño no coincide con el del servidor', async () => {
        expect(await failStart((url) => (url === 'uno' ? '9999' : '4'))).toEqual(['uno'])
    })

    it('sin conexión conserva todo', async () => {
        expect(await failStart(() => null, false)).toEqual([])
    })
})
