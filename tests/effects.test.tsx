import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Effects, wheelInertia } from '@/app/_fx/effects'
import { RollingNumber } from '@/app/_fx/rolling-number'
import { money } from '@/app/_home/format'

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
})

describe('número que rueda', () => {
    const wheels = () => [...document.querySelectorAll('.roll')]

    it('se lee una vez completo y cada cifra termina en su lugar al cambiar de largo', () => {
        const view = render(<RollingNumber value={999.5} format={money} />)
        expect(screen.getByText('$999.50')).toHaveClass('sr-only')
        expect(wheels().map((wheel) => wheel.getAttribute('data-digit'))).toEqual([...'99950'])
        view.rerender(<RollingNumber value={1000.05} format={money} />)
        expect(screen.getByText('$1,000.05')).toBeInTheDocument()
        // Sube: de 9 a 0 pasa por arriba, sin recorrer 9 cifras hacia atrás.
        expect(wheels().map((wheel) => wheel.textContent)).toEqual([
            '01',
            '90',
            '90',
            '90',
            '567890',
            '012345',
        ])
        view.rerender(<RollingNumber value={0} format={money} />)
        expect(screen.getByText('$0.00')).toBeInTheDocument()
        expect(wheels()).toHaveLength(3)
    })
})

describe('sonido', () => {
    it('suena en los botones marcados, no en los deshabilitados, y sin audio no falla', () => {
        render(
            <>
                <Effects />
                <button data-sound>
                    <span>Guardar</span>
                </button>
                <button data-sound aria-disabled="true">
                    Ocupado
                </button>
                <button>Otro</button>
            </>,
        )
        // jsdom no tiene AudioContext: el toque no debe lanzar.
        expect(() => fireEvent.click(screen.getByText('Guardar'))).not.toThrow()
        const start = vi.fn()
        const node = () => ({ connect: vi.fn() })
        vi.stubGlobal(
            'AudioContext',
            class {
                currentTime = 0
                destination = {}
                resume = () => Promise.resolve()
                createOscillator = () => ({ ...node(), frequency: {}, start, stop: vi.fn() })
                createGain = () => ({
                    ...node(),
                    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
                })
            },
        )
        fireEvent.click(screen.getByText('Ocupado'))
        fireEvent.click(screen.getByText('Otro'))
        expect(start).not.toHaveBeenCalled()
        fireEvent.click(screen.getByText('Guardar'))
        expect(start).toHaveBeenCalledTimes(1)
    })
})

describe('rueda con inercia', () => {
    it('toma la rueda a pasos y deja en paz lo demás', () => {
        vi.stubGlobal('requestAnimationFrame', () => 1)
        vi.stubGlobal('cancelAnimationFrame', () => {})
        Object.defineProperty(document.documentElement, 'scrollHeight', {
            value: 4000,
            configurable: true,
        })
        document.body.innerHTML = '<div id="list" style="overflow-y: auto"></div>'
        const list = document.getElementById('list')!
        Object.defineProperty(list, 'scrollHeight', { value: 500 })
        Object.defineProperty(list, 'clientHeight', { value: 100 })
        const off = wheelInertia()
        const taken = (init: WheelEventInit, target: Element = document.body) =>
            !target.dispatchEvent(
                new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init }),
            )

        expect(taken({ deltaY: 100 })).toBe(true)
        expect(taken({ deltaY: 3, deltaMode: 1 })).toBe(true)
        expect(taken({ deltaY: 4 })).toBe(false) // trackpad
        expect(taken({ deltaY: 100, ctrlKey: true })).toBe(false)
        expect(taken({ deltaY: 100, shiftKey: true })).toBe(false)
        expect(taken({ deltaY: 100, deltaX: 200 })).toBe(false)
        expect(taken({ deltaY: 100 }, list)).toBe(false)
        const handled = (event: Event) => event.preventDefault()
        window.addEventListener('wheel', handled, { capture: true })
        const scroll = vi.fn()
        vi.stubGlobal('scrollTo', scroll)
        taken({ deltaY: 100 })
        window.removeEventListener('wheel', handled, { capture: true })
        vi.stubGlobal('matchMedia', () => ({ matches: true }))
        expect(taken({ deltaY: 100 })).toBe(false)
        off()
        vi.unstubAllGlobals()
        expect(taken({ deltaY: 100 })).toBe(false)
        Reflect.deleteProperty(document.documentElement, 'scrollHeight')
    })
})
