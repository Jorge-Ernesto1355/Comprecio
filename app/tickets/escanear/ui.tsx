'use client'

import { useCallback } from 'react'

export const button =
    'flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition-transform motion-reduce:transition-none active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
export const primary = `${button} bg-primary text-white hover:bg-primary-deep`
export const secondary = `${button} border border-edge bg-surface text-primary-deep hover:bg-primary-soft`

const input =
    'min-h-11 w-full min-w-0 rounded-lg border border-edge bg-surface px-2 text-base focus-visible:outline-2 focus-visible:outline-primary'

export function Field({
    id,
    label,
    value,
    onChange,
    ...props
}: {
    id: string
    label: string
    value: string
    onChange: (value: string) => void
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'>) {
    return (
        <label htmlFor={id} className="flex min-w-0 flex-col gap-1 text-sm text-muted">
            {label}
            <input
                {...props}
                id={id}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className={`${input} text-foreground`}
            />
        </label>
    )
}

/** Imagen local de un archivo; su URL se libera cuando la imagen sale de la pantalla. */
export function useObjectUrl(file: File | undefined) {
    return useCallback(
        (img: HTMLImageElement | null) => {
            if (!img || !file) return
            const url = URL.createObjectURL(file)
            img.src = url
            return () => URL.revokeObjectURL(url)
        },
        [file],
    )
}

/**
 * Lo que sale de la pantalla se despide con una copia que no estorba ni se puede tocar: el
 * cambio de verdad ya ocurrió, así que nada espera a la animación.
 */
export function leave(id: string, x: number) {
    const node = document.getElementById(id)
    if (!node?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const box = node.getBoundingClientRect()
    const ghost = node.cloneNode(true) as HTMLElement
    for (const element of [ghost, ...ghost.querySelectorAll('[id]')]) element.removeAttribute('id')
    ghost.inert = true
    ghost.setAttribute('aria-hidden', 'true')
    ghost.classList.remove('enter')
    Object.assign(ghost.style, {
        position: 'fixed',
        top: `${box.top}px`,
        left: `${box.left}px`,
        width: `${box.width}px`,
        margin: '0',
        pointerEvents: 'none',
        zIndex: '10',
    })
    document.body.append(ghost)
    const remove = () => ghost.remove()
    ghost
        .animate(
            [
                { opacity: 0.6, transform: 'none' },
                { opacity: 0, transform: `translateX(${x}px)` },
            ],
            { duration: 180, easing: 'ease-out' },
        )
        .finished.then(remove, remove)
}
