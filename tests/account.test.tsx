/** Cuenta, moderación y reportes en pantalla, contra un servidor falso. */
import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AccountScreen } from '@/app/cuenta/account'
import { ModerationScreen } from '@/app/moderacion/moderation'
import { ReportPrice } from '@/app/productos/[id]/report'
import { deviceToken } from '@/src/lib/api'
import { loadTickets, saveTicket } from '@/src/lib/tickets/storage'

const profile = {
    username: 'ana_1',
    role: 'USER',
    createdAt: '2026-12-01T10:00:00.000Z',
    fresh: true,
    tickets: 1,
    devices: 1,
}
const remote = {
    clientId: 'r1',
    store: 'Ley',
    date: null,
    savedAt: '2026-12-01T10:00:00.000Z',
    total: 5,
    items: [],
}

type Reply = [status: number, data: unknown]
let calls: { method: string; path: string; body: unknown }[] = []
/** Responde lo que diga «MÉTODO /ruta»; lo demás, vacío. */
function serve(routes: Record<string, () => Reply>) {
    vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string, init: RequestInit = {}) => {
            const path = url.replace(/.*\/api\/v1/, '')
            const method = init.method ?? 'GET'
            calls.push({ method, path, body: init.body && JSON.parse(init.body as string) })
            const [status, data] = routes[`${method} ${path}`]?.() ?? [200, { data: {} }]
            return new Response(JSON.stringify(data), { status })
        }),
    )
}
function show(node: React.ReactNode) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}>{node}</QueryClientProvider>)
    return userEvent.setup()
}
const ok = (data: unknown = {}): Reply => [200, { data }]
const fail = (status: number, message: string): Reply => [
    status,
    { error: { statusCode: status, code: 'X', message } },
]
const called = (method: string, path: string) =>
    calls.filter((c) => c.method === method && c.path === path)
const button = (name: string | RegExp) => screen.findByRole('button', { name })

beforeEach(() => {
    localStorage.clear()
    calls = []
})
afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
})

const keep = () =>
    saveTicket(
        { store: 'Ley', date: null, total: 20, totalMatches: true, items: [] },
        { keys: [], readStore: null, store: null, names: [] },
    )

describe('mi cuenta', () => {
    it('entra, sube lo de este teléfono y trae lo de la cuenta', async () => {
        keep()
        let inside = false
        serve({
            'GET /account': () => ok(inside ? { ...profile, tickets: 2 } : null),
            'POST /account/session': () => {
                inside = true
                return ok()
            },
            'GET /tickets': () => ok([remote]),
        })
        const user = show(<AccountScreen />)
        await user.type(await screen.findByLabelText('Tu usuario'), 'ana_1')
        await user.type(screen.getByLabelText('Tu contraseña'), 'de-prueba-1')
        await user.click(await button('Entrar'))
        expect(await screen.findByRole('heading', { name: 'ana_1' })).toBeInTheDocument()
        expect(loadTickets().map((t) => t.id)).toContain('r1')
        expect(loadTickets()).toHaveLength(2)
        expect(called('POST', '/tickets')).toHaveLength(1)
    })

    it('enseña las insignias que manda el servidor y nada si no las conoce', async () => {
        const badges = [
            { id: 'primer-ticket', have: 1, need: 1, earned: true },
            { id: 'cinco-tickets', have: 3, need: 5, earned: false },
            { id: 'una-del-futuro', have: 1, need: 1, earned: true },
        ]
        serve({
            'GET /account': () => ok(profile),
            'GET /achievements': () => ok({ weeks: 2, badges }),
        })
        show(<AccountScreen />)
        const section = await screen.findByRole('region', { name: 'Tus insignias' })
        expect(within(section).getAllByRole('listitem')).toHaveLength(2)
        expect(within(section).getByText('Ganada')).toBeInTheDocument()
        expect(within(section).getByText('3 de 5')).toBeInTheDocument()
        expect(within(section).getByText('2 semanas seguidas ayudando')).toBeInTheDocument()
        cleanup()

        serve({
            'GET /account': () => ok(profile),
            'GET /achievements': () => fail(404, 'No existe'),
        })
        show(<AccountScreen />)
        expect(await screen.findByRole('heading', { name: 'ana_1' })).toBeInTheDocument()
        await waitFor(() => expect(called('GET', '/achievements')).toHaveLength(2))
        expect(screen.queryByText('Tus insignias')).not.toBeInTheDocument()
    })

    it('dice el error del servidor y no pierde lo escrito', async () => {
        serve({
            'GET /account': () => ok(null),
            'POST /account/session': () => fail(401, 'El usuario o la contraseña no son correctos'),
        })
        const user = show(<AccountScreen />)
        await user.click(await button('Entrar'))
        expect(screen.getByRole('alert')).toHaveTextContent('Escribe tu usuario')
        await user.type(screen.getByLabelText('Tu usuario'), 'ana_1')
        await user.type(screen.getByLabelText('Tu contraseña'), 'mala')
        await user.click(await button('Entrar'))
        expect(await screen.findByText(/no son correctos/)).toBeInTheDocument()
        expect(screen.getByLabelText('Tu usuario')).toHaveValue('ana_1')
    })

    it('el código de recuperación se enseña hasta decir que se guardó', async () => {
        let inside = false
        serve({
            'GET /account': () => ok(inside ? profile : null),
            'POST /account': () => {
                inside = true
                return ok({ recoveryCode: 'AB-CD' })
            },
            'GET /tickets': () => ok([]),
        })
        const user = show(<AccountScreen />)
        await user.click(await button('Crear una cuenta'))
        await user.type(screen.getByLabelText('Inventa un usuario'), 'ana_1')
        await user.type(screen.getByLabelText(/contraseña nueva/), 'de-prueba-1')
        await user.click(await button('Crear cuenta'))
        expect(await screen.findByText('AB-CD')).toBeInTheDocument()
        await waitFor(() => expect(called('GET', '/account').length).toBeGreaterThan(1))
        expect(screen.getByText('AB-CD')).toBeInTheDocument()
        await user.click(await button('Ya lo guardé'))
        expect(await screen.findByRole('heading', { name: 'ana_1' })).toBeInTheDocument()
        expect(screen.queryByText('AB-CD')).not.toBeInTheDocument()
    })

    it('al salir quita los tickets y cambia de identidad', async () => {
        keep()
        const before = deviceToken()
        let inside = true
        serve({
            'GET /account': () => ok(inside ? profile : null),
            'DELETE /account/session': () => {
                inside = false
                return ok()
            },
        })
        const user = show(<AccountScreen />)
        await user.click(await button('Salir de la cuenta'))
        await user.click(await button('Sí, salir'))
        expect(await screen.findByText('Saliste de tu cuenta.')).toBeInTheDocument()
        expect(called('POST', '/tickets')).toHaveLength(1)
        expect(loadTickets()).toEqual([])
        expect(deviceToken()).not.toBe(before)
        expect(await button('Entrar')).toBeInTheDocument()
    })

    it('no sale si quedan tickets sin subir', async () => {
        keep()
        const before = deviceToken()
        serve({
            'GET /account': () => ok(profile),
            'POST /tickets': () => fail(401, 'no'),
        })
        const user = show(<AccountScreen />)
        await user.click(await button('Salir de la cuenta'))
        await user.click(await button('Sí, salir'))
        expect(await screen.findByText(/cambios sin subir/)).toBeInTheDocument()
        expect(called('DELETE', '/account/session')).toEqual([])
        expect(loadTickets()).toHaveLength(1)
        expect(deviceToken()).toBe(before)
    })

    it('un moderador con la sesión vencida entra otra vez; un usuario no ve moderación', async () => {
        serve({ 'GET /account': () => ok(profile) })
        show(<AccountScreen />)
        await screen.findByRole('heading', { name: 'ana_1' })
        expect(screen.queryByText('Moderación')).not.toBeInTheDocument()
        cleanup()
        serve({ 'GET /account': () => ok({ ...profile, role: 'MODERATOR', fresh: false }) })
        show(<AccountScreen />)
        expect(await screen.findByText(/escribe otra vez tu contraseña/)).toBeInTheDocument()
        expect(screen.queryByRole('link', { name: /Revisar reportes/ })).not.toBeInTheDocument()
    })
})

const report = {
    productId: 'p1',
    product: 'ARROZ SOS 900G',
    storeKey: 'soriana',
    store: 'Soriana',
    price: 20,
    reasons: ['precio'],
    people: 2,
    uploads: 1,
    since: '2026-12-10T10:00:00.000Z',
}
const as = (role: string, extra = {}) => ({
    'GET /account': () => ok({ ...profile, role, ...extra }),
})

describe('moderación', () => {
    it.each([
        ['sin cuenta', { 'GET /account': () => ok(null) }, 'Entra a tu cuenta'],
        ['usuario', as('USER'), 'Tu cuenta no puede moderar'],
        ['sesión vencida', as('ADMIN', { fresh: false }), 'Tu sesión venció'],
    ])('%s: no enseña nada', async (_, routes, title) => {
        serve(routes)
        show(<ModerationScreen />)
        expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
        expect(called('GET', '/moderation/reports')).toEqual([])
    })

    it('oculta un precio y no ofrece lo que solo puede un administrador', async () => {
        let list = [report]
        serve({
            ...as('MODERATOR'),
            'GET /moderation/reports': () => ok(list),
            'POST /moderation/actions': () => {
                list = []
                return ok({ id: 'a' })
            },
        })
        const user = show(<ModerationScreen />)
        await user.click(await button('Ocultar este precio'))
        expect(await screen.findByText('No hay reportes por revisar')).toBeInTheDocument()
        expect(called('POST', '/moderation/actions')[0].body).toEqual({
            kind: 'hide-price',
            productId: 'p1',
            storeKey: 'soriana',
            price: 20,
        })
        expect(screen.queryByRole('button', { name: 'Cuentas' })).not.toBeInTheDocument()
    })

    it('ignorar a alguien es de administrador y pide confirmar', async () => {
        serve({ ...as('MODERATOR'), 'GET /moderation/reports': () => ok([report]) })
        show(<ModerationScreen />)
        await button('Ocultar este precio')
        expect(screen.queryByRole('button', { name: /Ignorar/ })).not.toBeInTheDocument()
        cleanup()
        serve({ ...as('ADMIN'), 'GET /moderation/reports': () => ok([report]) })
        const user = show(<ModerationScreen />)
        await user.click(await button('Ignorar a quien lo subió'))
        expect(called('POST', '/moderation/actions')).toEqual([])
        await user.click(await button(/^Sí, ignorar/))
        await waitFor(() => expect(called('POST', '/moderation/actions')).toHaveLength(1))
    })

    it('deshace desde el historial y cambia permisos', async () => {
        const createdAt = '2026-12-10T10:00:00.000Z'
        const action = {
            id: 'a1',
            moderator: 'jefa',
            kind: 'hide-price',
            product: 'ARROZ',
            detail: 'Ley',
            price: 20,
            createdAt,
            undone: false,
        }
        serve({
            ...as('ADMIN'),
            'GET /moderation/reports': () => ok([]),
            'GET /moderation/actions': () => ok([action]),
            'GET /moderation/accounts?q=': () =>
                ok([
                    { username: 'beto', role: 'USER', createdAt, blocked: false },
                    { username: 'ana_1', role: 'ADMIN', createdAt, blocked: false },
                ]),
        })
        const user = show(<ModerationScreen />)
        await user.click(await button('Historial'))
        await user.click(await button('Deshacer'))
        await waitFor(() => expect(called('POST', '/moderation/actions/a1/undo')).toHaveLength(1))
        await user.click(await button('Cuentas'))
        const beto = (await screen.findByText('beto')).closest('li')!
        const me = screen.getByText(/ana_1/).closest('li')!
        // Su propia cuenta no se toca.
        expect(within(me).queryByRole('button')).not.toBeInTheDocument()
        await user.selectOptions(within(beto).getByLabelText('Permiso'), 'MODERATOR')
        await user.click(within(beto).getByRole('button', { name: 'Cambiar a moderador' }))
        await waitFor(() =>
            expect(called('PATCH', '/moderation/accounts/beto')[0]?.body).toEqual({
                role: 'MODERATOR',
            }),
        )
    })
})

describe('reportar un precio', () => {
    it('manda el motivo una vez y da las gracias', async () => {
        serve({})
        const user = show(<ReportPrice productId="p1" store="Ley" price={20} />)
        await user.click(await button('Reportar el precio de Ley'))
        await user.click(await button('El precio está mal'))
        expect(await screen.findByText(/Una persona lo va a revisar/)).toBeInTheDocument()
        expect(called('POST', '/reports').map((c) => c.body)).toEqual([
            { productId: 'p1', store: 'Ley', price: 20, reason: 'precio' },
        ])
    })

    it('si no se pudo, lo dice', async () => {
        serve({ 'POST /reports': () => fail(404, 'Ese precio ya cambió') })
        const user = show(<ReportPrice productId="p1" store="Ley" price={20} />)
        await user.click(await button('Reportar el precio de Ley'))
        await user.click(await button('El precio está mal'))
        expect(await screen.findByRole('alert')).toHaveTextContent('Ese precio ya cambió')
    })
})
