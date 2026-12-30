/** Reintentos cada vez más espaciados y al azar, para que los teléfonos no vuelvan todos a la vez. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { $ZodError } from 'zod/v4/core'
import { ApiError } from './api'

/** Al azar entre la mitad y el total de `ms`. */
export function withJitter(ms: number, random: () => number = Math.random) {
    return Math.round(ms * (0.5 + random() * 0.5))
}

/** Espera antes del reintento `attempt` (1 = primero): 1 s, 2 s, 4 s… hasta 30 s. */
export function retryDelayMs(attempt: number, random: () => number = Math.random) {
    return withJitter(Math.min(30_000, 1_000 * 2 ** Math.max(0, attempt - 1)), random)
}

/** Con el error ya en pantalla: 15 s, 30 s y luego cada minuto. */
export function recoveryDelayMs(round: number, random: () => number = Math.random) {
    return withJitter(Math.min(60_000, 15_000 * 2 ** Math.max(0, round)), random)
}

/** ¿Puede salir distinto al repetirlo? Red, tiempo agotado o servidor con problemas. */
export function isTransientError(error: unknown) {
    if (error instanceof ApiError)
        return [408, 425, 429].includes(error.status) || error.status >= 500
    // Una respuesta con otra forma se repetiría igual.
    return !(error instanceof $ZodError)
}

export const MAX_RETRIES = 4

/** `retry` de TanStack Query; `failureCount` empieza en 0. Sin internet se avisa de una vez. */
export function shouldRetryQuery(failureCount: number, error: unknown) {
    return failureCount < MAX_RETRIES && navigator.onLine !== false && isTransientError(error)
}

type Schedule = { from: number; deadline: number }

const scheduleFrom = (from: number, round: number): Schedule => ({
    from,
    deadline: from + recoveryDelayMs(round),
})

/**
 * Sigue intentando solo mientras el error está en pantalla y la pestaña visible.
 * Sin `onRetry` no hace nada.
 */
export function useAutoRecovery(onRetry?: () => unknown) {
    const [retrying, setRetrying] = useState(false)
    const [schedule, setSchedule] = useState<Schedule | null>(null)
    const [now, setNow] = useState(0)
    const retryRef = useRef(onRetry)
    const running = useRef(false)
    const round = useRef(0)

    useEffect(() => {
        retryRef.current = onRetry
    }, [onRetry])

    const run = useCallback(async () => {
        const retry = retryRef.current
        if (!retry || running.current) return
        running.current = true
        setRetrying(true)
        try {
            await retry()
        } catch {
            // La pantalla ya muestra el error; solo se agenda el siguiente intento.
        } finally {
            running.current = false
            setRetrying(false)
            round.current += 1
            setSchedule(scheduleFrom(Date.now(), round.current))
        }
    }, [])

    const enabled = Boolean(onRetry)
    useEffect(() => {
        if (!enabled) return
        const tick = () => setNow(Date.now())
        const first = window.setTimeout(() => {
            const initial = scheduleFrom(Date.now(), 0)
            tick()
            setSchedule((current) => current ?? initial)
        }, 0)
        const timer = window.setInterval(tick, 1_000)
        return () => {
            window.clearTimeout(first)
            window.clearInterval(timer)
        }
    }, [enabled])

    useEffect(() => {
        if (!enabled || !schedule || retrying || now < schedule.deadline) return
        // Con la pestaña oculta se espera: al volver intenta enseguida.
        if (document.hidden) return
        void run()
    }, [enabled, now, retrying, run, schedule])

    return {
        retrying,
        /** `null` mientras intenta o sin reintento automático. */
        secondsLeft:
            !enabled || !schedule || retrying
                ? null
                : Math.max(0, Math.ceil((schedule.deadline - now) / 1000)),
        totalSeconds: schedule ? Math.ceil((schedule.deadline - schedule.from) / 1000) : 0,
        retryNow: () => void run(),
    }
}
