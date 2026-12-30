import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BottomNav } from '@/app/_home/chrome'
import { HIDE_AFTER_PX, nextNavScroll, SHOW_AFTER_PX, type NavScroll } from '@/app/_home/nav-scroll'

const SCREEN = 800
const CONTENT = 4000
const start = (y: number, hidden = false): NavScroll => ({
    hidden,
    y,
    turn: y,
    content: CONTENT,
})
const walk = (state: NavScroll, ...positions: number[]) =>
    positions.reduce((current, y) => nextNavScroll(current, y, CONTENT, SCREEN), state)

describe('cuándo se esconde la barra', () => {
    it('se esconde al bajar y regresa al subir', () => {
        const down = walk(start(500), 505, 510, 500 + HIDE_AFTER_PX)
        expect(down.hidden).toBe(true)
        expect(walk(down, 505).hidden).toBe(true)
        expect(walk(down, down.y - SHOW_AFTER_PX).hidden).toBe(false)
    })

    it('un roce no la mueve', () => {
        expect(walk(start(500), 508, 500, 508, 500, 508).hidden).toBe(false)
        expect(walk(start(500, true), 490, 500, 490, 500).hidden).toBe(true)
    })

    it('siempre se ve al principio y al final, también con el rebote de iOS', () => {
        expect(walk(start(500, true), 30).hidden).toBe(false)
        expect(walk(start(0), -80, -20, 0).hidden).toBe(false)
        expect(walk(start(3000, true), 3190, 3260, 3200).hidden).toBe(false)
    })

    it('si el contenido cambia de tamaño el salto no cuenta', () => {
        const grown = nextNavScroll(start(500), 900, CONTENT + 400, SCREEN)
        expect(grown.hidden).toBe(false)
        expect(nextNavScroll(grown, 920, CONTENT + 400, SCREEN).hidden).toBe(true)
    })
})

describe('la barra en la página', () => {
    let now = 10_000
    const root = document.documentElement
    const scroll = (y: number) =>
        act(() => {
            Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
            window.dispatchEvent(new Event('scroll'))
        })
    const bar = () => screen.getByRole('navigation')
    const hidden = () => bar().hasAttribute('data-hidden')

    beforeEach(() => {
        vi.spyOn(performance, 'now').mockImplementation(() => now)
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
            callback(0)
            return 0
        })
        Object.defineProperty(root, 'scrollHeight', { value: CONTENT, configurable: true })
        Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    })
    afterEach(() => {
        cleanup()
        vi.restoreAllMocks()
        Reflect.deleteProperty(root, 'scrollHeight')
        Reflect.deleteProperty(window, 'visualViewport')
        Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    })

    /** El primer scroll solo mide el contenido. */
    const down = () => {
        scroll(300)
        scroll(500)
    }

    it('se esconde al bajar, regresa al subir y deja de oír al desmontarse', () => {
        const off = vi.spyOn(window, 'removeEventListener')
        const view = render(<BottomNav />)
        down()
        expect(hidden()).toBe(true)
        scroll(400)
        expect(hidden()).toBe(false)
        view.unmount()
        expect(off).toHaveBeenCalledWith('scroll', expect.any(Function))
    })

    it('tras tocar Mis gastos sigue a la vista', () => {
        render(<BottomNav />)
        down()
        fireEvent.click(screen.getByRole('button', { name: 'Mis gastos' }))
        expect(hidden()).toBe(false)
        scroll(900)
        expect(hidden()).toBe(false)
        now += 1000
        scroll(1000)
        expect(hidden()).toBe(true)
    })

    it('regresa con el foco del teclado', () => {
        render(<BottomNav />)
        down()
        act(() => screen.getByRole('button', { name: 'Inicio' }).focus())
        expect(hidden()).toBe(false)
        scroll(900)
        expect(hidden()).toBe(false)
    })

    it('con el teclado del teléfono abierto se esconde', () => {
        const viewport = Object.assign(new EventTarget(), {
            height: window.innerHeight,
            scale: 1,
        })
        Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
        const resize = (height: number, scale = 1) => {
            Object.assign(viewport, { height, scale })
            viewport.dispatchEvent(new Event('resize'))
        }
        render(<BottomNav />)
        resize(window.innerHeight - 300)
        expect(bar()).toHaveAttribute('data-keyboard')
        // Acercar con dos dedos encoge lo visible, pero no hay teclado.
        resize(window.innerHeight / 2, 2)
        expect(bar()).not.toHaveAttribute('data-keyboard')
    })
})
