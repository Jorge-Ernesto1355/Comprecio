/** La cuenta es opcional: junta los tickets de varios teléfonos. El token del teléfono es la sesión. */
import * as z from 'zod/mini'
import { ApiError, deviceToken, forgetToken, request } from './api'
import { saveCity } from './city'
import { LIST_KEY } from './list'
import { forgetPhotos } from './product-photo'
import { forgetSearches } from './searches'
import { forgetPending } from './tickets/pending'
import { recoverTickets } from './tickets/recover'
import { forgetTickets, loadDeleted } from './tickets/storage'
import { forgetMarks, syncIdle, syncTickets, ticketStatus } from './tickets/sync'

export const ROLES = ['USER', 'MODERATOR', 'ADMIN'] as const
export type Role = (typeof ROLES)[number]

const send = (method: string, path: string, body?: object) =>
    request(path, {
        method,
        headers: {
            'x-device-token': deviceToken(),
            ...(body && { 'content-type': 'application/json' }),
        },
        ...(body && { body: JSON.stringify(body) }),
    })
const read = (path: string, signal: AbortSignal) =>
    request(path, { signal, headers: { 'x-device-token': deviceToken() } })

const profile = z.object({
    username: z.string(),
    role: z.enum(ROLES),
    createdAt: z.string(),
    /** Si no, para moderar hay que volver a escribir la contraseña. */
    fresh: z.boolean(),
    tickets: z.number(),
    devices: z.number(),
})
export type Profile = z.infer<typeof profile>

const achievements = z.object({
    data: z.object({
        /** Semanas seguidas con un ticket que cuadra. */
        weeks: z.number(),
        badges: z.array(
            z.object({ id: z.string(), have: z.number(), need: z.number(), earned: z.boolean() }),
        ),
    }),
})

const recovery = z.object({ data: z.object({ recoveryCode: z.string() }) })

/** null si no se ha entrado a una cuenta. */
export const getProfile = async (signal: AbortSignal) =>
    z.object({ data: z.nullable(profile) }).parse(await read('/account', signal)).data

export const getAchievements = async (signal: AbortSignal) =>
    achievements.parse(await read('/achievements', signal)).data

/** Devuelve el código de recuperación: solo se enseña esta vez. */
export const signUp = async (username: string, password: string) =>
    recovery.parse(await send('POST', '/account', { username, password })).data.recoveryCode

export const signIn = (username: string, password: string) =>
    send('POST', '/account/session', { username, password })

export const recoverAccount = async (username: string, code: string, password: string) =>
    recovery.parse(await send('POST', '/account/recover', { username, code, password })).data
        .recoveryCode

export const changePassword = (current: string, next: string) =>
    send('POST', '/account/password', { current, next })

/** Trae a este teléfono los tickets de la cuenta, sin quitar los que ya tiene. */
export const bringTickets = () => recoverTickets(deviceToken())

/** Hay tickets o borrados que el servidor todavía no recibe. */
export class PendingError extends Error {}

/** El teléfono queda como nuevo; los tickets de la cuenta siguen en el servidor. */
async function leaveDevice() {
    localStorage.removeItem(LIST_KEY)
    saveCity('')
    forgetSearches()
    await Promise.all([forgetPending(), forgetPhotos()])
    forgetTickets()
    forgetMarks()
    forgetToken()
}

export async function signOut() {
    await syncTickets()
    await syncIdle()
    if (ticketStatus().pending || loadDeleted().length) throw new PendingError()
    await send('DELETE', '/account/session')
    await leaveDevice()
}

export async function removeAccount(password: string) {
    // Nada debe estar subiendo: crearía otra vez lo que se borra.
    await syncIdle()
    await send('POST', '/account/remove', { password })
    await leaveDevice()
}

/** Lo que dice el servidor, si lo dice para la persona. */
export function explain(error: unknown) {
    if (error instanceof ApiError && error.detail && error.status < 500) return error.detail
    return 'No pudimos conectar con Comprecio. Revisa tu conexión y vuelve a intentar.'
}

// --- Reportes y moderación

export const REASONS = {
    precio: 'El precio está mal',
    producto: 'Es otro producto',
    vencida: 'La oferta ya terminó',
    ofensivo: 'El nombre es ofensivo',
} as const
export type ReportReason = keyof typeof REASONS

export const reportPrice = (report: {
    productId: string
    store: string
    price: number
    reason: ReportReason
}) => send('POST', '/reports', report)

const reports = z.array(
    z.object({
        productId: z.string(),
        product: z.string(),
        storeKey: z.string(),
        store: z.string(),
        price: z.number(),
        reasons: z.array(z.string()),
        people: z.number(),
        uploads: z.number(),
        since: z.string(),
    }),
)
export type Report = z.infer<typeof reports>[number]

const actions = z.array(
    z.object({
        id: z.string(),
        moderator: z.string(),
        kind: z.string(),
        product: z.nullable(z.string()),
        detail: z.nullable(z.string()),
        price: z.nullable(z.number()),
        createdAt: z.string(),
        undone: z.boolean(),
    }),
)
export type PastAction = z.infer<typeof actions>[number]

const accounts = z.array(
    z.object({
        username: z.string(),
        role: z.enum(ROLES),
        createdAt: z.string(),
        blocked: z.boolean(),
    }),
)
export type AccountRow = z.infer<typeof accounts>[number]

export const getReports = async (signal: AbortSignal) =>
    z.object({ data: reports }).parse(await read('/moderation/reports', signal)).data
export const getActions = async (signal: AbortSignal) =>
    z.object({ data: actions }).parse(await read('/moderation/actions', signal)).data
export const getAccounts = async (query: string, signal: AbortSignal) =>
    z
        .object({ data: accounts })
        .parse(await read(`/moderation/accounts?q=${encodeURIComponent(query)}`, signal)).data

const readings = z.array(
    z.object({
        store: z.string(),
        tickets: z.number(),
        current: z.nullable(z.number()),
        usual: z.nullable(z.number()),
        dropped: z.boolean(),
    }),
)
const words = z.array(
    z.object({
        storeKey: z.string(),
        read: z.string(),
        name: z.string(),
        people: z.number(),
    }),
)
export type Word = z.infer<typeof words>[number]

export const getReadings = async (signal: AbortSignal) =>
    z.object({ data: readings }).parse(await read('/moderation/readings', signal)).data
export const getWords = async (signal: AbortSignal) =>
    z.object({ data: words }).parse(await read('/moderation/words', signal)).data
export const dropWord = ({ storeKey, read, name }: Word) =>
    send('POST', '/moderation/words/drop', { storeKey, read, name })

export type ActionKind = 'hide-price' | 'hide-product' | 'mute-source' | 'dismiss'
export const moderate = (kind: ActionKind, { productId, storeKey, price }: Report) =>
    send('POST', '/moderation/actions', { kind, productId, storeKey, price })
export const undoAction = (id: string) =>
    send('POST', `/moderation/actions/${encodeURIComponent(id)}/undo`)
export const changeAccount = (username: string, change: { role: Role } | { blocked: boolean }) =>
    send('PATCH', `/moderation/accounts/${encodeURIComponent(username)}`, change)
