import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deviceToken } from '@/src/lib/api'
import { findRepeated } from '@/src/lib/tickets/duplicate'
import { recoverTickets } from '@/src/lib/tickets/recover'
import {
    deleteTicket,
    loadDeleted,
    loadTickets,
    replaceTicket,
    saveTicket,
} from '@/src/lib/tickets/storage'
import { syncTickets, uploadStates } from '@/src/lib/tickets/sync'

const KEY = 'comprecio:tickets:v1'
const items = (...totals: number[]) =>
    totals.map((total) => ({
        name: 'PAN',
        quantity: 1,
        unitPrice: total,
        regularPrice: null,
        total,
        needsReview: false,
    }))
const data = {
    store: 'Ley',
    date: '2026-03-01',
    total: 30,
    totalMatches: true,
    items: items(10, 20),
}
const ticket = (id: string, extra: object = {}) => ({
    ...data,
    id,
    savedAt: '2026-03-01T10:00:00.000Z',
    ...extra,
})
const save = (ids: string[], sent: string[] = [], deleted: string[] = []) => {
    localStorage.setItem(
        KEY,
        JSON.stringify({ tickets: ids.map((id) => ticket(id)), stores: {}, names: {}, deleted }),
    )
    localStorage.setItem('comprecio:subidos:v1', JSON.stringify({ sent, rejected: [] }))
}

/** Anota «POST id» y «DELETE id»; `status` decide la respuesta y con 0 no hay red. */
function server(status: (call: string) => number | Promise<number> = () => 200) {
    const calls: string[] = []
    vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init: RequestInit) => {
            const id = init.body
                ? (JSON.parse(init.body as string) as { clientId: string }).clientId
                : url.split('/').at(-1)
            const call = `${init.method} ${id}`
            calls.push(call)
            const code = await status(call)
            if (!code) throw new TypeError('sin red')
            return new Response('{}', { status: code })
        }),
    )
    return calls
}

beforeEach(() => {
    localStorage.clear()
    // Sin reintentos con espera: cada llamada se hace una vez.
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
})
afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

describe('borrar y corregir', () => {
    it('sin internet quedan en cola, no suben nada y al volver borran antes de subir', async () => {
        save(['a', 'b'], ['a'])
        replaceTicket('a', { ...data, total: 31 })
        const corrected = loadTickets().at(-1)!
        expect(corrected.id).not.toBe('a')
        expect(corrected.savedAt).toBe('2026-03-01T10:00:00.000Z')
        expect(loadDeleted()).toEqual(['a'])

        const offline = server(() => 0)
        expect(await syncTickets()).toBe(0)
        expect(offline).toEqual(['DELETE a'])
        // Guardar otro ticket no pierde la cola.
        saveTicket(data, { keys: [], readStore: null, store: null, names: [] })
        expect(loadDeleted()).toEqual(['a'])

        const calls = server()
        expect(await syncTickets()).toBe(4)
        expect(calls.slice(0, 2)).toEqual(['DELETE a', 'POST b'])
        expect(loadDeleted()).toEqual([])
    })

    it('un 404 (servidor sin la ruta) conserva el borrado y un 400 lo suelta', async () => {
        save(['b'], [], ['a'])
        const old = server(() => 404)
        await syncTickets()
        expect(old).toEqual(['DELETE a'])
        expect(loadDeleted()).toEqual(['a'])

        const calls = server((call) => (call === 'DELETE a' ? 400 : 200))
        await syncTickets()
        expect(calls).toEqual(['DELETE a', 'POST b'])
        expect(loadDeleted()).toEqual([])
    })

    it('lo borrado mientras sube se borra en la misma corrida y no se pierde lo nuevo', async () => {
        save(['a'])
        let finish: (status: number) => void = () => {}
        const calls = server((call) =>
            call === 'POST a' ? new Promise<number>((resolve) => (finish = resolve)) : 200,
        )
        const running = syncTickets()
        await vi.waitFor(() => expect(calls).toEqual(['POST a']))
        deleteTicket('a')
        expect(syncTickets()).toBe(running)
        finish(201)
        expect(await running).toBe(2)
        expect(calls).toEqual(['POST a', 'DELETE a'])
        expect(loadDeleted()).toEqual([])
    })
})

describe('ticket repetido', () => {
    const saved = [ticket('a')]
    it('avisa con los mismos importes aunque falte la tienda o la fecha', () => {
        const same = { ...data, items: items(20, 10) }
        for (const other of [
            same,
            { ...same, store: ' l é y ' },
            { ...same, store: null },
            { ...same, date: null },
        ])
            expect(findRepeated(other, saved)?.id).toBe('a')
    })

    it('exige algún producto igual en importe y nombre, no todos', () => {
        const named = (...names: string[]) => ({
            ...data,
            items: items(10, 20).map((item, i) => ({ ...item, name: names[i] })),
        })
        const bought = [ticket('a', named('PAN', 'HUEVO'))]
        expect(findRepeated(named('LECHE', 'JABON'), bought)).toBeUndefined()
        expect(findRepeated(named('PAN', 'HUEV0'), bought)?.id).toBe('a')
        const one = (name: string) => ({ ...data, total: 10, items: [{ ...items(10)[0], name }] })
        expect(findRepeated(one('LECHE'), [ticket('b', one('PAN'))])).toBeUndefined()
    })

    it('con 3 productos idénticos avisa aunque la fecha se haya leído distinto', () => {
        const three = { ...data, total: 40, items: items(10, 20, 10) }
        const bought = [ticket('a', three)]
        expect(findRepeated({ ...three, date: '2026-03-07' }, bought)?.id).toBe('a')
        const other = three.items.map((item, i) => (i ? item : { ...item, name: 'QUESO' }))
        expect(findRepeated({ ...three, items: other, date: '2026-03-07' }, bought)).toBeUndefined()
    })

    it('dos compras distintas no avisan y el propio ticket no cuenta', () => {
        for (const other of [
            { ...data, total: 31 },
            { ...data, items: items(15, 15) },
            { ...data, items: items(10, 10, 10) },
            { ...data, store: 'Soriana' },
            { ...data, date: '2026-03-02' },
        ])
            expect(findRepeated(other, saved)).toBeUndefined()
        expect(findRepeated(data, saved, 'a')).toBeUndefined()
    })
})

describe('recuperar', () => {
    const theirs = 'z'.repeat(43)
    const remote = (...ids: string[]) =>
        vi.stubGlobal(
            'fetch',
            vi.fn(
                async () =>
                    new Response(
                        JSON.stringify({
                            data: ids.map((id) => {
                                const { savedAt, store, date, total, items } = ticket(id)
                                return { clientId: id, savedAt, store, date, total, items }
                            }),
                        }),
                    ),
            ),
        )

    it('con otro token funde sin duplicar, adopta el token y no le manda la cola vieja', async () => {
        const mine = deviceToken()
        save(['local', 'both'], ['local'], ['old'])
        remote('both', 'r')
        expect(await recoverTickets(theirs)).toBe(2)
        expect(deviceToken()).toBe(theirs)
        expect(deviceToken()).not.toBe(mine)
        expect(loadTickets().map((t) => t.id)).toEqual(['local', 'both', 'r'])
        expect(loadTickets()[2].totalMatches).toBe(true)
        expect(loadDeleted()).toEqual([])
        const state = uploadStates()
        expect(['local', 'both', 'r'].map(state)).toEqual(['pending', 'sent', 'sent'])
    })

    const serve = (...tickets: object[]) =>
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => new Response(JSON.stringify({ data: tickets }))),
        )
    const wire = (id: string, extra: object = {}) => {
        const { savedAt, store, date, total, items } = ticket(id, extra)
        return { clientId: id, savedAt, store, date, total, items }
    }

    it('un ticket dañado no impide traer los demás, y se cuenta aparte', async () => {
        serve(wire('a'), wire('malo', { items: items(-35) }), wire('b'))
        const skipped = vi.fn()
        expect(await recoverTickets(theirs, skipped)).toBe(2)
        expect(skipped).toHaveBeenCalledWith(1)
        expect(loadTickets().map((t) => t.id)).toEqual(['a', 'b'])
        expect(deviceToken()).toBe(theirs)
    })

    it('si todos vienen dañados falla sin cambiar nada: no dice que el enlace está vacío', async () => {
        const mine = deviceToken()
        serve(wire('malo', { items: items(-35) }))
        await expect(recoverTickets(theirs)).rejects.toThrow()
        expect(deviceToken()).toBe(mine)
        expect(loadTickets()).toEqual([])
    })

    it('con el mismo token no revive lo que falta borrar', async () => {
        save([], [], ['gone'])
        remote('gone', 'r')
        expect(await recoverTickets(deviceToken())).toBe(1)
        expect(loadTickets().map((t) => t.id)).toEqual(['r'])
        expect(loadDeleted()).toEqual(['gone'])
    })

    it('con una subida atorada y sin respuesta, falla a los 10 s sin cambiar nada', async () => {
        vi.useFakeTimers()
        const mine = deviceToken()
        save(['local'])
        vi.stubGlobal(
            'fetch',
            vi.fn(
                (_url: string, init: RequestInit) =>
                    new Promise((_resolve, reject) =>
                        init.signal!.addEventListener('abort', () =>
                            reject(new DOMException('tarde', 'AbortError')),
                        ),
                    ),
            ),
        )
        const stuck = syncTickets()
        const before = { ...localStorage }
        let failed = false
        void recoverTickets(theirs).catch(() => (failed = true))
        await vi.advanceTimersByTimeAsync(9_999)
        expect(failed).toBe(false)
        await vi.advanceTimersByTimeAsync(1)
        expect(failed).toBe(true)
        expect({ ...localStorage }).toEqual(before)
        expect(deviceToken()).toBe(mine)
        // La subida se rinde sola; no debe quedar colgada para las demás pruebas.
        await vi.runAllTimersAsync()
        await stuck
        vi.useRealTimers()
    })

    it('un enlace sin tickets no cambia nada', async () => {
        const mine = deviceToken()
        remote()
        expect(await recoverTickets(theirs)).toBe(0)
        expect(deviceToken()).toBe(mine)
    })

    it.each(['comprecio:tickets:v1', 'comprecio:subidos:v1', 'comprecio:token:v1'])(
        'sin espacio al escribir %s todo queda como estaba',
        async (full) => {
            const mine = deviceToken()
            save(['local'], ['local'], ['old'])
            remote('r')
            const before = { ...localStorage }
            const real = Storage.prototype.setItem
            let failed = false
            vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
                this: Storage,
                key,
                value,
            ) {
                if (key === full && !failed) {
                    failed = true
                    throw new DOMException('lleno', 'QuotaExceededError')
                }
                real.call(this, key, value)
            })
            await expect(recoverTickets(theirs)).rejects.toThrow()
            expect({ ...localStorage }).toEqual(before)
            expect(deviceToken()).toBe(mine)
        },
    )
})
