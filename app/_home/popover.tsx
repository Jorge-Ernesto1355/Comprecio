'use client'

import { useEffect, useRef, useState } from 'react'
import { card } from './ui'

/** Lo que dura la salida (.unfold[data-closing]). */
const LEAVE_MS = 140

/**
 * Panel que cuelga del encabezado. Al abrir recibe el foco; se cierra con Escape o tocando
 * fuera y devuelve el foco a su botón.
 */
export function Popover({
    open,
    onClose,
    trigger,
    label,
    className,
    children,
}: {
    open: boolean
    onClose: () => void
    trigger: React.RefObject<HTMLButtonElement | null>
    label: string
    className: string
    children: React.ReactNode
}) {
    const [mounted, setMounted] = useState(open)
    const panel = useRef<HTMLDivElement>(null)
    if (open && !mounted) setMounted(true)

    useEffect(() => {
        if (open) panel.current?.querySelector<HTMLElement>('a[href], button')?.focus()
    }, [open])

    useEffect(() => {
        if (open || !mounted) return
        const timer = setTimeout(() => setMounted(false), LEAVE_MS)
        return () => clearTimeout(timer)
    }, [open, mounted])

    useEffect(() => {
        if (!open) return
        const escape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return
            onClose()
            trigger.current?.focus()
        }
        window.addEventListener('keydown', escape)
        return () => window.removeEventListener('keydown', escape)
    }, [open, onClose, trigger])

    if (!mounted) return null
    return (
        <>
            {open && (
                <div
                    aria-hidden
                    className="fixed inset-0 z-20"
                    onClick={() => {
                        onClose()
                        trigger.current?.focus()
                    }}
                />
            )}
            {/* Mientras se va ya no existe para el dedo, el teclado ni el lector. */}
            <div
                ref={panel}
                role={open ? 'dialog' : undefined}
                aria-label={label}
                aria-hidden={!open || undefined}
                inert={!open}
                data-closing={open ? undefined : ''}
                className={`unfold ${card} absolute top-full z-30 mt-1 shadow-lift ${open ? '' : 'motion-reduce:hidden'} ${className}`}
            >
                {children}
            </div>
        </>
    )
}
