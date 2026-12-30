'use client'

import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useAutoRecovery } from '@/src/lib/retry'
import { Words } from '../_fx/words'
import { card, main } from '../_home/ui'
import { ErrorScene, type Scene } from './scenes'

/** Escena animada arriba (al lado en pantallas anchas) y, con ella, qué pasó y cómo seguir. */
export function ServiceError({
    scene,
    title,
    children,
    onRetry,
    autoRetry = false,
    busy = false,
    secondary,
}: {
    scene: Scene
    title: string
    children: React.ReactNode
    onRetry: () => unknown
    /** Sigue intentando solo, cada vez más espaciado. */
    autoRetry?: boolean
    /** Hay un intento que no salió de este botón. */
    busy?: boolean
    secondary: React.ReactNode
}) {
    const [manual, setManual] = useState(false)
    const recovery = useAutoRecovery(autoRetry ? onRetry : undefined)
    const retrying = busy || manual || recovery.retrying

    async function retry() {
        if (retrying) return
        if (autoRetry) return recovery.retryNow()
        setManual(true)
        try {
            await onRetry()
        } finally {
            setManual(false)
        }
    }

    return (
        <section className={`${card} overflow-hidden md:grid md:grid-cols-2`}>
            <div className="grid place-items-center border-b border-line bg-[#f8f9fb] px-[24px] pt-6 pb-3 md:border-r md:border-b-0 md:py-10">
                <ErrorScene scene={scene} retrying={retrying} />
            </div>
            <div className="flex flex-col justify-center gap-3 px-[20px] py-6 text-center">
                {/* La alerta solo lleva qué pasó: la cuenta regresiva no se anuncia. */}
                <div role="alert">
                    <h1
                        id="mes"
                        tabIndex={-1}
                        className="scroll-mt-4 text-[min(1.5rem,8vw)] leading-tight font-bold tracking-tight text-balance"
                    >
                        <Words key={title} text={title} />
                    </h1>
                    <div className="mt-2 text-muted">{children}</div>
                </div>
                <button
                    type="button"
                    data-sound
                    aria-disabled={retrying}
                    className={`${main} w-full aria-disabled:cursor-wait aria-disabled:opacity-80`}
                    onClick={() => void retry()}
                >
                    <RefreshCw
                        aria-hidden
                        className={`size-5 shrink-0 ${retrying ? 'animate-spin motion-reduce:animate-none' : ''}`}
                    />
                    {retrying ? 'Reintentando…' : 'Intentar de nuevo'}
                </button>
                {secondary}
                {autoRetry && (
                    <Countdown
                        secondsLeft={recovery.secondsLeft}
                        totalSeconds={recovery.totalSeconds}
                        retrying={retrying}
                    />
                )}
            </div>
        </section>
    )
}

export const secondaryLink =
    'flex min-h-12 items-center justify-center font-semibold text-primary underline focus-visible:outline-2 focus-visible:outline-primary'

/** «Nuevo intento automático en 12 s» con un anillo que se vacía. */
function Countdown({
    secondsLeft,
    totalSeconds,
    retrying,
}: {
    secondsLeft: number | null
    totalSeconds: number
    retrying: boolean
}) {
    if (!retrying && secondsLeft === null) return null
    const circumference = 2 * Math.PI * 7
    const left = retrying || secondsLeft === null || !totalSeconds ? 1 : secondsLeft / totalSeconds

    return (
        <p className="flex items-center justify-center gap-2 text-[0.9375rem] text-muted tabular-nums">
            <svg
                viewBox="0 0 18 18"
                aria-hidden="true"
                className={`size-5 shrink-0 ${retrying ? 'animate-spin motion-reduce:animate-none' : '-rotate-90'}`}
            >
                <circle cx="9" cy="9" r="7" fill="none" strokeWidth="2.5" className="stroke-line" />
                <circle
                    cx="9"
                    cy="9"
                    r="7"
                    fill="none"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={retrying ? '14 100' : circumference}
                    strokeDashoffset={retrying ? 0 : circumference * (1 - left)}
                    className="stroke-primary transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none"
                />
            </svg>
            {/* Para el lector de pantalla solo cambia al cambiar de estado. */}
            <span aria-hidden="true">
                {retrying ? 'Intentando conectar…' : `Nuevo intento automático en ${secondsLeft} s`}
            </span>
            <span className="sr-only" aria-live="polite">
                {retrying ? 'Intentando conectar de nuevo' : 'Comprecio lo volverá a intentar solo'}
            </span>
        </p>
    )
}
