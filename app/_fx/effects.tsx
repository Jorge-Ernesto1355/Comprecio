'use client'

/** Sonido de toque y rueda con inercia: valen para toda la app. */
import { useEffect } from 'react'

let audio: AudioContext | undefined

function tap() {
    try {
        audio ??= new AudioContext()
        void audio.resume?.()?.catch(() => {})
        const tone = audio.createOscillator()
        const volume = audio.createGain()
        const now = audio.currentTime
        tone.frequency.value = 660
        volume.gain.setValueAtTime(0.06, now)
        volume.gain.exponentialRampToValueAtTime(0.001, now + 0.05)
        tone.connect(volume)
        volume.connect(audio.destination)
        tone.start(now)
        tone.stop(now + 0.05)
    } catch {
        // Sin audio no pasa nada: el toque sigue su camino.
    }
}

function onClick(event: MouseEvent) {
    const button = (event.target as Element).closest?.('[data-sound]')
    if (button && !button.matches(':disabled, [aria-disabled="true"]')) tap()
}

/** ¿El giro le toca a algo que tiene su propio desplazamiento? */
function scrollsInside(node: Element | null) {
    for (; node && node !== document.body && node !== document.documentElement;) {
        if (
            node.scrollHeight > node.clientHeight &&
            /auto|scroll/.test(getComputedStyle(node).overflowY)
        )
            return true
        node = node.parentElement
    }
    return false
}

/**
 * Solo para la rueda de ratón, que salta a pasos: el dedo y el trackpad ya traen su inercia.
 * Devuelve cómo quitarla.
 */
export function wheelInertia() {
    let target = 0
    let position = 0
    let placed = 0
    let frame = 0
    const stop = () => {
        cancelAnimationFrame(frame)
        frame = 0
    }
    function step() {
        // Si algo más movió la página (teclado, barra, un salto de la app), se le cede.
        if (Math.abs(window.scrollY - placed) > 2) return stop()
        position += (target - position) * 0.18
        const done = Math.abs(target - position) < 0.5
        window.scrollTo(0, done ? target : position)
        placed = window.scrollY
        frame = done ? 0 : requestAnimationFrame(step)
    }
    function onWheel(event: WheelEvent & { wheelDeltaY?: number }) {
        const notch =
            event.deltaMode !== 0 ||
            (Math.abs(event.deltaY) >= 40 && (event.wheelDeltaY ?? 0) % 120 === 0)
        if (
            !notch ||
            event.defaultPrevented ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
            window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
            scrollsInside(event.target as Element)
        )
            return
        const from = frame ? target : window.scrollY
        const max = document.documentElement.scrollHeight - window.innerHeight
        const delta = event.deltaY * (event.deltaMode ? 40 : 1)
        const next = Math.min(Math.max(from + delta, 0), Math.max(max, 0))
        if (next === from && !frame) return
        event.preventDefault()
        target = next
        if (frame) return
        position = placed = window.scrollY
        frame = requestAnimationFrame(step)
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', stop)
    window.addEventListener('pointerdown', stop)
    return () => {
        stop()
        window.removeEventListener('wheel', onWheel)
        window.removeEventListener('keydown', stop)
        window.removeEventListener('pointerdown', stop)
    }
}

export function Effects() {
    useEffect(() => {
        // En captura: antes de que el botón se deshabilite por su propio clic.
        document.addEventListener('click', onClick, true)
        const unwheel = wheelInertia()
        return () => {
            document.removeEventListener('click', onClick, true)
            unwheel()
        }
    }, [])
    return null
}
