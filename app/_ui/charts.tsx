'use client'

import { curveLinear } from 'd3-shape'
import { Bar } from './bklit/charts/bar'
import { BarChart } from './bklit/charts/bar-chart'
import { BarXAxis } from './bklit/charts/bar-x-axis'
import { Grid } from './bklit/charts/grid'
import { Line } from './bklit/charts/line'
import { LineChart } from './bklit/charts/line-chart'
import { ChartTooltip } from './bklit/charts/tooltip/chart-tooltip'
import { XAxis } from './bklit/charts/x-axis'
import { YAxis } from './bklit/charts/y-axis'
import { longDate, money, monthTitle } from '../_home/format'

/** Más de esto sin un solo precio es un hueco: la línea se corta. */
const GAP_DAYS = 62
const DAY = 86_400_000
/** Con más puntos se enciman: queda la línea y el punto que se toca. */
const MARKERS = 20

/** Los colores de Comprecio con los nombres que usa bklit. */
const colors = {
    '--chart-background': 'var(--color-surface)',
    '--chart-line-primary': 'var(--color-primary)',
    '--chart-1': 'var(--color-primary)',
    '--chart-label': 'var(--color-muted)',
    '--chart-grid': 'var(--color-line)',
    '--chart-crosshair': 'var(--color-edge)',
    '--chart-indicator-color': 'var(--color-edge)',
    '--chart-tooltip-background': 'var(--color-surface)',
} as React.CSSProperties

const pesos = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
})
/** A mediodía: el día no se corre con la zona del teléfono. */
const noon = (day: string) => new Date(`${day}T12:00:00`)
const margin = { left: 52, right: 14, top: 14, bottom: 42 }
const tick = (value: number) => pesos.format(value)

/** El precio de un producto en una tienda, desde $0 para no exagerar los cambios. */
export function PriceChart({
    store,
    points,
}: {
    store: string
    points: { date: string; price: number }[]
}) {
    const data: { date: Date; day?: string; price: number | null }[] = []
    for (const { date, price } of points) {
        const at = noon(date)
        const before = data.at(-1)?.date
        if (before && +at - +before > GAP_DAYS * DAY)
            data.push({ date: new Date((+at + +before) / 2), price: null })
        data.push({ date: at, day: date, price })
    }
    const prices = points.map(({ price }) => price)
    const [low, high] = [Math.min(...prices), Math.max(...prices)]
    return (
        <div style={colors} className="[&_.text-chart-label]:text-[0.8125rem]">
            <LineChart
                data={data}
                margin={margin}
                aspectRatio="16 / 10"
                animationDuration={600}
                accessibility={{
                    label: `Gráfica del precio en ${store}`,
                    summary: `${points.length} precios, de ${money(low)} a ${money(high)}. Abajo está la lista.`,
                    names: { price: 'Precio' },
                    rowLabel: 'Fecha',
                    formatValue: money,
                }}
            >
                <Grid numTicksRows={4} />
                <YAxis numTicks={4} formatValue={tick} />
                <XAxis numTicks={3} />
                <Line
                    dataKey="price"
                    connectNulls={false}
                    curve={curveLinear}
                    fadeEdges={false}
                    showMarkers={points.length <= MARKERS}
                    markers={{ radius: 4, inactiveBlur: 0, inactiveOpacity: 1 }}
                />
                <ChartTooltip
                    showDatePill={false}
                    content={({ point }) => (
                        <Reading
                            title={point.day ? longDate(point.day as string) : 'Sin precios'}
                            name={store}
                            value={point.price as number | null}
                        />
                    )}
                />
            </LineChart>
        </div>
    )
}

/** Lo gastado en cada mes; un mes sin tickets se queda sin barra. */
export function SpendingChart({ months }: { months: { month: string; spent: number }[] }) {
    const data = months.map(({ month, spent }) => ({
        month: monthTitle(month).slice(0, 3),
        ym: month,
        spent,
    }))
    return (
        <div style={colors} className="[&_.text-chart-label]:text-[0.8125rem]">
            <BarChart
                data={data}
                xDataKey="month"
                margin={margin}
                aspectRatio="16 / 10"
                animationDuration={600}
                accessibility={{
                    label: 'Gráfica de tu gasto por mes',
                    names: { spent: 'Gasto' },
                    rowLabel: 'Mes',
                    formatValue: money,
                    summary: months
                        .map(({ month, spent }) => `${monthTitle(month)}: ${money(spent)}`)
                        .join('. '),
                }}
            >
                <Grid numTicksRows={4} />
                <YAxis numTicks={4} formatValue={tick} />
                <Bar dataKey="spent" lineCap={6} />
                <BarXAxis showAllLabels />
                <ChartTooltip
                    showDatePill={false}
                    content={({ point }) => (
                        <Reading
                            title={monthTitle(point.ym as string)}
                            name={point.spent ? 'Gastaste' : 'Sin tickets'}
                            value={(point.spent as number) || null}
                        />
                    )}
                />
            </BarChart>
        </div>
    )
}

function Reading({ title, name, value }: { title: string; name: string; value: number | null }) {
    return (
        <div className="max-w-44 px-3 py-2 text-[0.9375rem] leading-snug text-foreground">
            <p className="text-muted">{title}</p>
            <p>{name}</p>
            {value !== null && <p className="text-lg font-bold">{money(value)}</p>}
        </div>
    )
}
