'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, LogOut, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import {
    bringTickets,
    changePassword,
    explain,
    getProfile,
    PendingError,
    recoverAccount,
    removeAccount,
    signIn,
    signOut,
    signUp,
    type Profile,
} from '@/src/lib/account'
import { loadTickets } from '@/src/lib/tickets/storage'
import { syncTickets, ticketStatus } from '@/src/lib/tickets/sync'
import { longDate } from '../_home/format'
import { Waiting } from '../_home/screen'
import { card, heading, main, outline } from '../_home/ui'
import { Field, tertiary } from '../tickets/escanear/ui'

const ROLE_NAMES = { USER: 'Usuario', MODERATOR: 'Moderador', ADMIN: 'Administrador' }

export function AccountScreen() {
    const client = useQueryClient()
    const query = useQuery({ queryKey: ['account'], queryFn: ({ signal }) => getProfile(signal) })
    // Solo se enseña una vez: manda sobre todo lo demás hasta que la persona diga que lo guardó.
    const [code, setCode] = useState<string | null>(null)
    const [notice, setNotice] = useState('')

    async function entered(next: { code?: string; notice: string }) {
        setCode(next.code ?? null)
        setNotice(next.notice)
        // Lo que ya tenía este teléfono se suma a la cuenta, y lo de la cuenta baja aquí.
        await syncTickets()
        await bringTickets().catch(() => 0)
        await client.invalidateQueries()
    }

    if (code) return <RecoveryCode code={code} onDone={() => setCode(null)} />
    if (query.data === undefined) return <Waiting query={query} />
    return (
        <>
            {notice && (
                <p
                    role="status"
                    className="enter rounded-xl border-2 border-success bg-surface p-3 text-center font-semibold"
                >
                    {notice}
                </p>
            )}
            {query.data ? (
                <ProfileCards
                    profile={query.data}
                    onEntered={entered}
                    onLeft={(text) => {
                        // Nada de la cuenta se queda en la memoria de la página.
                        client.clear()
                        setNotice(text)
                        void query.refetch()
                    }}
                />
            ) : (
                <SignedOut onEntered={entered} />
            )}
        </>
    )
}

/** Un formulario corto: junta los campos, espera la respuesta y enseña el error. */
function Form({
    fields,
    action,
    danger,
    onSubmit,
}: {
    fields: (React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string })[]
    action: string
    danger?: boolean
    onSubmit: (values: string[]) => Promise<void>
}) {
    const [values, setValues] = useState(() => fields.map(() => ''))
    const [error, setError] = useState('')
    /** El campo que falta, con su aviso junto a él. */
    const [missing, setMissing] = useState('')
    const [busy, setBusy] = useState(false)

    async function submit(event: React.FormEvent) {
        event.preventDefault()
        if (busy) return
        const empty = fields.find((_, i) => !values[i].trim())
        setMissing(empty?.id ?? '')
        if (empty) {
            setError('')
            return document.getElementById(empty.id)?.focus()
        }
        setBusy(true)
        setError('')
        try {
            await onSubmit(values)
        } catch (cause) {
            setError(
                cause instanceof PendingError
                    ? 'Todavía hay cambios sin subir. Conéctate a internet y vuelve a intentar.'
                    : explain(cause),
            )
        } finally {
            setBusy(false)
        }
    }

    return (
        <form noValidate onSubmit={submit} className="flex flex-col gap-3">
            {fields.map(({ id, label, ...props }, i) => (
                <Field
                    key={id}
                    id={id}
                    label={label}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint={i === fields.length - 1 ? 'go' : 'next'}
                    error={missing === id ? `Escribe ${label.toLowerCase()}.` : undefined}
                    {...props}
                    value={values[i]}
                    onChange={(value) => {
                        setValues(values.map((old, j) => (j === i ? value : old)))
                        if (missing === id) setMissing('')
                    }}
                />
            ))}
            {error && (
                <p role="alert" className="rounded-xl border-2 border-danger p-3">
                    {error}
                </p>
            )}
            <button
                type="submit"
                aria-disabled={busy}
                className={`${danger ? `${outline} text-danger` : main} aria-disabled:cursor-wait aria-disabled:opacity-80`}
            >
                {busy ? 'Espera un momento…' : action}
            </button>
        </form>
    )
}

const username = { id: 'usuario', label: 'Tu usuario', autoComplete: 'username', maxLength: 20 }
const current = {
    id: 'clave',
    label: 'Tu contraseña',
    type: 'password',
    autoComplete: 'current-password',
}
const fresh = {
    id: 'clave-nueva',
    label: 'Una contraseña nueva (8 caracteres o más)',
    type: 'password',
    autoComplete: 'new-password',
}

type Entered = (next: { code?: string; notice: string }) => Promise<void>

function SignedOut({ onEntered }: { onEntered: Entered }) {
    const [mode, setMode] = useState<'in' | 'up' | 'lost'>('in')
    const titles = {
        in: 'Entra a tu cuenta',
        up: 'Crea tu cuenta',
        lost: 'Recupera tu cuenta',
    }
    return (
        <>
            <section aria-labelledby="entrar" className={`${card} mt-auto flex flex-col gap-3 p-4`}>
                <h2 id="entrar" className={heading}>
                    {titles[mode]}
                </h2>
                {mode === 'in' && (
                    <Form
                        key="in"
                        fields={[username, current]}
                        action="Entrar"
                        onSubmit={async ([name, password]) => {
                            await signIn(name, password)
                            await onEntered({ notice: 'Ya entraste. Tus tickets están juntos.' })
                        }}
                    />
                )}
                {mode === 'up' && (
                    <>
                        <p>No pedimos correo ni teléfono. No uses tu nombre completo.</p>
                        <Form
                            key="up"
                            fields={[{ ...username, label: 'Inventa un usuario' }, fresh]}
                            action="Crear cuenta"
                            onSubmit={async ([name, password]) => {
                                const code = await signUp(name, password)
                                await onEntered({ code, notice: 'Tu cuenta está lista.' })
                            }}
                        />
                    </>
                )}
                {mode === 'lost' && (
                    <>
                        <p>Usa el código que guardaste al crear tu cuenta.</p>
                        <Form
                            key="lost"
                            fields={[
                                username,
                                {
                                    id: 'codigo',
                                    label: 'Tu código de recuperación',
                                    autoComplete: 'off',
                                },
                                fresh,
                            ]}
                            action="Recuperar cuenta"
                            onSubmit={async ([name, code, password]) => {
                                const next = await recoverAccount(name, code, password)
                                await onEntered({ code: next, notice: 'Recuperaste tu cuenta.' })
                            }}
                        />
                    </>
                )}
                {mode !== 'in' && (
                    <button type="button" className={tertiary} onClick={() => setMode('in')}>
                        Ya tengo cuenta
                    </button>
                )}
                {mode === 'in' && (
                    <>
                        <button type="button" className={outline} onClick={() => setMode('up')}>
                            Crear una cuenta
                        </button>
                        <button type="button" className={tertiary} onClick={() => setMode('lost')}>
                            Olvidé mi contraseña
                        </button>
                    </>
                )}
            </section>
            <p className="text-center text-muted">
                La cuenta es opcional: sirve para ver tus tickets en varios teléfonos.
            </p>
        </>
    )
}

function RecoveryCode({ code, onDone }: { code: string; onDone: () => void }) {
    const [copied, setCopied] = useState('')
    return (
        <section
            aria-labelledby="codigo-titulo"
            className={`${card} mt-auto flex flex-col gap-3 p-4`}
        >
            <h2 id="codigo-titulo" className={heading}>
                Guarda este código
            </h2>
            <p>
                Es la única forma de recuperar tu cuenta si olvidas tu contraseña. No lo volveremos
                a mostrar.
            </p>
            <p className="rounded-xl border-2 border-edge p-3 text-center text-lg font-bold tracking-wide break-words select-all">
                {code}
            </p>
            <button
                type="button"
                className={outline}
                onClick={() =>
                    navigator.clipboard.writeText(code).then(
                        () => setCopied('Código copiado.'),
                        () => setCopied('No se pudo copiar. Anótalo en un lugar seguro.'),
                    )
                }
            >
                Copiar código
            </button>
            <p role="status" className={copied ? 'text-center' : 'sr-only'}>
                {copied}
            </p>
            <button type="button" className={main} onClick={onDone}>
                Ya lo guardé
            </button>
        </section>
    )
}

function ProfileCards({
    profile,
    onEntered,
    onLeft,
}: {
    profile: Profile
    onEntered: Entered
    onLeft: (notice: string) => void
}) {
    const client = useQueryClient()
    const [open, setOpen] = useState<'password' | 'out' | 'remove' | null>(null)
    const [message, setMessage] = useState('')
    const local = loadTickets().length
    const missing = profile.tickets - local
    const { rejected } = ticketStatus()
    const moderates = profile.role !== 'USER'
    const toggle = (panel: typeof open) => setOpen(open === panel ? null : panel)

    async function bring() {
        setMessage('Trayendo tus tickets…')
        try {
            await bringTickets()
            setMessage('')
            await client.invalidateQueries()
        } catch (error) {
            setMessage(explain(error))
        }
    }

    return (
        <>
            <section aria-labelledby="perfil" className={`${card} flex flex-col gap-3 p-4`}>
                <div className="flex items-center gap-3">
                    <span
                        aria-hidden
                        className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-soft text-success"
                    >
                        <UserRound className="size-7" />
                    </span>
                    <div className="min-w-0">
                        <h2 id="perfil" className={`${heading} [overflow-wrap:anywhere]`}>
                            {profile.username}
                        </h2>
                        <p className="text-muted">{ROLE_NAMES[profile.role]}</p>
                    </div>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                    <dt className="text-muted">Tickets</dt>
                    <dd className="text-right font-semibold">{profile.tickets}</dd>
                    <dt className="text-muted">Teléfonos</dt>
                    <dd className="text-right font-semibold">{profile.devices}</dd>
                    <dt className="text-muted">Desde</dt>
                    <dd className="text-right font-semibold">
                        {longDate(profile.createdAt.slice(0, 10))}
                    </dd>
                </dl>
                {missing > 0 && (
                    <button type="button" className={outline} onClick={() => void bring()}>
                        {missing === 1
                            ? 'Traer 1 ticket a este teléfono'
                            : `Traer ${missing} tickets a este teléfono`}
                    </button>
                )}
                <p role="status" className={message ? '' : 'sr-only'}>
                    {message}
                </p>
                <Link href="/tickets" className={outline}>
                    Ver mis tickets
                </Link>
            </section>

            {moderates && (
                <section aria-labelledby="moderar" className={`${card} flex flex-col gap-3 p-4`}>
                    <h2 id="moderar" className={heading}>
                        Moderación
                    </h2>
                    {profile.fresh ? (
                        <Link href="/moderacion" className={main}>
                            <ShieldCheck aria-hidden className="size-5" />
                            Revisar reportes
                        </Link>
                    ) : (
                        <>
                            <p>Para moderar, escribe otra vez tu contraseña.</p>
                            <Form
                                fields={[current]}
                                action="Continuar"
                                onSubmit={async ([password]) => {
                                    await signIn(profile.username, password)
                                    await onEntered({ notice: 'Listo, ya puedes moderar.' })
                                }}
                            />
                        </>
                    )}
                </section>
            )}

            <section aria-label="Opciones de la cuenta" className="flex flex-col gap-3">
                <button
                    type="button"
                    aria-expanded={open === 'password'}
                    className={outline}
                    onClick={() => toggle('password')}
                >
                    <KeyRound aria-hidden className="size-5" />
                    Cambiar contraseña
                </button>
                {open === 'password' && (
                    <div className={`${card} enter flex flex-col gap-3 p-4`}>
                        <p>Tus otros teléfonos tendrán que entrar otra vez.</p>
                        <Form
                            fields={[{ ...current, id: 'clave-actual' }, fresh]}
                            action="Guardar contraseña"
                            onSubmit={async ([old, next]) => {
                                await changePassword(old, next)
                                setOpen(null)
                                setMessage('Contraseña cambiada.')
                                await client.invalidateQueries({ queryKey: ['account'] })
                            }}
                        />
                    </div>
                )}
                <button
                    type="button"
                    aria-expanded={open === 'out'}
                    className={outline}
                    onClick={() => toggle('out')}
                >
                    <LogOut aria-hidden className="size-5" />
                    Salir de la cuenta
                </button>
                {open === 'out' && (
                    <div className={`${card} enter flex flex-col gap-3 p-4`}>
                        <p>
                            Tus tickets se quitan de este teléfono y siguen en tu cuenta. Las fotos
                            que les pusiste a productos se quedan aquí.
                        </p>
                        {rejected > 0 && (
                            <p className="font-semibold text-danger">
                                {rejected === 1
                                    ? 'Hay 1 ticket que no se pudo subir: ese sí se perderá.'
                                    : `Hay ${rejected} tickets que no se pudieron subir: esos sí se perderán.`}
                            </p>
                        )}
                        <Form
                            fields={[]}
                            action="Sí, salir"
                            onSubmit={async () => {
                                await signOut()
                                onLeft('Saliste de tu cuenta.')
                            }}
                        />
                    </div>
                )}
                <button
                    type="button"
                    aria-expanded={open === 'remove'}
                    className={`${outline} text-danger`}
                    onClick={() => toggle('remove')}
                >
                    <Trash2 aria-hidden className="size-5" />
                    Borrar mi cuenta
                </button>
                {open === 'remove' && (
                    <div className={`${card} enter flex flex-col gap-3 p-4`}>
                        <p>
                            Se borran la cuenta y todos sus tickets, también en tus otros teléfonos.
                            No se puede deshacer.
                        </p>
                        <Form
                            danger
                            fields={[{ ...current, id: 'clave-borrar' }]}
                            action="Sí, borrar para siempre"
                            onSubmit={async ([password]) => {
                                await removeAccount(password)
                                onLeft('Tu cuenta se borró.')
                            }}
                        />
                    </div>
                )}
            </section>
        </>
    )
}
