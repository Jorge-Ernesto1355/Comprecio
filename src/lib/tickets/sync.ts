/**
 * Pone al día el servidor con el teléfono: primero los borrados pendientes y luego las subidas.
 * Lo subido se anota en una clave aparte; si algo falla, queda pendiente y se vuelve a intentar.
 */
import * as z from 'zod/mini'
import { ApiError, deviceToken, request } from '../api'
import { isTransientError, MAX_RETRIES, retryDelayMs } from '../retry'
import { forgetDeleted, loadDeleted, loadTickets, type SavedTicket } from './storage'

export const MARKS_KEY = 'comprecio:subidos:v1'

const marksSchema = z.object({
    // Con función: con un valor fijo zod entrega siempre el mismo arreglo y se arrastraría.
    sent: z.catch(z.array(z.string()), () => []),
    rejected: z.catch(z.array(z.string()), () => []),
    /** Ya se volvieron a mandar los que se rechazaron cuando el máximo era de 200 renglones. */
    longRetried: z.catch(z.optional(z.boolean()), undefined),
})
type Marks = z.infer<typeof marksSchema>

export function readMarks(): Marks {
    try {
        return marksSchema.parse(JSON.parse(localStorage.getItem(MARKS_KEY) ?? '{}'))
    } catch {
        return { sent: [], rejected: [] }
    }
}

function write(marks: Marks) {
    try {
        localStorage.setItem(MARKS_KEY, JSON.stringify(marks))
    } catch {
        // Se volverá a subir; el servidor no lo duplica.
    }
}

function mark(kind: 'sent' | 'rejected', id: string) {
    const marks = readMarks()
    marks[kind].push(id)
    write(marks)
}

export const forgetMarks = () => localStorage.removeItem(MARKS_KEY)

/** Más renglones que estos no se aceptaban antes: esos tickets merecen otro intento, uno solo. */
const OLD_MAX_ITEMS = 200

function retryLong() {
    const marks = readMarks()
    if (marks.longRetried) return
    const long = loadTickets().flatMap((t) => (t.items.length > OLD_MAX_ITEMS ? [t.id] : []))
    const rejected = marks.rejected.filter((id) => !long.includes(id))
    if (rejected.length < marks.rejected.length) write({ ...marks, rejected, longRetried: true })
}

/** Cómo va cada ticket con el servidor. */
export function uploadStates() {
    const { sent, rejected } = readMarks()
    return (id: string) =>
        sent.includes(id) ? 'sent' : rejected.includes(id) ? 'rejected' : 'pending'
}

export function ticketStatus() {
    const stateOf = uploadStates()
    const states = loadTickets().map((ticket) => stateOf(ticket.id))
    return {
        total: states.length,
        pending: states.filter((state) => state === 'pending').length,
        rejected: states.filter((state) => state === 'rejected').length,
    }
}

const upload = ({
    id,
    savedAt,
    store,
    date,
    total,
    items,
    city,
    online,
    readMatched,
}: SavedTicket) =>
    request('/tickets', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-device-token': deviceToken() },
        // Lo que no se sabe no se manda.
        body: JSON.stringify({
            clientId: id,
            savedAt,
            store,
            date,
            total,
            items,
            city,
            online,
            readMatched,
        }),
    })

const remove = (id: string) =>
    request(`/tickets/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { 'x-device-token': deviceToken() },
    })

/** Lo pasajero se repite solo, cada vez más espaciado. */
async function send(call: () => Promise<unknown>) {
    for (let attempt = 1; ; attempt++) {
        try {
            return await call()
        } catch (error) {
            if (attempt > MAX_RETRIES || navigator.onLine === false || !isTransientError(error))
                throw error
            await new Promise((resolve) => setTimeout(resolve, retryDelayMs(attempt)))
        }
    }
}

async function run() {
    retryLong()
    const tried = new Set<string>()
    const removed = new Set<string>()
    let changes = 0
    for (;;) {
        // Se vuelve a leer: pudo guardarse o borrarse un ticket mientras subían los anteriores.
        const gone = loadDeleted().find((id) => !removed.has(id))
        if (gone) {
            removed.add(gone)
            try {
                await send(() => remove(gone))
                changes++
            } catch (error) {
                // Sin confirmar el borrado no se sube nada: el gasto se contaría doble. Solo un
                // 400 se repetiría siempre; un 404 es un servidor sin esta ruta todavía.
                if (!(error instanceof ApiError && error.status === 400)) return changes
            }
            try {
                forgetDeleted(gone)
            } catch {
                // Se volverá a pedir; el servidor no falla si ya no está.
            }
            continue
        }
        const { sent, rejected } = readMarks()
        const done = new Set([...sent, ...rejected, ...tried])
        const next = loadTickets().find((ticket) => !done.has(ticket.id))
        if (!next) return changes
        tried.add(next.id)
        try {
            await send(() => upload(next))
            mark('sent', next.id)
            changes++
        } catch (error) {
            // Un ticket que el servidor no acepta no detiene a los demás.
            if (error instanceof ApiError && (error.status === 400 || error.status === 413))
                mark('rejected', next.id)
            else return changes
        }
    }
}

let running: Promise<number> | null = null
let again = false

/**
 * Devuelve cuántos cambios (subidas y borrados) confirmó el servidor. Nunca falla y solo corre
 * una a la vez; si la llaman mientras corre, da otra vuelta al terminar.
 */
export function syncTickets() {
    if (running) {
        again = true
        return running
    }
    running = (async () => {
        let changes = 0
        do {
            again = false
            changes += await run().catch(() => 0)
        } while (again)
        running = null
        return changes
    })()
    return running
}

/** Espera a que no haya ninguna subida en marcha. */
export async function syncIdle() {
    while (running) await running
}
