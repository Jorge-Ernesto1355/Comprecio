'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useState } from 'react'
import {
    changeAccount,
    dropWord,
    explain,
    getAccounts,
    getActions,
    getProfile,
    getReadings,
    getReports,
    getWords,
    moderate,
    REASONS,
    ROLES,
    undoAction,
    type AccountRow,
    type ActionKind,
    type PastAction,
    type Profile,
    type Report,
    type Role,
} from '@/src/lib/account'
import { ApiError } from '@/src/lib/api'
import { longDate, money, readable } from '../_home/format'
import { Waiting } from '../_home/screen'
import { card, heading, main, outline } from '../_home/ui'
import { Field } from '../tickets/escanear/ui'

const people = (n: number) => `${n} ${n === 1 ? 'persona' : 'personas'}`
const day = (iso: string) => longDate(iso.slice(0, 10))

/** Ejecuta algo, dice qué pasó y vuelve a pedir las listas. */
function useAct() {
    const client = useQueryClient()
    const [message, setMessage] = useState('')
    const [busy, setBusy] = useState(false)
    async function act(run: () => Promise<unknown>, done: string) {
        if (busy) return
        setBusy(true)
        setMessage('')
        try {
            await run()
            setMessage(done)
        } catch (error) {
            setMessage(explain(error))
        } finally {
            setBusy(false)
            await client.invalidateQueries()
        }
    }
    return { act, busy, message }
}

export function ModerationScreen() {
    const profile = useQuery({ queryKey: ['account'], queryFn: ({ signal }) => getProfile(signal) })
    if (profile.data === undefined) return <Waiting query={profile} />
    // El servidor decide en cada petición; aquí solo se evita enseñar una pantalla vacía.
    if (!profile.data || profile.data.role === 'USER')
        return (
            <NoAccess
                title={profile.data ? 'Tu cuenta no puede moderar' : 'Entra a tu cuenta'}
                action={profile.data ? 'Volver a mi cuenta' : 'Entrar'}
            />
        )
    if (!profile.data.fresh)
        return <NoAccess title="Tu sesión venció" action="Escribir mi contraseña" />
    return <Moderation profile={profile.data} />
}

function NoAccess({ title, action }: { title: string; action: string }) {
    return (
        <section role="alert" className={`${card} mt-auto flex flex-col gap-3 p-5 text-center`}>
            <h2 className={heading}>{title}</h2>
            <Link href="/cuenta" className={main}>
                {action}
            </Link>
        </section>
    )
}

type Tab = 'reports' | 'readings' | 'words' | 'log' | 'accounts'

function Moderation({ profile }: { profile: Profile }) {
    const [tab, setTab] = useState<Tab>('reports')
    const tabs: [Tab, string][] = [
        ['reports', 'Reportes'],
        ['readings', 'Lecturas'],
        ['words', 'Nombres'],
        ['log', 'Historial'],
        ...(profile.role === 'ADMIN' ? [['accounts', 'Cuentas'] as [Tab, string]] : []),
    ]
    return (
        <>
            <div role="group" aria-label="Qué ver" className="flex flex-wrap gap-2">
                {tabs.map(([value, label]) => (
                    <button
                        key={value}
                        type="button"
                        aria-pressed={tab === value}
                        className={`${outline} flex-auto aria-pressed:border-primary aria-pressed:bg-primary-soft`}
                        onClick={() => setTab(value)}
                    >
                        {label}
                    </button>
                ))}
            </div>
            {tab === 'reports' && <Reports admin={profile.role === 'ADMIN'} />}
            {tab === 'readings' && <Readings />}
            {tab === 'words' && <Words />}
            {tab === 'log' && <Log admin={profile.role === 'ADMIN'} />}
            {tab === 'accounts' && <Accounts me={profile.username} />}
        </>
    )
}

/** Permiso retirado o sesión vencida mientras la pantalla estaba abierta. */
const denied = (error: unknown) =>
    error instanceof ApiError && (error.status === 401 || error.status === 403)

function Reports({ admin }: { admin: boolean }) {
    const query = useQuery({ queryKey: ['reports'], queryFn: ({ signal }) => getReports(signal) })
    const { act, busy, message } = useAct()
    if (denied(query.error)) return <NoAccess title={explain(query.error)} action="Mi cuenta" />
    if (!query.data) return <Waiting query={query} />
    return (
        <section aria-labelledby="reportes" className="flex flex-col gap-3">
            <h2 id="reportes" className={heading}>
                {query.data.length ? 'Precios reportados' : 'No hay reportes por revisar'}
            </h2>
            <p role="status" className={message ? '' : 'sr-only'}>
                {message}
            </p>
            <ul className="flex flex-col gap-3">
                {query.data.map((report) => (
                    <ReportCard
                        key={`${report.productId}|${report.storeKey}|${report.price}`}
                        report={report}
                        admin={admin}
                        busy={busy}
                        onAct={(kind, done) => void act(() => moderate(kind, report), done)}
                    />
                ))}
            </ul>
        </section>
    )
}

const CHOICES: { kind: ActionKind; label: string; done: string; ask?: string; admin?: boolean }[] =
    [
        { kind: 'hide-price', label: 'Ocultar este precio', done: 'Precio oculto.' },
        { kind: 'dismiss', label: 'El precio está bien', done: 'Reporte cerrado.' },
        {
            kind: 'hide-product',
            label: 'Ocultar el producto',
            done: 'Producto oculto.',
            ask: 'El producto dejará de aparecer en toda la app.',
        },
        {
            kind: 'mute-source',
            label: 'Ignorar a quien lo subió',
            done: 'Ya no contamos sus precios.',
            ask: 'Ningún precio de quien subió esto contará, ni los de antes ni los nuevos.',
            admin: true,
        },
    ]

function ReportCard({
    report,
    admin,
    busy,
    onAct,
}: {
    report: Report
    admin: boolean
    busy: boolean
    onAct: (kind: ActionKind, done: string) => void
}) {
    const [asking, setAsking] = useState<ActionKind | null>(null)
    return (
        <li className={`${card} flex flex-col gap-2 p-4`}>
            <Link
                href={`/productos/${encodeURIComponent(report.productId)}`}
                className="flex min-h-11 items-center font-semibold text-primary-deep underline underline-offset-4"
            >
                {readable(report.product)}
            </Link>
            <p className="flex flex-wrap justify-between gap-x-4 text-xl font-bold">
                <span className="min-w-0">{report.store}</span>
                <span>{money(report.price)}</span>
            </p>
            <p>
                {report.reasons
                    .map((reason) => REASONS[reason as keyof typeof REASONS] ?? reason)
                    .join(' · ')}
            </p>
            <p className="text-[0.9375rem] text-muted">
                Lo {report.people === 1 ? 'reportó' : 'reportaron'} {people(report.people)}. Lo{' '}
                {report.uploads === 1 ? 'subió' : 'subieron'} {people(report.uploads)}. Desde el{' '}
                {day(report.since)}.
            </p>
            {CHOICES.filter((choice) => admin || !choice.admin).map((choice) =>
                asking === choice.kind ? (
                    <div
                        key={choice.kind}
                        className="enter flex flex-col gap-2 rounded-xl border-2 border-danger p-3"
                    >
                        <p role="alert">{choice.ask} Se puede deshacer en el historial.</p>
                        <button
                            type="button"
                            aria-disabled={busy}
                            className={`${outline} text-danger`}
                            onClick={() => onAct(choice.kind, choice.done)}
                        >
                            Sí, {choice.label.toLowerCase()}
                        </button>
                        <button
                            type="button"
                            autoFocus
                            className={outline}
                            onClick={() => setAsking(null)}
                        >
                            No
                        </button>
                    </div>
                ) : (
                    <button
                        key={choice.kind}
                        type="button"
                        aria-disabled={busy}
                        className={outline}
                        onClick={() =>
                            choice.ask ? setAsking(choice.kind) : onAct(choice.kind, choice.done)
                        }
                    >
                        {choice.label}
                    </button>
                ),
            )}
        </li>
    )
}

/** Qué tan seguido cuadran solos los tickets de cada tienda. */
function Readings() {
    const query = useQuery({ queryKey: ['readings'], queryFn: ({ signal }) => getReadings(signal) })
    if (denied(query.error)) return <NoAccess title={explain(query.error)} action="Mi cuenta" />
    if (!query.data) return <Waiting query={query} />
    return (
        <section aria-labelledby="lecturas" className="flex flex-col gap-3">
            <h2 id="lecturas" className={heading}>
                {query.data.length ? 'Tickets que cuadran solos' : 'Todavía no hay lecturas'}
            </h2>
            <p className="text-[0.9375rem] text-muted">
                Últimas 2 semanas contra los 3 meses anteriores. Con menos de 20 tickets no
                avisamos.
            </p>
            <ul className="flex flex-col gap-3">
                {query.data.map(({ store, tickets, current, usual, dropped }) => (
                    <li
                        key={store}
                        className={`${card} p-4 ${dropped ? 'border-2 border-danger' : ''}`}
                    >
                        <p className="font-semibold">{store}</p>
                        <p>
                            {current === null
                                ? 'Sin tickets recientes'
                                : `Ahora cuadra el ${current} %`}
                            {usual !== null && ` · antes el ${usual} %`}
                        </p>
                        <p className="text-[0.9375rem] text-muted">
                            {tickets} {tickets === 1 ? 'ticket reciente' : 'tickets recientes'}
                        </p>
                        {dropped && (
                            <p role="alert" className="mt-1 font-semibold text-danger">
                                Bajó mucho: quizá la tienda cambió su ticket.
                            </p>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    )
}

/** Lo que la app aprendió de las correcciones de varias personas. */
function Words() {
    const query = useQuery({ queryKey: ['words'], queryFn: ({ signal }) => getWords(signal) })
    const { act, busy, message } = useAct()
    if (denied(query.error)) return <NoAccess title={explain(query.error)} action="Mi cuenta" />
    if (!query.data) return <Waiting query={query} />
    return (
        <section aria-labelledby="nombres" className="flex flex-col gap-3">
            <h2 id="nombres" className={heading}>
                {query.data.length ? 'Nombres aprendidos' : 'Todavía no se ha aprendido ninguno'}
            </h2>
            <p role="status" className={message ? '' : 'sr-only'}>
                {message}
            </p>
            <ul className="flex flex-col gap-3">
                {query.data.map((word) => (
                    <li
                        key={`${word.storeKey}|${word.read}|${word.name}`}
                        className={`${card} flex flex-col gap-1 p-4`}
                    >
                        <p className="font-semibold [overflow-wrap:anywhere]">{word.name}</p>
                        <p className="[overflow-wrap:anywhere]">La cámara lee «{word.read}»</p>
                        <p className="text-[0.9375rem] text-muted">
                            {word.storeKey} · lo corrigieron {people(word.people)}
                        </p>
                        <button
                            type="button"
                            aria-disabled={busy}
                            className={`${outline} mt-1`}
                            onClick={() =>
                                void act(
                                    () => dropWord(word),
                                    'Ya no se propone. Se puede deshacer en el historial.',
                                )
                            }
                        >
                            Dejar de usarlo
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    )
}

const KINDS: Record<string, string> = {
    'drop-word': 'Quitó un nombre aprendido',
    'hide-price': 'Ocultó un precio',
    'hide-product': 'Ocultó un producto',
    'mute-source': 'Ignoró a quien subió un precio',
    dismiss: 'Cerró un reporte',
    role: 'Cambió un permiso',
    block: 'Bloqueó una cuenta',
    unblock: 'Desbloqueó una cuenta',
}

/** Los cambios de cuentas se deshacen desde la lista de cuentas. */
const canUndo = ({ kind, undone }: PastAction, admin: boolean) =>
    !undone &&
    (kind === 'drop-word' ||
        CHOICES.some((choice) => choice.kind === kind && (admin || !choice.admin)))

function Log({ admin }: { admin: boolean }) {
    const query = useQuery({ queryKey: ['actions'], queryFn: ({ signal }) => getActions(signal) })
    const { act, busy, message } = useAct()
    if (denied(query.error)) return <NoAccess title={explain(query.error)} action="Mi cuenta" />
    if (!query.data) return <Waiting query={query} />
    return (
        <section aria-labelledby="historial" className="flex flex-col gap-3">
            <h2 id="historial" className={heading}>
                {query.data.length ? 'Lo que se ha hecho' : 'Todavía no hay nada'}
            </h2>
            <p role="status" className={message ? '' : 'sr-only'}>
                {message}
            </p>
            <ul className="flex flex-col gap-3">
                {query.data.map((action) => (
                    <li key={action.id} className={`${card} flex flex-col gap-1 p-4`}>
                        <p className="font-semibold">{KINDS[action.kind] ?? action.kind}</p>
                        <p>
                            {[
                                action.product && readable(action.product),
                                action.detail,
                                action.price !== null && money(action.price),
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                        <p className="text-[0.9375rem] text-muted">
                            {action.moderator} · {day(action.createdAt)}
                            {action.undone && ' · Deshecho'}
                        </p>
                        {canUndo(action, admin) && (
                            <button
                                type="button"
                                aria-disabled={busy}
                                className={`${outline} mt-1`}
                                onClick={() =>
                                    void act(() => undoAction(action.id), 'Quedó como antes.')
                                }
                            >
                                Deshacer
                            </button>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    )
}

const ROLE_NAMES: Record<Role, string> = {
    USER: 'Usuario',
    MODERATOR: 'Moderador',
    ADMIN: 'Administrador',
}

function Accounts({ me }: { me: string }) {
    const [text, setText] = useState('')
    const [search, setSearch] = useState('')
    const query = useQuery({
        queryKey: ['accounts', search],
        queryFn: ({ signal }) => getAccounts(search, signal),
    })
    const { act, busy, message } = useAct()
    if (denied(query.error)) return <NoAccess title={explain(query.error)} action="Mi cuenta" />
    return (
        <section aria-labelledby="cuentas" className="flex flex-col gap-3">
            <h2 id="cuentas" className={heading}>
                Cuentas
            </h2>
            <form
                className="flex flex-col gap-2"
                onSubmit={(event) => {
                    event.preventDefault()
                    // Lo que no puede ser parte de un usuario no se busca.
                    setSearch(text.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                }}
            >
                <Field
                    id="buscar-cuenta"
                    label="Buscar por usuario"
                    autoCapitalize="none"
                    maxLength={20}
                    value={text}
                    onChange={setText}
                />
                <button type="submit" className={outline}>
                    Buscar
                </button>
            </form>
            <p role="status" className={message ? '' : 'sr-only'}>
                {message}
            </p>
            {!query.data ? (
                <Waiting query={query} />
            ) : query.data.length ? (
                <ul className="flex flex-col gap-3">
                    {query.data.map((account) => (
                        <AccountCard
                            key={account.username}
                            account={account}
                            own={account.username === me}
                            busy={busy}
                            onChange={(change) =>
                                void act(
                                    () => changeAccount(account.username, change),
                                    `Listo: ${account.username}.`,
                                )
                            }
                        />
                    ))}
                </ul>
            ) : (
                <p>Nadie tiene ese usuario.</p>
            )}
        </section>
    )
}

function AccountCard({
    account,
    own,
    busy,
    onChange,
}: {
    account: AccountRow
    own: boolean
    busy: boolean
    onChange: (change: { role: Role } | { blocked: boolean }) => void
}) {
    const [role, setRole] = useState(account.role)
    return (
        <li className={`${card} flex flex-col gap-2 p-4`}>
            <p className="font-semibold [overflow-wrap:anywhere]">
                {account.username}
                {own && ' (tú)'}
            </p>
            <p className="text-[0.9375rem] text-muted">
                {ROLE_NAMES[account.role]} · desde el {day(account.createdAt)}
                {account.blocked && ' · Bloqueada'}
            </p>
            {!own && (
                <>
                    <label className="flex flex-col gap-1 text-sm text-muted">
                        Permiso
                        <select
                            value={role}
                            onChange={(event) => setRole(event.target.value as Role)}
                            className="min-h-12 rounded-lg border border-edge bg-surface px-2 text-base text-foreground focus-visible:outline-2 focus-visible:outline-primary"
                        >
                            {ROLES.map((value) => (
                                <option key={value} value={value}>
                                    {ROLE_NAMES[value]}
                                </option>
                            ))}
                        </select>
                    </label>
                    {role !== account.role && (
                        <button
                            type="button"
                            aria-disabled={busy}
                            className={main}
                            onClick={() => onChange({ role })}
                        >
                            Cambiar a {ROLE_NAMES[role].toLowerCase()}
                        </button>
                    )}
                    <button
                        type="button"
                        aria-disabled={busy}
                        className={`${outline} ${account.blocked ? '' : 'text-danger'}`}
                        onClick={() => onChange({ blocked: !account.blocked })}
                    >
                        {account.blocked ? 'Desbloquear' : 'Bloquear cuenta'}
                    </button>
                </>
            )}
        </li>
    )
}
