'use client'

import { useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { TOKEN } from '@/src/lib/api'
import { DamagedError, recoverTickets } from '@/src/lib/tickets/recover'
import { StorageError } from '@/src/lib/tickets/storage'
import { syncTickets } from '@/src/lib/tickets/sync'
import { card, heading, main } from '../../_home/ui'

type State =
    | { step: 'reading' | 'invalid' | 'ask' | 'loading' | 'empty' }
    | { step: 'error'; message: string }
    | { step: 'done'; count: number; skipped: number }

const FULL =
    'No hay espacio para guardar en este navegador. Libera espacio y vuelve a intentar. Tus tickets siguen como estaban.'

const DAMAGED =
    'Tus tickets llegaron con datos que no pudimos leer. Siguen guardados; no se borró nada.'

function explain(error: unknown) {
    if (error instanceof DamagedError) return DAMAGED
    const storage =
        error instanceof StorageError ||
        (error instanceof DOMException && error.name !== 'AbortError')
    return storage ? FULL : 'No pudimos traer tus tickets. Revisa tu conexión y vuelve a intentar.'
}

export function Recover() {
    const client = useQueryClient()
    const token = useRef<string | null>(null)
    const [state, setState] = useState<State>({ step: 'reading' })
    const title = useRef<HTMLHeadingElement>(null)

    useEffect(() => {
        // En otro turno: Next ya se enteró de la ruta y no vuelve a escribir el fragmento.
        const timer = setTimeout(() => {
            const hash = location.hash.slice(1)
            history.replaceState(null, '', location.pathname)
            token.current = TOKEN.test(hash) ? hash : null
            setState({ step: token.current ? 'ask' : 'invalid' })
        })
        return () => clearTimeout(timer)
    }, [])
    // Cada paso nuevo se anuncia desde su título.
    useEffect(() => title.current?.focus(), [state.step])

    async function recover() {
        setState({ step: 'loading' })
        try {
            let skipped = 0
            const count = await recoverTickets(token.current!, (n) => (skipped = n))
            if (!count) return setState({ step: 'empty' })
            setState({ step: 'done', count, skipped })
            void client.invalidateQueries()
            // Lo que este teléfono ya tenía se sube con el token recuperado.
            void syncTickets().then((changes) => {
                if (changes) void client.invalidateQueries()
            })
        } catch (error) {
            setState({ step: 'error', message: explain(error) })
        }
    }

    const titles = {
        reading: 'Abriendo tu enlace…',
        invalid: 'Este enlace no sirve',
        ask: 'Trae tus tickets a este teléfono',
        loading: 'Recuperando tus tickets…',
        empty: 'Ese enlace no tiene tickets',
        error: 'No se pudo recuperar',
        done:
            state.step === 'done'
                ? `Recuperamos ${state.count} ${state.count === 1 ? 'ticket' : 'tickets'}`
                : '',
    }

    return (
        <section className={`${card} mt-auto flex flex-col gap-3 p-5 text-center`}>
            <h2 ref={title} tabIndex={-1} className={heading}>
                {titles[state.step]}
            </h2>
            {state.step === 'invalid' && (
                <p>Cópialo completo, tal como lo guardaste, y ábrelo otra vez.</p>
            )}
            {state.step === 'ask' && <p>Son los que guardaste con este enlace.</p>}
            {state.step === 'error' && <p>{state.message}</p>}
            {state.step === 'done' && state.skipped > 0 && (
                <p>
                    {state.skipped === 1
                        ? 'Un ticket venía dañado y no se pudo traer.'
                        : `${state.skipped} tickets venían dañados y no se pudieron traer.`}
                </p>
            )}
            {(state.step === 'ask' || state.step === 'error' || state.step === 'loading') && (
                <button
                    type="button"
                    data-sound
                    aria-disabled={state.step === 'loading'}
                    className={`${main} aria-disabled:cursor-wait aria-disabled:opacity-80`}
                    onClick={() => state.step !== 'loading' && void recover()}
                >
                    {state.step === 'ask'
                        ? 'Recuperar mis tickets'
                        : state.step === 'loading'
                          ? 'Recuperando…'
                          : 'Intentar de nuevo'}
                </button>
            )}
            {(state.step === 'done' || state.step === 'empty' || state.step === 'invalid') && (
                <Link href="/tickets" className={main}>
                    Ver mis tickets
                </Link>
            )}
        </section>
    )
}
