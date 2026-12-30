'use client'

import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react'
import { outline } from './ui'

/** Marca la parada del historial que pertenece a algo abierto encima de la página. */
const MARK = 'comprecioAbierto'
let closing: ReturnType<typeof setTimeout> | undefined
let leaving = false

const marked = () => !!window.history.state?.[MARK]
const mark = () => window.history.pushState({ ...window.history.state, [MARK]: true }, '')

/**
 * Mientras `active`, el gesto o botón de atrás llama a `onBack` en lugar de salir de la página.
 * Si `onBack` devuelve true, lo abierto se queda y el siguiente «atrás» vuelve a preguntar.
 */
export function useBack(active: boolean, onBack: () => boolean | void) {
    const back = useEffectEvent(onBack)
    useEffect(() => {
        if (!active) return
        // De un panel a otro se aprovecha la misma parada.
        clearTimeout(closing)
        leaving = false
        if (!marked()) mark()
        const pop = () => {
            if (!marked() && back()) mark()
        }
        window.addEventListener('popstate', pop)
        return () => {
            window.removeEventListener('popstate', pop)
            closing = setTimeout(() => {
                if (marked() && !leaving) window.history.back()
                leaving = false
            })
        }
    }, [active])
}

/** Antes de ir a otra página con `replace`: ella ocupa la parada del panel. */
export const leaveSheet = () => {
    leaving = true
}

/** Safari no enfoca el botón que se toca; sin esto, al cerrar el panel el foco no tendría a dónde volver. */
export const openFrom = (open: () => void) => (event: React.MouseEvent<HTMLElement>) => {
    event.currentTarget.focus({ preventScroll: true })
    open()
}

/**
 * Panel que sube desde abajo, al alcance del pulgar. Se cierra con su botón, tocando fuera, con
 * Escape o con «atrás»; el foco entra a `data-first` y al cerrar vuelve a donde estaba.
 */
export function Sheet({
    label,
    onClose,
    tall,
    children,
}: {
    label: string
    onClose: () => void
    /** Usa todo el alto: para listas que cambian. */
    tall?: boolean
    children: React.ReactNode
}) {
    const ref = useRef<HTMLDialogElement>(null)
    useBack(true, onClose)

    // Antes de pintar y dentro del mismo toque: así el iPhone sí abre el teclado.
    useLayoutEffect(() => {
        const dialog = ref.current!
        dialog.showModal()
        dialog.querySelector<HTMLElement>('[data-first]')?.focus()
        return () => dialog.close()
    }, [])

    // El teclado no encoge la página: el panel se sube lo que el teclado tapa.
    useEffect(() => {
        const viewport = window.visualViewport
        if (!viewport) return
        const fit = () => {
            const covered = window.innerHeight - viewport.height * viewport.scale
            ref.current?.style.setProperty('--keyboard', `${covered > 140 ? covered : 0}px`)
        }
        fit()
        viewport.addEventListener('resize', fit)
        return () => viewport.removeEventListener('resize', fit)
    }, [])

    return (
        <dialog
            ref={ref}
            aria-label={label}
            onCancel={(event) => {
                event.preventDefault()
                onClose()
            }}
            // Chrome puede cerrarlo por su cuenta.
            onClose={() => !ref.current?.open && onClose()}
            onClick={(event) => event.target === event.currentTarget && onClose()}
            className={`sheet ${tall ? 'sheet-tall' : ''} rounded-t-3xl bg-surface text-base leading-normal break-words text-foreground shadow-lift`}
        >
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pt-4 pb-1">
                {children}
            </div>
            <div className="px-4 pt-2">
                <button type="button" className={`${outline} w-full`} onClick={onClose}>
                    Cerrar
                </button>
            </div>
        </dialog>
    )
}
