import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { ServiceError } from '@/app/_error/service-error'
import { ApiError } from '@/src/lib/api'
import {
    isTransientError,
    recoveryDelayMs,
    retryDelayMs,
    shouldRetryQuery,
    withJitter,
} from '@/src/lib/retry'

afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.restoreAllMocks()
})

describe('esperas', () => {
    it('reparten al azar entre la mitad y el total', () => {
        expect(withJitter(1000, () => 0)).toBe(500)
        expect(withJitter(1000, () => 1)).toBe(1000)
    })

    it('crecen hasta su tope', () => {
        const full = () => 1
        expect([1, 2, 3, 6, 9].map((n) => retryDelayMs(n, full))).toEqual([
            1000, 2000, 4000, 30_000, 30_000,
        ])
        expect([0, 1, 2, 7].map((n) => recoveryDelayMs(n, full))).toEqual([
            15_000, 30_000, 60_000, 60_000,
        ])
    })
})

describe('qué se reintenta', () => {
    it('lo pasajero sí; lo que se repetiría igual, no', () => {
        for (const status of [408, 425, 429, 500, 503])
            expect(isTransientError(new ApiError(status))).toBe(true)
        for (const status of [400, 401, 404, 413])
            expect(isTransientError(new ApiError(status))).toBe(false)
        expect(isTransientError(new TypeError('sin red'))).toBe(true)
        expect(isTransientError(new DOMException('tarde', 'AbortError'))).toBe(true)
        expect(isTransientError(z.string().safeParse(1).error)).toBe(false)
    })

    it('hasta 4 veces y nunca sin internet', () => {
        const error = new ApiError(500)
        expect(shouldRetryQuery(3, error)).toBe(true)
        expect(shouldRetryQuery(4, error)).toBe(false)
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
        expect(shouldRetryQuery(0, error)).toBe(false)
    })
})

describe('recuperación automática', () => {
    let hidden = false
    let finish: () => void = () => {}
    const retry = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
    const button = () => screen.getByRole('button')

    beforeEach(async () => {
        hidden = false
        retry.mockClear()
        vi.useFakeTimers()
        vi.spyOn(Math, 'random').mockReturnValue(1)
        vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
        render(
            <ServiceError scene="server" title="Falló" onRetry={retry} autoRetry secondary={null}>
                texto
            </ServiceError>,
        )
        await advance(0)
    })

    it('cuenta, intenta una sola vez a la vez y luego espera el doble', async () => {
        expect(screen.getByText('Nuevo intento automático en 15 s')).toBeInTheDocument()
        await advance(5000)
        expect(screen.getByText('Nuevo intento automático en 10 s')).toBeInTheDocument()
        await advance(10_000)
        expect(retry).toHaveBeenCalledTimes(1)
        expect(button()).toHaveTextContent('Reintentando…')
        fireEvent.click(button())
        await advance(60_000)
        expect(retry).toHaveBeenCalledTimes(1)
        await act(async () => finish())
        await advance(0)
        expect(screen.getByText('Nuevo intento automático en 30 s')).toBeInTheDocument()
    })

    it('con la pestaña oculta espera y al volver intenta', async () => {
        hidden = true
        await advance(60_000)
        expect(retry).not.toHaveBeenCalled()
        hidden = false
        await advance(1000)
        expect(retry).toHaveBeenCalledTimes(1)
    })

    it('el botón intenta de inmediato', () => {
        fireEvent.click(button())
        expect(retry).toHaveBeenCalledTimes(1)
    })
})
