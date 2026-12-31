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

const noneCheaper = (compared: number) =>
    compared === 1
        ? 'El producto que pudimos comparar no estaba más barato en tu ciudad.'
        : `De los ${compared} productos que pudimos comparar, ninguno estaba más barato en tu ciudad.`

/** Un solo resultado, el primero que aplique. */
function Headline({ review, ticket }: { review: TicketReview; ticket: SavedTicket }) {
    const { products, compared, cheaper, rises } = review
    const [first] = rises
    if (cheaper) {
        const n = cheaper.items.length
        return (
            <>
                <p className={big}>Pudiste pagar {money(cheaper.saving)} menos</p>
                <p>
                    {products === 1
                        ? 'Tu producto estaba más barato'
                        : `${n} de tus ${products} productos ${n === 1 ? 'estaba más barato' : 'estaban más baratos'}`}{' '}
                    en {cheaper.store}.
                </p>
                <p className="text-sm text-muted">
                    Pudimos comparar {compared} de {products}.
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
                    {compared
                        ? noneCheaper(compared)
                        : 'Todavía no hay precios de otras tiendas para comparar.'}
                </p>
            </>
        )
    if (compared)
        return (
            <>
                <p className={big}>¡Buena compra!</p>
                <p>{noneCheaper(compared)}</p>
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

function Details({ review: { cheaper, rises } }: { review: TicketReview }) {
    const rows = cheaper
        ? cheaper.items.map((item) => ({
              id: item.productId,
              name: item.name,
              text: `Pagaste ${money(item.paid)}. Allá ${money(item.price)}, visto ${daysAgo(item.date)}.`,
          }))
        : rises.slice(1).map((rise) => ({
              id: rise.productId,
              name: rise.name,
              text: `Subió ${money(rise.amount)} desde el ${longDate(rise.since)}.`,
          }))
    if (!rows.length) return null
    return (
        <details className="group text-left">
            <summary className="flex min-h-12 cursor-pointer items-center justify-center gap-2 font-semibold text-primary-deep focus-visible:outline-2 focus-visible:outline-primary">
                {cheaper ? 'Ver cuáles' : 'Ver qué más subió'}
                <ChevronDown
                    aria-hidden
                    className="size-5 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                />
            </summary>
            <ul className="divide-y divide-line">
                {rows.map((row) => (
                    <li key={row.id} className="py-2">
                        <span className="block font-semibold">{readable(row.name)}</span>
                        <span className="block">{row.text}</span>
                    </li>
                ))}
            </ul>
        </details>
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
