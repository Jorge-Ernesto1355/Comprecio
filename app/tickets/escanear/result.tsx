'use client'

import { Check, ChevronDown, Pencil, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { getReview, type TicketReview } from '@/src/lib/api'
import { loadCity, saveCity } from '@/src/lib/city'
import { tidyCity } from '@/src/lib/tickets/place'
import { loadTickets, replaceTicket, type SavedTicket } from '@/src/lib/tickets/storage'
import { syncTickets, uploadStates } from '@/src/lib/tickets/sync'
import { daysAgo, longDate, money, readable } from '../../_home/format'
import { Alert } from '../../_ui/alert'
import { Button } from '../../_ui/button'
import { Card } from '../../_ui/card'
import { Field } from '../../_ui/field'
import { Choices } from './ui'

export interface Saved {
    id: string
    items: number
    total: number | null
    /** Se guardó solo, sin que la persona lo revisara. */
    auto?: boolean
}

/** La misma forma que acepta el servidor: otra cosa dejaría el ticket sin subir. */
const CITY = /^\p{L}[\p{L}\d .,'-]{1,59}$/u
const NOT_SAVED = 'No pudimos guardar el cambio. Libera espacio y vuelve a intentar.'

export function Result({
    saved,
    askCity,
    onReplaced,
    onCorrect,
    onDelete,
}: {
    saved: Saved
    askCity: boolean
    onReplaced: (before: string, after: string) => void
    onCorrect: (id: string) => void
    onDelete: (id: string) => void
}) {
    // Estable: el foco llega al aparecer y no se roba en cada dibujo.
    const focus = useCallback((node: HTMLDivElement | null) => node?.focus(), [])
    const ticket = loadTickets().find((one) => one.id === saved.id)
    const [asking, setAsking] = useState(false)
    const [error, setError] = useState('')

    function erase() {
        try {
            onDelete(saved.id)
        } catch {
            setError('No pudimos borrarlo. Libera espacio y vuelve a intentar.')
        }
    }

    /** Van debajo del resultado; el error del borrado, junto a ellos. */
    const actions = saved.auto && (
        <>
            {error && <Alert variant="error">{error}</Alert>}
            {asking ? (
                <Alert variant="error" role="group" aria-label="Borrar el ticket">
                    <p role="alert">¿Borrar este ticket? Ya no contará en tu gasto.</p>
                    <Button onClick={erase} variant="destructive-outline">
                        Sí, borrar
                    </Button>
                    <Button autoFocus onClick={() => setAsking(false)} variant="outline">
                        No
                    </Button>
                </Alert>
            ) : (
                <div className="flex flex-wrap gap-2 *:flex-auto">
                    <Button onClick={() => onCorrect(saved.id)} variant="outline">
                        <Pencil aria-hidden className="size-5 shrink-0" />
                        Revisar o corregir
                    </Button>
                    <Button onClick={() => setAsking(true)} variant="destructive-outline">
                        <Trash2 aria-hidden className="size-5 shrink-0" />
                        Borrar
                    </Button>
                </div>
            )}
        </>
    )

    return (
        <>
            {/* Compacto: lo que se vino a ver es el resultado. */}
            <Card
                tone="success"
                ref={focus}
                tabIndex={-1}
                role="status"
                className="flex items-start gap-3 p-3"
            >
                <span className="pop-late flex size-8 shrink-0 items-center justify-center rounded-full bg-success text-white">
                    <Check aria-hidden className="size-5" />
                </span>
                <div className="min-w-0 leading-snug">
                    <p className="font-semibold text-success">
                        {/* Adaptado de Fancy Components (MIT), TextHighlighter: el marcatextos. */}
                        <span className="highlight">Ticket guardado en este dispositivo.</span>
                    </p>
                    <p className="enter tabular-nums">
                        {saved.items} {saved.items === 1 ? 'producto' : 'productos'}
                        {saved.total !== null && ` · ${money(saved.total)}`}
                    </p>
                    {saved.auto && <p>La cuenta cuadró y lo guardamos solo.</p>}
                </div>
            </Card>
            {ticket && (
                <Comparison
                    ticket={ticket}
                    askCity={askCity}
                    onReplaced={onReplaced}
                    actions={actions}
                />
            )}
        </>
    )
}

function Comparison({
    ticket,
    askCity,
    onReplaced,
    actions,
}: {
    ticket: SavedTicket
    askCity: boolean
    onReplaced: (before: string, after: string) => void
    actions: React.ReactNode
}) {
    const { id } = ticket
    // Restaurante, gasolina o todo dudoso: no se promete comparar.
    const comparable = ticket.items.some((item) => !item.needsReview && item.unitPrice > 0)
    const [attempt, setAttempt] = useState(0)
    const [answer, setAnswer] = useState<{ key: string; review?: TicketReview }>()
    const key = `${id}|${attempt}`

    useEffect(() => {
        if (!comparable) return
        const controller = new AbortController()
        const again = () => setAttempt((n) => n + 1)
        window.addEventListener('online', again)
        void (async () => {
            let review: TicketReview | undefined
            // Primero tiene que llegar el ticket: el servidor revisa lo que ya tiene.
            await (navigator.onLine === false ? null : syncTickets())
            if (navigator.onLine !== false && uploadStates()(id) === 'sent')
                review = await getReview(id, controller.signal).catch(() => undefined)
            if (!controller.signal.aborted) setAnswer({ key, review })
        })()
        return () => {
            controller.abort()
            window.removeEventListener('online', again)
        }
    }, [id, key, comparable])

    if (!comparable)
        return (
            <>
                <p className="text-center">Este ticket quedó en tus gastos. No se compara.</p>
                {actions}
            </>
        )

    const current = answer?.key === key ? answer : undefined
    const review = current?.review
    const offline = current && !review && navigator.onLine === false
    return (
        <>
            {askCity && !ticket.city && !ticket.online && (
                <AskCity ticket={ticket} onReplaced={onReplaced} />
            )}
            {/* Alto mínimo: los botones de abajo no brincan al llegar la respuesta. */}
            <Card className="flex min-h-44 flex-col justify-center gap-3 p-4 text-center">
                <div role="status" className="flex flex-col gap-2">
                    {!current ? (
                        <p>Tu ticket ya está guardado. Estamos comparando precios…</p>
                    ) : review ? (
                        <Headline review={review} ticket={ticket} />
                    ) : (
                        <p>
                            {offline
                                ? 'Tu ticket está guardado. Cuando tengas internet lo comparamos.'
                                : 'Tu ticket está guardado. Ahora no pudimos compararlo.'}
                        </p>
                    )}
                </div>
                {current && !review && !offline && (
                    <Button onClick={() => setAttempt(attempt + 1)} variant="outline">
                        Volver a intentar
                    </Button>
                )}
                {review && <Details review={review} />}
            </Card>
            {actions}
            <Button render={<Link href="/canasta" />} variant="outline">
                Ver mi lista
            </Button>
        </>
    )
}

const big = 'font-display text-2xl leading-tight font-bold'

/** Un solo resultado, el primero que aplique. */
function Headline({ review, ticket }: { review: TicketReview; ticket: SavedTicket }) {
    const { products, compared, rises, average } = review
    const [first] = rises
    if (average) {
        const { difference, stores } = average
        const saved = difference >= 1
        // El promedio es por producto: no todas las tiendas tienen todo.
        const others = 'el precio promedio en otras tiendas de tu ciudad.'
        const inStores = stores === 1 ? 'en 1 tienda' : `en ${stores} tiendas`
        return (
            <>
                <p className={big}>
                    {saved
                        ? `Te ahorraste ${money(difference)}`
                        : difference <= -1
                          ? `Pagaste ${money(-difference)} más`
                          : 'Pagaste casi lo mismo'}
                </p>
                <p>
                    {stores === 1
                        ? `${saved ? 'comparado con' : 'que en'} otra tienda de tu ciudad.`
                        : `${saved ? 'contra' : 'que'} ${others}`}
                </p>
                <p className="text-sm text-muted">
                    Pudimos comparar{' '}
                    {products === 1 ? 'tu producto' : `${compared} de ${products} productos`}{' '}
                    {inStores}.
                </p>
                {first && (
                    <p>
                        También te subió {readable(first.name)}: {money(first.amount)}
                        {rises.length > 1 && ` (y ${rises.length - 1} más)`}.
                    </p>
                )}
            </>
        )
    }
    if (first)
        return (
            <>
                <p className={big}>
                    {readable(first.name)} te subió {money(first.amount)}
                </p>
                <p>Desde el {longDate(first.since)}, en la misma tienda.</p>
                <p className="text-sm text-muted">
                    Todavía no hay precios de otras tiendas para comparar.
                </p>
            </>
        )
    if (!products) return <p>Este ticket no trae productos para comparar.</p>
    if (ticket.online)
        return <p>Es un pedido en línea: no lo comparamos con los precios de las tiendas.</p>
    if (!ticket.city) return <p>Sin la ciudad donde compraste no podemos comparar precios.</p>
    return (
        <>
            <p className={big}>Todavía no hay precios para comparar en tu ciudad.</p>
            <p>
                {products === 1 ? 'Guardamos tu producto' : `Guardamos tus ${products} productos`}:
                con tu próximo ticket te decimos qué subió.
            </p>
        </>
    )
}

type Row = { id: string; name: string; aside?: React.ReactNode; lines: string[] }

function Rows({ rows }: { rows: Row[] }) {
    return (
        <ul className="divide-y divide-line">
            {rows.map((row) => (
                <li key={row.id} className="py-2">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="min-w-0 flex-1 basis-32 font-semibold break-words">
                            {readable(row.name)}
                        </span>
                        {row.aside && (
                            <span className="ml-auto text-right font-semibold text-success tabular-nums">
                                {row.aside}
                            </span>
                        )}
                    </span>
                    {row.lines.map((line) => (
                        <span key={line} className="block">
                            {line}
                        </span>
                    ))}
                </li>
            ))}
        </ul>
    )
}

function More({ label, rows }: { label: string; rows: Row[] }) {
    return (
        <details className="group">
            <summary className="flex min-h-12 cursor-pointer items-center justify-center gap-2 font-semibold text-primary-deep focus-visible:outline-2 focus-visible:outline-primary">
                {label}
                <ChevronDown
                    aria-hidden
                    className="size-5 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                />
            </summary>
            <Rows rows={rows} />
        </details>
    )
}

/** Cuántos productos más baratos se ven sin desplegar. */
const SHOWN = 3

function Details({ review: { average, elsewhere, cheaper, rises } }: { review: TicketReview }) {
    if (!average) {
        const rows = rises.slice(1).map((rise) => ({
            id: rise.productId,
            name: rise.name,
            lines: [`Subió ${money(rise.amount)} desde el ${longDate(rise.since)}.`],
        }))
        return rows.length ? (
            <div className="text-left">
                <More label="Ver qué más subió" rows={rows} />
            </div>
        ) : null
    }
    const rows = elsewhere.map((item) => {
        const { quantity } = item
        // Con fracción es a granel.
        const unit = !Number.isInteger(quantity) ? ' el kilo' : quantity > 1 ? ' cada uno' : ''
        return {
            id: item.productId,
            name: item.name,
            aside: (
                <>
                    <span className="whitespace-nowrap">{money(item.saving)} menos</span>
                    {unit && ' en total'}
                </>
            ),
            lines: [
                `En ${item.store} a ${money(item.price)}${unit}, visto ${daysAgo(item.date)}.`,
                `Pagaste ${money(item.paid)}${unit}.`,
            ],
        }
    })
    return (
        <>
            {rows.length ? (
                <section aria-labelledby="mas-baratos" className="text-left">
                    <h2 id="mas-baratos" className="font-semibold">
                        Más baratos en otra tienda
                    </h2>
                    <Rows rows={rows.slice(0, SHOWN)} />
                    {rows.length > SHOWN && (
                        <More label={`Ver ${rows.length - SHOWN} más`} rows={rows.slice(SHOWN)} />
                    )}
                </section>
            ) : (
                <p>En ninguno te ahorrabas $1 o más en otra tienda de tu ciudad.</p>
            )}
            {cheaper && cheaper.items.length >= 2 && (
                <p>
                    Si compras en una sola, te conviene {cheaper.store}: {money(cheaper.saving)}{' '}
                    menos en {cheaper.items.length} productos.
                </p>
            )}
        </>
    )
}

/** Nunca se llena sola: la persona toca la suya o la escribe. */
function AskCity({
    ticket,
    onReplaced,
}: {
    ticket: SavedTicket
    onReplaced: (before: string, after: string) => void
}) {
    const [mine] = useState(loadCity)
    const [writing, setWriting] = useState(false)
    const [value, setValue] = useState('')
    const [error, setError] = useState('')

    function choose(typed: string) {
        const city = tidyCity(typed)
        if (!city || !CITY.test(city)) return setError('Escribe el nombre de la ciudad.')
        try {
            const next = replaceTicket(ticket.id, { ...ticket, city })
            if (!mine) saveCity(city)
            onReplaced(ticket.id, next.id)
        } catch {
            setError(NOT_SAVED)
        }
    }

    return (
        <Card tone="accent" className="flex flex-col px-4 py-2">
            <Choices
                label="¿En qué ciudad compraste?"
                options={mine ? [mine] : []}
                onPick={choose}
                onOther={() => setWriting(true)}
            />
            {writing && (
                <form
                    className="flex flex-col gap-2 pb-2"
                    onSubmit={(event) => {
                        event.preventDefault()
                        choose(value)
                    }}
                >
                    <Field
                        id="result-city"
                        label="Ciudad de la tienda"
                        value={value}
                        onChange={setValue}
                        placeholder="Ejemplo: Los Mochis, Sin."
                        maxLength={60}
                        autoFocus
                    />
                    <Button type="submit">Guardar ciudad</Button>
                </form>
            )}
            {error && <Alert variant="error">{error}</Alert>}
        </Card>
    )
}
