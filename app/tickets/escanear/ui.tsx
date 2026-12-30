'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Region } from '@/src/lib/tickets/parse'
import { thumbnail } from '@/src/lib/webp'

export const button =
    'press flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
export const primary = `${button} press-solid bg-primary text-white hover:bg-primary-deep`
export const secondary = `${button} border border-edge bg-surface text-primary-deep hover:bg-primary-soft`
/** Lo opcional: sigue siendo un botón, pero sin caja que compita. */
export const tertiary = `${button} px-2 text-primary-deep underline hover:bg-primary-soft`

const input =
    'min-h-12 w-full min-w-0 rounded-lg border border-edge bg-surface px-2 text-base focus-visible:outline-2 focus-visible:outline-primary'

export function Field({
    id,
    label,
    value,
    onChange,
    error,
    ...props
}: {
    id: string
    label: string
    /** Qué corregir; se lee junto con el campo. */
    error?: string
    value: string
    onChange: (value: string) => void
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'>) {
    return (
        <div className="flex min-w-0 flex-col gap-1 text-sm text-muted">
            <label htmlFor={id} className="flex min-w-0 flex-1 flex-col gap-1">
                {label}
                <input
                    {...props}
                    id={id}
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    aria-invalid={!!error || undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className={`${input} text-foreground aria-invalid:border-2 aria-invalid:border-danger`}
                />
            </label>
            {error && (
                <p id={`${id}-error`} role="alert" className="font-semibold text-danger">
                    {error}
                </p>
            )}
        </div>
    )
}

/** Nombres adivinados: se preguntan, no se afirman. */
export function Suggestions({
    names,
    main,
    onPick,
}: {
    names: string[]
    /** La primera es la acción principal de su tarjeta. */
    main?: boolean
    onPick: (event: React.MouseEvent, name: string) => void
}) {
    return names.map((name, i) => (
        <button
            key={name}
            type="button"
            className={`${main && i === 0 ? primary : secondary} py-2 break-words`}
            onClick={(event) => onPick(event, name)}
        >
            <span className="min-w-0">¿Es «{name}»?</span>
        </button>
    ))
}

/** Imagen local de un archivo; su URL se libera cuando la imagen sale de la pantalla. */
export function useObjectUrl(file: Blob | undefined) {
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

/** La miniatura de una foto, en cuanto esté lista. */
export function useThumbnail(photo: File) {
    const [small, setSmall] = useState<{ of: File; blob: Blob }>()
    useEffect(() => {
        let gone = false
        void thumbnail(photo).then((blob) => gone || setSmall({ of: photo, blob }))
        return () => {
            gone = true
        }
    }, [photo])
    return small?.of === photo ? small.blob : undefined
}

/** El renglón del producto, recortado y enderezado con CSS sobre la misma foto. */
export function Crop({ file, region, onZoom }: { file: File; region: Region; onZoom: () => void }) {
    const show = useObjectUrl(file)
    const { x, y, width, height, angle, frameWidth, frameHeight } = region
    // Muy alargado, el recorte queda ilegible de bajo: se deja ver un poco de los vecinos.
    const ratio = Math.min(width / height, 7)
    const [cx, cy] = [(x / frameWidth) * 100, (y / frameHeight) * 100]
    return (
        <button
            type="button"
            aria-label="Ampliar la foto en este producto"
            onClick={onZoom}
            className="relative min-h-12 w-full shrink-0 overflow-hidden rounded-lg border border-edge bg-background focus-visible:outline-2 focus-visible:outline-primary"
            style={{ aspectRatio: ratio }}
        >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
                ref={show}
                alt=""
                // Son muchos recortes de una foto grande: solo opacidad.
                onLoad={(event) => event.currentTarget.classList.add('fade-in')}
                className="absolute top-1/2 left-1/2 h-auto max-w-none"
                style={{
                    width: `${(frameWidth / width) * 100}%`,
                    transformOrigin: `${cx}% ${cy}%`,
                    transform: `translate(${-cx}%, ${-cy}%) rotate(${angle}deg)`,
                }}
            />
            {/* Atenúa los renglones vecinos para que se sepa cuál es. */}
            <span
                aria-hidden
                className="absolute inset-x-0 top-1/2 -translate-y-1/2 shadow-[0_0_0_100px] shadow-background/70"
                style={{ height: `${Math.min(96, (height / (width / ratio)) * 100)}%` }}
            />
        </button>
    )
}
