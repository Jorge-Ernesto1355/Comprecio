/**
 * Único lugar que toca el almacenamiento del teléfono; después se puede cambiar por el backend.
 * Solo se guardan tienda, fecha, productos y precios: ni la foto ni el texto leído.
 */
import { z } from 'zod'
import { isPromo, type Promo } from '../promos'
import { emptyLearned, learn, type Correction } from './learning'

export const TICKETS_KEY = 'comprecio:tickets:v1'

const amount = z.number().finite().nonnegative()
export const itemSchema = z.object({
    name: z.string().max(120),
    quantity: amount,
    unitPrice: amount,
    regularPrice: amount.nullable(),
    promo: z.custom<Promo>((value) => typeof value === 'string' && isPromo(value)).optional(),
    total: amount,
    needsReview: z.boolean(),
    readName: z.string().max(120).optional(),
})
const ticketSchema = z.object({
    id: z.string(),
    savedAt: z.string(),
    store: z.string().max(120).nullable(),
    date: z.string().nullable(),
    total: amount.nullable(),
    totalMatches: z.boolean(),
    city: z.string().max(60).optional(),
    online: z.boolean().optional(),
    readMatched: z.boolean().optional(),
    items: z.array(itemSchema),
})
export type SavedTicket = z.infer<typeof ticketSchema>

// Cada parte se valida por separado: un ticket dañado no borra los demás ni lo aprendido.
const dataSchema = z.object({
    tickets: z.array(z.unknown()).catch([]),
    stores: z.record(z.string(), z.string()).catch({}),
    names: z.record(z.string(), z.record(z.string(), z.string())).catch({}),
    /** Borrados que el servidor aún no confirma; va en la misma clave que los tickets. */
    deleted: z.array(z.string()).catch(() => []),
})

const intactSchema = z.object({
    tickets: z.array(ticketSchema),
    stores: z.record(z.string(), z.string()),
    names: z.record(z.string(), z.record(z.string(), z.string())),
    deleted: z.array(z.string()).optional(),
})

export class StorageError extends Error {}

const FULL =
    'No hay espacio para guardar en este navegador. Libera espacio o borra los datos de otros sitios y vuelve a tocar Guardar.'
const BLOCKED =
    'Este navegador no deja guardar datos (puede pasar en modo privado). Abre la página en una ventana normal y vuelve a intentar.'

function read() {
    const empty = {
        tickets: [] as SavedTicket[],
        ...emptyLearned(),
        deleted: [] as string[],
        damaged: null as string | null,
    }
    let raw: string | null
    try {
        raw = localStorage.getItem(TICKETS_KEY)
    } catch {
        return empty
    }
    if (raw === null) return empty
    try {
        const json: unknown = JSON.parse(raw)
        const data = dataSchema.parse(json)
        const tickets = data.tickets.flatMap((t) => {
            const parsed = ticketSchema.safeParse(t)
            return parsed.success ? [parsed.data] : []
        })
        // Si algo se va a descartar, al guardar se respalda el original.
        const damaged = intactSchema.safeParse(json).success ? null : raw
        return { ...data, tickets, damaged }
    } catch {
        return { ...empty, damaged: raw }
    }
}

export const loadLearned = () => {
    const { stores, names } = read()
    return { stores, names }
}
export const loadTickets = () => read().tickets
export const loadDeleted = () => read().deleted

type Data = Omit<ReturnType<typeof read>, 'damaged'>

/** Toda escritura pasa por aquí: lo que no se cambia (también la cola de borrado) se conserva. */
function update(change: (data: Data) => Partial<Data>) {
    const { damaged, ...data } = read()
    const next = { ...data, ...change(data) }
    try {
        // Primero la copia de lo que no se pudo leer: si no cabe, no se pisa el original.
        if (damaged) localStorage.setItem(`${TICKETS_KEY}:danado`, damaged)
        localStorage.setItem(TICKETS_KEY, JSON.stringify(next))
    } catch (error) {
        const full = error instanceof DOMException && /quota/i.test(error.name)
        throw new StorageError(full ? FULL : BLOCKED)
    }
}

type NewData = Omit<SavedTicket, 'id' | 'savedAt'>

const create = (ticket: NewData, savedAt = new Date().toISOString()) =>
    ticketSchema.parse({
        ...ticket,
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        savedAt,
    })

export function saveTicket(ticket: NewData, correction: Correction): SavedTicket {
    const saved = create(ticket)
    update((data) => ({ tickets: [...data.tickets, saved], ...learn(data, correction) }))
    return saved
}

const without = (data: Data, id: string) => ({
    tickets: data.tickets.filter((t) => t.id !== id),
    deleted: [...new Set([...data.deleted, id])],
})

export const deleteTicket = (id: string) => update((data) => without(data, id))

/**
 * Corregir es quitar el viejo y agregar otro con id nuevo y la misma hora, en una sola
 * escritura. No enseña nada al aprendizaje: lo corregido aquí no es lo que leyó la cámara.
 */
export function replaceTicket(id: string, ticket: NewData): SavedTicket {
    const old = loadTickets().find((t) => t.id === id)
    if (!old) throw new StorageError('Ese ticket ya no está en este teléfono.')
    const saved = create(ticket, old.savedAt)
    update((data) => {
        const next = without(data, id)
        return { ...next, tickets: [...next.tickets, saved] }
    })
    return saved
}

/** Al salir de la cuenta: tickets y lo aprendido de ellos. */
export const forgetTickets = () => localStorage.removeItem(TICKETS_KEY)

export const forgetDeleted = (id: string) =>
    update((data) => ({ deleted: data.deleted.filter((other) => other !== id) }))

/** Al recuperar: la lista ya fundida y la cola que corresponde al token que queda. */
export const keepTickets = (tickets: SavedTicket[], deleted: string[]) =>
    update(() => ({ tickets, deleted }))
