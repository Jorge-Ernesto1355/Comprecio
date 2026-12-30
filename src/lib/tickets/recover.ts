/** Trae los tickets de otro teléfono con su token y se queda con ese token. */
import * as z from 'zod/mini'
import { adoptToken, deviceToken, request, TOKEN_KEY } from '../api'
import { sumMatches } from './math'
import {
    itemSchema,
    keepTickets,
    loadDeleted,
    loadTickets,
    TICKETS_KEY,
    type SavedTicket,
} from './storage'
import { MARKS_KEY, readMarks, syncIdle } from './sync'

const amount = z.number().check(z.nonnegative())
const listSchema = z.object({ data: z.array(z.unknown()) })
const remoteSchema = z.object({
    clientId: z.string().check(z.regex(/^[A-Za-z0-9_-]{1,64}$/)),
    store: z.nullable(z.string().check(z.maxLength(120))),
    date: z.nullable(z.string()),
    savedAt: z.string(),
    total: z.nullable(amount),
    city: z.optional(z.string().check(z.maxLength(60))),
    online: z.optional(z.boolean()),
    items: z.array(itemSchema),
})

/** Los tickets llegaron, pero ninguno se puede leer. */
export class DamagedError extends Error {}

async function download(token: string): Promise<{ tickets: SavedTicket[]; skipped: number }> {
    // Hay alguien esperando frente a la pantalla: menos que el límite general.
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10_000)
    const response = await request('/tickets', {
        headers: { 'x-device-token': token },
        signal: controller.signal,
    }).finally(() => clearTimeout(timer))
    const { data } = listSchema.parse(response)
    // Cada uno por separado: un ticket dañado no deja sin los demás.
    const tickets = data.flatMap((raw) => {
        const parsed = remoteSchema.safeParse(raw)
        if (!parsed.success) return []
        const { clientId, ...ticket } = parsed.data
        return { ...ticket, id: clientId, totalMatches: sumMatches(ticket.items, ticket.total) }
    })
    if (data.length && !tickets.length) throw new DamagedError()
    return { tickets, skipped: data.length - tickets.length }
}

/** Escribe todo o nada: si algo no cabe, se repone lo que había. */
function allOrNothing(names: string[], write: () => void) {
    const before = names.map((name) => [name, localStorage.getItem(name)] as const)
    try {
        write()
    } catch (error) {
        for (const [name, value] of before) {
            if (value === null) localStorage.removeItem(name)
            else localStorage.setItem(name, value)
        }
        throw error
    }
}

/**
 * Devuelve cuántos tickets trajo el enlace; con 0 no cambia nada. `onSkipped` recibe cuántos
 * venían dañados: esos se quedan en el servidor.
 * shortcut: las copias subidas con el token anterior se quedan en el servidor y siguen contando
 * en las comparaciones; borrarlas si llegan a pesar.
 */
export async function recoverTickets(token: string, onSkipped?: (count: number) => void) {
    const queued = loadDeleted()
    const { tickets: remote, skipped } = await download(token)
    if (!remote.length) return 0
    // Nadie debe estar subiendo cuando cambie el token.
    await syncIdle()

    const same = deviceToken() === token
    // La cola del token anterior no se manda con el nuevo; con el mismo, lo borrado no revive.
    const deleted = same ? loadDeleted() : []
    const skip = new Set(same ? [...queued, ...deleted] : [])
    const found = remote.filter((ticket) => !skip.has(ticket.id))
    const local = loadTickets()
    const have = new Set(local.map((ticket) => ticket.id))
    const sent = found.map((ticket) => ticket.id)

    allOrNothing([TICKETS_KEY, MARKS_KEY, TOKEN_KEY], () => {
        keepTickets([...local, ...found.filter((ticket) => !have.has(ticket.id))], deleted)
        // Solo lo del enlace queda como enviado: lo demás se vuelve a subir con este token.
        const rejected = readMarks().rejected.filter((id) => !sent.includes(id))
        localStorage.setItem(MARKS_KEY, JSON.stringify({ sent, rejected }))
        // Al final: el token nunca cambia sin sus tickets.
        adoptToken(token)
    })
    if (skipped) onSkipped?.(skipped)
    return found.length
}
