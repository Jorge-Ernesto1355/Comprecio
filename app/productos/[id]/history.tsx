'use client'

import { useState } from 'react'
import type { StoreHistory } from '@/src/lib/api'
import { longDate, money } from '../../_home/format'
import { heading } from '../../_home/ui'
import { Card } from '../../_ui/card'

const small = 'text-[0.9375rem]'

// Medidas del dibujo; el SVG se ajusta al ancho del teléfono.
const [WIDTH, HEIGHT] = [320, 150]
const [LEFT, RIGHT, TOP, BOTTOM] = [52, 12, 14, 26]
const DAY = 86_400_000

type Point = StoreHistory['points'][number]

/** «Subió $4.00 desde el 3 de marzo», o que sigue igual. */
function trend(points: Point[]) {
    const [first, last] = [points[0], points.at(-1)!]
    const by = Math.round((last.price - first.price) * 100) / 100
    const since = `desde el ${longDate(first.date)}`
    return by
        ? `${by > 0 ? 'Subió' : 'Bajó'} ${money(Math.abs(by))} ${since}`
        : `Igual que ${since}`
}

/** La misma tienda puede tener otro precio en otra ciudad. */
const labelOf = ({ store, city, online }: StoreHistory) =>
    [store, online ? 'en línea' : city].filter(Boolean).join(' · ')

export function History({ history }: { history: StoreHistory[] }) {
    // Con un solo precio no hay historia que contar.
    const stores = history.filter(({ points }) => points.length > 1)
    const [store, setStore] = useState(stores[0] && labelOf(stores[0]))
    const chosen = stores.find((option) => labelOf(option) === store) ?? stores[0]
    if (!chosen) return null
    const { points } = chosen

    return (
        <section aria-labelledby="historial">
            <h2 id="historial" className={heading}>
                Cómo ha cambiado el precio
            </h2>
            {stores.length > 1 && (
                <label className="mt-3 block">
                    <span className={`${small} text-muted`}>Tienda</span>
                    <select
                        value={labelOf(chosen)}
                        onChange={(event) => setStore(event.target.value)}
                        className="mt-1 min-h-12 w-full rounded-xl border border-edge bg-surface px-3 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                        {stores.map((option) => (
                            <option key={labelOf(option)}>{labelOf(option)}</option>
                        ))}
                    </select>
                </label>
            )}
            <Card className="mt-3 p-4">
                {stores.length === 1 && <p className="font-semibold">{labelOf(chosen)}</p>}
                <p className="font-medium">{trend(points)}</p>
                <Chart key={labelOf(chosen)} points={points} />
                <details className="mt-2">
                    <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-primary underline underline-offset-4">
                        Ver los {points.length} precios
                    </summary>
                    <table className="w-full text-left">
                        <thead className="sr-only">
                            <tr>
                                <th>Fecha</th>
                                <th>Precio</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                            {points.toReversed().map(({ date, price }) => (
                                <tr key={date}>
                                    <td className="py-2 text-muted">{longDate(date)}</td>
                                    <td className="py-2 text-right font-semibold">
                                        {money(price)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </details>
            </Card>
        </section>
    )
}

/** Una sola línea. Al tocar o pasar el dedo se lee el precio de ese día. */
function Chart({ points }: { points: Point[] }) {
    const [picked, setPicked] = useState(points.length - 1)
    const prices = points.map(({ price }) => price)
    const [low, high] = [Math.min(...prices), Math.max(...prices)]
    // Con precios iguales la línea va al centro.
    const pad = high === low ? 1 : 0
    const start = Date.parse(points[0].date)
    const days = (Date.parse(points.at(-1)!.date) - start) / DAY
    const dots = points.map(({ date, price }) => ({
        x: LEFT + ((Date.parse(date) - start) / DAY / days) * (WIDTH - LEFT - RIGHT),
        y: TOP + ((high + pad - price) / (high - low + pad * 2)) * (HEIGHT - TOP - BOTTOM),
    }))
    const at = dots[picked]
    const line = dots.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

    function pick(event: React.PointerEvent<SVGSVGElement>) {
        const box = event.currentTarget.getBoundingClientRect()
        const x = ((event.clientX - box.left) / box.width) * WIDTH
        const far = dots.map((dot) => Math.abs(dot.x - x))
        setPicked(Math.max(0, far.indexOf(Math.min(...far))))
    }

    return (
        <>
            <p className={`${small} mt-2`}>
                <span className="text-muted">{longDate(points[picked].date)}: </span>
                <span className="font-semibold">{money(points[picked].price)}</span>
            </p>
            <svg
                role="img"
                aria-label={`Gráfica de ${points.length} precios, de ${money(low)} a ${money(high)}. Abajo está la lista.`}
                viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                className="mt-1 w-full touch-pan-y"
                onPointerDown={pick}
                onPointerMove={pick}
            >
                {[...new Set([high, low])].map((price) => {
                    const { y } = dots[prices.indexOf(price)]
                    return (
                        <g key={price}>
                            <line
                                x1={LEFT}
                                x2={WIDTH - RIGHT}
                                y1={y}
                                y2={y}
                                className="stroke-line"
                            />
                            <text
                                x={LEFT - 8}
                                y={y + 4}
                                textAnchor="end"
                                className="fill-muted text-[12px]"
                            >
                                {money(price)}
                            </text>
                        </g>
                    )
                })}
                <line
                    x1={at.x}
                    x2={at.x}
                    y1={TOP - 6}
                    y2={HEIGHT - BOTTOM + 4}
                    className="stroke-edge"
                />
                <polyline
                    points={line}
                    fill="none"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    className="stroke-primary"
                />
                {dots.map(({ x, y }, i) => (
                    <circle
                        key={points[i].date}
                        cx={x}
                        cy={y}
                        r={i === picked ? 6 : 4}
                        strokeWidth="2"
                        className="fill-primary stroke-surface"
                    />
                ))}
                <text x={LEFT} y={HEIGHT - 6} className="fill-muted text-[12px]">
                    {longDate(points[0].date)}
                </text>
                <text
                    x={WIDTH - RIGHT}
                    y={HEIGHT - 6}
                    textAnchor="end"
                    className="fill-muted text-[12px]"
                >
                    {longDate(points.at(-1)!.date)}
                </text>
            </svg>
        </>
    )
}
