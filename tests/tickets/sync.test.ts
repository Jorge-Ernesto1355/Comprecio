import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { syncTickets, ticketStatus } from '@/src/lib/tickets/sync'

const KEY = 'comprecio:tickets:v1'
const ticket = (id: string) => ({
    id,
    savedAt: '2026-03-01T10:00:00.000Z',
    store: 'Ley',
    date: null,
    total: 20,
    totalMatches: true,
    items: [
        {
            name: 'PAN',
            quantity: 1,
            unitPrice: 20,
            regularPrice: null,
            total: 20,
            needsReview: false,
        },
    ],
})
const save = (...ids: string[]) =>
    localStorage.setItem(KEY, JSON.stringify({ tickets: ids.map(ticket), stores: {}, names: {} }))

/** Un servidor falso: responde según el ticket y anota lo que recibió. Con 0 no hay red. */
function server(status: (id: string) => number) {
    const received: string[] = []
    vi.stubGlobal(
        'fetch',
        vi.fn(async (_url: string, init: RequestInit) => {
            const body = JSON.parse(init.body as string)
            expect(body).not.toHaveProperty('totalMatches')
            expect(init.headers).toHaveProperty('x-device-token')
            received.push(body.clientId)
            const code = status(body.clientId)
            if (!code) throw new TypeError('sin red')
            return new Response('{}', { status: code })
        }),
    )
    return received
}

beforeEach(() => {
    localStorage.clear()
    vi.useFakeTimers()
})
afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

/** Sube y deja pasar las esperas entre reintentos. */
async function sync() {
    const done = syncTickets()
    await vi.runAllTimersAsync()
    return done
}

describe('sincronización', () => {
    it('sin red queda pendiente, luego sube y no repite', async () => {
        save('a', 'b')
        const before = localStorage.getItem(KEY)
        server(() => 0)
        expect(await sync()).toBe(0)
        expect(ticketStatus()).toEqual({ total: 2, pending: 2, rejected: 0 })

        const received = server(() => 201)
        await Promise.all([sync(), sync()])
        await sync()
        expect(received).toEqual(['a', 'b'])
        expect(ticketStatus().pending).toBe(0)
        expect(localStorage.getItem(KEY)).toBe(before)
    })

    it('un 400 no bloquea a los demás', async () => {
        save('malo', 'bueno')
        const received = server((id) => (id === 'malo' ? 400 : 201))
        expect(await sync()).toBe(1)
        await sync()
        expect(received).toEqual(['malo', 'bueno'])
        expect(ticketStatus()).toEqual({ total: 2, pending: 0, rejected: 1 })
    })

    it('vuelve a mandar, una sola vez, lo rechazado por pasar de 200 renglones', async () => {
        const long = { ...ticket('largo'), items: Array(201).fill(ticket('x').items[0]) }
        const tickets = [long, ticket('corto')]
        localStorage.setItem(KEY, JSON.stringify({ tickets, stores: {}, names: {} }))
        const marks = { sent: [], rejected: ['largo', 'corto'] }
        localStorage.setItem('comprecio:subidos:v1', JSON.stringify(marks))
        const received = server(() => 400)
        await sync()
        await sync()
        expect(received).toEqual(['largo'])
        expect(ticketStatus().rejected).toBe(2)
    })

    it('con el servidor caído se detiene sin marcar nada', async () => {
        save('a', 'b')
        const received = server(() => 500)
        await sync()
        expect(received).toEqual(['a', 'a', 'a', 'a', 'a'])
        expect(ticketStatus().pending).toBe(2)
    })

    it('con el almacenamiento bloqueado no falla ni da vueltas', async () => {
        save('a')
        const received = server(() => 201)
        const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new DOMException('bloqueado', 'SecurityError')
        })
        expect(await sync()).toBe(1)
        expect(received).toEqual(['a'])
        set.mockRestore()
    })
})
