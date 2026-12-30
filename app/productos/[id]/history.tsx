'use client'

import { useState } from 'react'
import type { StoreHistory } from '@/src/lib/api'
import { longDate, money } from '../../_home/format'
import { heading } from '../../_home/ui'
import { Card } from '../../_ui/card'
import { Control, Select } from '../../_ui/field'
import { PriceChart } from '../../_ui/lazy-chart'

const small = 'text-[0.9375rem]'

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
                <label className="mt-3 flex flex-col gap-1.5">
                    <span className={`${small} font-medium`}>Tienda</span>
                    <Control>
                        <Select
                            value={labelOf(chosen)}
                            onChange={(event) => setStore(event.target.value)}
                        >
                            {stores.map((option) => (
                                <option key={labelOf(option)}>{labelOf(option)}</option>
                            ))}
                        </Select>
                    </Control>
                </label>
            )}
            <Card className="mt-3 p-4">
                {stores.length === 1 && <p className="font-semibold">{labelOf(chosen)}</p>}
                <p className="font-medium">{trend(points)}</p>
                {/* Con dos precios, la frase de arriba ya lo dice todo. */}
                {points.length > 2 && (
                    <PriceChart key={labelOf(chosen)} store={labelOf(chosen)} points={points} />
                )}
                <details className="mt-2">
                    <summary className="flex min-h-12 cursor-pointer items-center rounded-lg font-semibold text-primary-deep underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary">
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
