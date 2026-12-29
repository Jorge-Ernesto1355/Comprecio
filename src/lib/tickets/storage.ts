/**
 * Único lugar que toca el almacenamiento del teléfono; después se puede cambiar por el backend.
 * Solo se guardan tienda, fecha, productos y precios: ni la foto ni el texto leído.
 */
import { z } from 'zod'
import { emptyLearned, learn, type Correction, type Learned } from './learning'

const KEY = 'comprecio:tickets:v1'

const amount = z.number().finite().nonnegative()
const itemSchema = z.object({
    name: z.string().max(120),
    quantity: amount,
    unitPrice: amount,
    regularPrice: amount.nullable(),
    total: amount,
    needsReview: z.boolean(),
})
const ticketSchema = z.object({
    id: z.string(),
    savedAt: z.string(),
    store: z.string().max(120).nullable(),
    date: z.string().nullable(),
    total: amount.nullable(),
    totalMatches: z.boolean(),
    items: z.array(itemSchema),
})
export type SavedTicket = z.infer<typeof ticketSchema>

// Cada parte se valida por separado: un ticket dañado no borra los demás ni lo aprendido.
const dataSchema = z.object({
    tickets: z.array(z.unknown()).catch([]),
    stores: z.record(z.string(), z.string()).catch({}),
    names: z.record(z.string(), z.record(z.string(), z.string())).catch({}),
})

const intactSchema = z.object({
    tickets: z.array(ticketSchema),
    stores: z.record(z.string(), z.string()),
    names: z.record(z.string(), z.record(z.string(), z.string())),
})

export class StorageError extends Error {}

const FULL =
    'No hay espacio para guardar en este navegador. Libera espacio o borra los datos de otros sitios y vuelve a tocar Guardar.'
const BLOCKED =
    'Este navegador no deja guardar datos (puede pasar en modo privado). Abre la página en una ventana normal y vuelve a intentar.'

function read(): { tickets: SavedTicket[]; learned: Learned; damaged: string | null } {
    const empty = { tickets: [], learned: emptyLearned(), damaged: null }
    let raw: string | null
    try {
        raw = localStorage.getItem(KEY)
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
        return { tickets, learned: { stores: data.stores, names: data.names }, damaged }
    } catch {
        return { ...empty, damaged: raw }
    }
}

export const loadLearned = () => read().learned
export const loadTickets = () => read().tickets

export function saveTicket(
    ticket: Omit<SavedTicket, 'id' | 'savedAt'>,
    correction: Correction,
): SavedTicket {
    const { tickets, learned, damaged } = read()
    const saved = ticketSchema.parse({
        ...ticket,
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        savedAt: new Date().toISOString(),
    })
    const { stores, names } = learn(learned, correction)
    try {
        // Primero la copia de lo que no se pudo leer: si no cabe, no se pisa el original.
        if (damaged) localStorage.setItem(`${KEY}:danado`, damaged)
        localStorage.setItem(KEY, JSON.stringify({ tickets: [...tickets, saved], stores, names }))
    } catch (error) {
        const full = error instanceof DOMException && /quota/i.test(error.name)
        throw new StorageError(full ? FULL : BLOCKED)
    }
    return saved
}
