'use client'

import { useState } from 'react'

/** Las cifras por las que pasa una rueda al ir de una a otra, subiendo o bajando. */
function path(from: number, to: number, up: boolean) {
    const steps = up ? (to - from + 10) % 10 : (from - to + 10) % 10
    return Array.from({ length: steps + 1 }, (_, i) => (from + (up ? i : 10 - i)) % 10)
}

/**
 * Un importe que rueda cifra por cifra: desde 0 al entrar y desde donde estaba al cambiar,
 * hacia arriba si sube y hacia abajo si baja. El lector de pantalla lo lee una sola vez.
 */
export function RollingNumber({
    value,
    format = String,
    suffix = '',
}: {
    value: number
    format?: (value: number) => string
    suffix?: string
}) {
    const [seen, setSeen] = useState({ from: 0, to: value })
    if (seen.to !== value) setSeen({ from: seen.to, to: value })
    const up = value >= seen.from
    const chars = [...format(value)]
    // Cada cifra se reconoce por su lugar contando desde la derecha: centavos, unidades…
    const before = [...format(seen.from)].reverse()

    return (
        <>
            <span className="sr-only">{format(value) + suffix}</span>
            <span aria-hidden className="inline-flex leading-[1em]">
                {chars.map((char, i) => {
                    const place = chars.length - 1 - i
                    if (!/\d/.test(char))
                        return (
                            <span key={`s${place}`} className="block h-[1em] whitespace-pre">
                                {char}
                            </span>
                        )
                    const old = Number(before[place]) || 0
                    const digits = path(old, Number(char), up)
                    // Arriba está por donde empieza al subir y donde termina al bajar.
                    if (!up) digits.reverse()
                    const far = `${1 - digits.length}em`
                    return (
                        <span key={place} className="block h-[1em] overflow-y-clip">
                            <span
                                key={`${seen.from}>${value}`}
                                data-digit={char}
                                className="roll block"
                                style={
                                    {
                                        transform: `translateY(${up ? far : '0em'})`,
                                        '--from': `translateY(${up ? '0em' : far})`,
                                        animationDelay: `${Math.min(i * 40, 300)}ms`,
                                    } as React.CSSProperties
                                }
                            >
                                {digits.map((digit, cell) => (
                                    <span key={cell} className="block h-[1em]">
                                        {digit}
                                    </span>
                                ))}
                            </span>
                        </span>
                    )
                })}
            </span>
            <span aria-hidden>{suffix}</span>
        </>
    )
}
