'use client'

import { useRef, useState } from 'react'

/**
 * Adaptado de Fancy Components (MIT), https://fancycomponents.dev (CSSBox). Sin `motion`: da una
 * vuelta al entrar y se gira arrastrando de lado; hacia arriba y abajo la página sigue bajando.
 */
export function CSSBox({ size, faces }: { size: number; faces: React.ReactNode[] }) {
    const [turn, setTurn] = useState(-24)
    const start = useRef<{ x: number; turn: number } | null>(null)
    const release = () => (start.current = null)
    const half = size / 2
    return (
        <div
            aria-hidden
            className="cursor-grab touch-pan-y select-none"
            style={{ width: size, height: size, perspective: size * 5 }}
            onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId)
                start.current = { x: event.clientX, turn }
            }}
            onPointerMove={({ clientX }) => {
                if (start.current) setTurn(start.current.turn + (clientX - start.current.x))
            }}
            onPointerUp={release}
            onPointerCancel={release}
        >
            <div className="box-turn size-full transform-3d">
                <div
                    className="size-full transition-transform duration-300 ease-out transform-3d motion-reduce:transition-none"
                    style={{ transform: `rotateX(-14deg) rotateY(${turn}deg)` }}
                >
                    {[0, 90, 180, 270].map((angle, i) => (
                        <div
                            key={angle}
                            className="absolute inset-0 grid place-items-center border-2 border-primary bg-primary-soft text-primary-deep backface-hidden"
                            style={{ transform: `rotateY(${angle}deg) translateZ(${half}px)` }}
                        >
                            {faces[i % faces.length]}
                        </div>
                    ))}
                    <div
                        className="absolute inset-0 border-2 border-primary bg-[#cdeedd] backface-hidden"
                        style={{ transform: `rotateX(90deg) translateZ(${half}px)` }}
                    />
                </div>
            </div>
        </div>
    )
}
