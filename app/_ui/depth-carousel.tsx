'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from './button'

/**
 * Una tarjeta al frente y las vecinas detrás, más chicas. Se cambia con las flechas, arrastrando de
 * lado o tocando una vecina; hacia arriba y abajo la página sigue bajando. No avanza solo.
 * El contenido de cada tarjeta va en `DepthContent`.
 */
export function DepthCarousel({
    items,
}: {
    items: { id: string; label: string; card: React.ReactNode }[]
}) {
    const count = items.length
    const [picked, setPicked] = useState(0)
    const [drag, setDrag] = useState(0)
    const start = useRef<number | null>(null)
    const dragged = useRef(false)
    // Si al actualizarse llegan menos productos, lo elegido no queda fuera.
    const front = Math.min(picked, count - 1)
    const move = (by: number) => setPicked((front + by + count) % count)
    const release = (by: number) => {
        start.current = null
        setDrag(0)
        if (by) move(by)
    }
    /** Qué tan lejos queda del frente: negativo a la izquierda. Desde 3 da la vuelta. */
    const place = (i: number) => {
        const far = i - front - drag
        return count < 3 ? far : ((((far + count / 2) % count) + count) % count) - count / 2
    }

    return (
        <div className="mt-3">
            <ul
                className={`isolate -mx-4 grid touch-pan-y overflow-x-clip px-4 py-2 select-none ${count > 1 ? 'cursor-grab' : ''}`}
                onPointerDown={({ clientX, isPrimary }) => {
                    if (count < 2 || !isPrimary) return
                    start.current = clientX
                    dragged.current = false
                }}
                onPointerMove={({ clientX, currentTarget, pointerId, buttons }) => {
                    if (start.current === null) return
                    if (!buttons) return release(0)
                    const by = start.current - clientX
                    if (!dragged.current) {
                        if (Math.abs(by) < 8) return
                        dragged.current = true
                        // Hasta aquí: capturar desde el primer toque le quitaría el clic al enlace.
                        currentTarget.setPointerCapture(pointerId)
                    }
                    const step = Math.min(currentTarget.clientWidth / 2, 200)
                    setDrag(Math.max(-1, Math.min(1, by / step)))
                }}
                onPointerUp={() => {
                    if (start.current !== null) release(Math.abs(drag) > 0.2 ? Math.sign(drag) : 0)
                }}
                onPointerCancel={() => release(0)}
            >
                {items.map(({ id, card }, i) => {
                    const far = place(i)
                    const away = Math.abs(far)
                    const opacity = Math.max(0, Math.min(1, 3 - 2 * away))
                    return (
                        <li
                            key={id}
                            data-drag={drag ? true : undefined}
                            className={`flex w-[max(56%,11rem)] max-w-full min-w-0 justify-self-center [grid-area:1/1] sm:w-60 ${drag ? '' : 'transition-[transform,opacity,filter] duration-300 ease-out motion-reduce:transition-none'}`}
                            style={{
                                // La de enfrente tapa la mitad izquierda de la que va a la derecha.
                                ['--shift' as string]: `${Math.max(0, Math.min(1, far)) * 54}%`,
                                transform: `translateX(${far * 52}%) scale(${1 - Math.min(away, 2) * 0.16})`,
                                zIndex: Math.round(100 - away * 10),
                                opacity,
                                filter: `brightness(${1 - Math.min(away, 1) * 0.05})`,
                                pointerEvents: opacity ? undefined : 'none',
                            }}
                            onDragStart={(event) => event.preventDefault()}
                            onFocus={({ target }) => {
                                if (target.matches(':focus-visible')) setPicked(i)
                            }}
                            onClickCapture={(event) => {
                                // Sin `detail` viene del teclado o de un lector de pantalla: abre directo.
                                if (!event.detail || (i === front && !dragged.current)) return
                                event.preventDefault()
                                if (!dragged.current) setPicked(i)
                            }}
                        >
                            {card}
                        </li>
                    )
                })}
            </ul>
            {count > 1 && (
                <div className="mt-1 flex items-center justify-center gap-2">
                    <Button
                        variant="outline"
                        size="icon"
                        aria-label="Producto anterior"
                        onClick={() => move(-1)}
                    >
                        <ChevronLeft aria-hidden className="size-6" />
                    </Button>
                    <p aria-live="polite" className="min-w-14 text-center tabular-nums">
                        {front + 1} de {count}
                        <span className="sr-only">: {items[front].label}</span>
                    </p>
                    <Button
                        variant="outline"
                        size="icon"
                        aria-label="Producto siguiente"
                        onClick={() => move(1)}
                    >
                        <ChevronRight aria-hidden className="size-6" />
                    </Button>
                </div>
            )}
        </div>
    )
}

/** Se recorre a la parte que sí se ve cuando su tarjeta queda a la derecha; la tarjeta recorta. */
export function DepthContent({ children }: { children: React.ReactNode }) {
    return (
        <span className="flex w-full min-w-0 translate-x-(--shift) flex-col items-start gap-0.5 transition-[translate] duration-300 ease-out in-data-drag:transition-none motion-reduce:transition-none">
            {children}
        </span>
    )
}
