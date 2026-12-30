/** Cuándo se esconde la barra flotante de abajo. */
import { useEffect, useRef, type RefObject } from 'react'

export type NavScroll = {
    hidden: boolean
    /** Última posición vista. */
    y: number
    /** Dónde cambió de sentido el dedo: desde ahí se mide lo recorrido. */
    turn: number
    /** Si cambia el alto del contenido, el salto no lo hizo la persona. */
    content: number
}

export const HIDE_AFTER_PX = 14
export const SHOW_AFTER_PX = 22
export const TOP_ZONE_PX = 56
export const END_ZONE_PX = 120

export function nextNavScroll(
    previous: NavScroll,
    rawY: number,
    content: number,
    screen: number,
): NavScroll {
    const max = Math.max(0, content - screen)
    // El rebote de iOS pasa de los límites: no es alguien subiendo ni bajando.
    const y = Math.min(Math.max(rawY, 0), max)

    if (y <= TOP_ZONE_PX || max - y <= END_ZONE_PX) return { hidden: false, y, turn: y, content }
    if (content !== previous.content) return { hidden: previous.hidden, y, turn: y, content }

    const wasGoingDown = previous.y >= previous.turn
    const goesDown = y === previous.y ? wasGoingDown : y > previous.y
    const turn = goesDown === wasGoingDown ? previous.turn : previous.y
    const travelled = y - turn
    const hidden =
        travelled >= HIDE_AFTER_PX ? true : travelled <= -SHOW_AFTER_PX ? false : previous.hidden
    return { hidden, y, turn, content }
}

/** Un salto que hace la propia app (Mis gastos) no la esconde. */
const SETTLE_MS = 1000
/** Lo mínimo que ocupa un teclado en pantalla. */
const KEYBOARD_MIN_PX = 140

/**
 * Escribe `data-hidden` y `data-keyboard` en la barra (globals.css la mueve), sin estado de
 * React en cada scroll. `hold` la deja a la vista antes de un salto de la app.
 */
export function useNavVisibility(nav: RefObject<HTMLElement | null>) {
    const state = useRef<NavScroll>({ hidden: false, y: 0, turn: 0, content: 0 })
    const settleUntil = useRef(0)

    function show() {
        const y = window.scrollY
        const content = document.documentElement.scrollHeight
        state.current = { hidden: false, y, turn: y, content }
        delete nav.current?.dataset.hidden
    }

    useEffect(() => {
        const element = nav.current
        if (!element) return
        let frame = 0
        function update() {
            frame = 0
            const next = nextNavScroll(
                state.current,
                window.scrollY,
                document.documentElement.scrollHeight,
                window.innerHeight,
            )
            const keep =
                performance.now() < settleUntil.current ||
                !!element!.querySelector(':focus-visible')
            state.current = next.hidden && keep ? { ...next, hidden: false, turn: next.y } : next
            if (state.current.hidden) element!.dataset.hidden = ''
            else delete element!.dataset.hidden
        }
        const onScroll = () => {
            frame ||= window.requestAnimationFrame(update)
        }
        const viewport = window.visualViewport
        function onViewport() {
            // Con zoom de dos dedos lo visible también se encoge: se descuenta.
            const covered = window.innerHeight - viewport!.height * viewport!.scale
            if (covered > KEYBOARD_MIN_PX) element!.dataset.keyboard = ''
            else delete element!.dataset.keyboard
        }

        // El alto real, que cambia con el tamaño de letra: la página aparta ese espacio.
        const size = new ResizeObserver(() => {
            const height = element.offsetHeight
            if (height) document.documentElement.style.setProperty('--nav', `${height}px`)
        })
        size.observe(element)

        window.addEventListener('scroll', onScroll, { passive: true })
        viewport?.addEventListener('resize', onViewport)
        return () => {
            size.disconnect()
            window.removeEventListener('scroll', onScroll)
            viewport?.removeEventListener('resize', onViewport)
            window.cancelAnimationFrame(frame)
        }
    }, [nav])

    return {
        show,
        hold() {
            settleUntil.current = performance.now() + SETTLE_MS
            show()
        },
    }
}
