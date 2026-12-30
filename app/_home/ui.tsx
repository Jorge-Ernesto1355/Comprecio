'use client'

import { useEffect, useState } from 'react'
import { button } from '../tickets/escanear/ui'

const large = `${button} min-h-12 py-2 text-base`
export const main = `${large} press-solid bg-primary text-white hover:bg-primary-deep`
export const outline = `${large} border border-edge bg-surface text-primary-deep hover:bg-primary-soft`

export const heading = 'text-xl leading-tight font-semibold tracking-tight text-balance'
export const card = 'rounded-2xl border border-line bg-surface shadow-soft'
export const softCard = 'rounded-2xl border border-line bg-[#f8f9fb] shadow-soft'

export const SLOW = 'Está tardando más de lo normal. Espera un momento.'

/** Verdadero cuando algo lleva más de 5 s cargando. */
export function useSlow(loading: boolean) {
    const [slow, setSlow] = useState(false)
    useEffect(() => {
        if (!loading) return
        const timer = setTimeout(() => setSlow(true), 5000)
        return () => {
            clearTimeout(timer)
            setSlow(false)
        }
    }, [loading])
    return loading && slow
}

/**
 * Sin datos, ¿ya toca avisar la falla? Con un error final de inmediato, con un intento fallido a
 * los 5 s y sin respuesta a los 10 s. Los reintentos siguen por detrás.
 * `key` distingue cada petición; falso cuando no se está pidiendo nada.
 */
export function useFailed(
    query: { data: unknown; errorUpdateCount: number; failureCount: number },
    key: unknown = true,
) {
    const waiting = !!key && !query.data
    const [late, setLate] = useState(0)
    useEffect(() => {
        if (!waiting) return
        const timers = [5, 10].map((s) => setTimeout(() => setLate(s), s * 1000))
        return () => {
            timers.forEach(clearTimeout)
            setLate(0)
        }
    }, [waiting, key])
    return (
        waiting &&
        (query.errorUpdateCount > 0 || late >= 10 || (late >= 5 && query.failureCount > 0))
    )
}

/**
 * La acción principal de una pantalla, fija abajo y a todo el ancho. Va al final de su columna
 * (px-5); mientras exista, la barra de navegación no aparece (globals.css).
 */
export function ActionBar({ children }: { children: React.ReactNode }) {
    return (
        <div className="action-bar sticky bottom-0 z-10 -mx-5 mt-auto flex flex-col gap-2 border-t border-line bg-surface px-5 pt-3 shadow-[0_-6px_16px_-8px_rgb(16_23_41/0.18)] sm:rounded-t-2xl sm:border-x">
            {children}
        </div>
    )
}

/** Hueco de un dato que todavía no llega. */
export function Bar({ className }: { className: string }) {
    return <span aria-hidden className={`beat block max-w-full rounded-md bg-line ${className}`} />
}
