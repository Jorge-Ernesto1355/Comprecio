'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera, ChevronDown, Pencil, Share2, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { deviceToken } from '@/src/lib/api'
import { toDraft } from '@/src/lib/tickets/draft'
import { deleteTicket, loadTickets, type SavedTicket } from '@/src/lib/tickets/storage'
import { syncTickets, uploadStates } from '@/src/lib/tickets/sync'
import { RollingNumber } from '../_fx/rolling-number'
import { Words } from '../_fx/words'
import { ScanArt } from '../_home/art'
import { BackHeader, headerTitle } from '../_home/back-header'
import { longDate, money, monthTitle, shiftMonth, shortName } from '../_home/format'
import { heading } from '../_home/ui'
import { Review, usePreloadedReview } from './escanear/lazy-review'
import { Skeleton } from '../_ui/skeleton'
import { Button } from '../_ui/button'
import { Card } from '../_ui/card'
import { Alert } from '../_ui/alert'
import { Badge } from '../_ui/badge'
import { SpendingChart } from '../_ui/lazy-chart'

const small = 'text-[0.9375rem]'
const cents = (value: number) => Math.round(value * 100) / 100
// El mismo corte de día que usa el servidor.
const mazatlan = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mazatlan' })

const realDay = (day: string | null) => {
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null
    const time = Date.parse(`${day}T00:00:00Z`)
    return !Number.isNaN(time) && new Date(time).toISOString().startsWith(day) ? day : null
}

/** El día al que cuenta el ticket: el impreso o, si falta o es futuro, el día en que se guardó. */
function describe(ticket: SavedTicket, state: string, now = Date.now()) {
    const saved = Date.parse(ticket.savedAt)
    const savedDay = Number.isNaN(saved) ? null : mazatlan.format(Math.min(saved, now))
    const printed = realDay(ticket.date)
    const dated = printed && (!savedDay || printed <= savedDay) ? printed : null
    const day = dated ?? savedDay
    const summed = !ticket.total
    return {
        ...ticket,
        state,
        day,
        saved: Number.isNaN(saved) ? 0 : saved,
        when: dated ? longDate(dated) : day ? `Guardado el ${longDate(day)}` : 'Sin fecha',
        summed,
        amount: summed
            ? cents(ticket.items.reduce((sum, item) => sum + item.total, 0))
            : ticket.total!,
    }
}
type Ticket = ReturnType<typeof describe>

function read() {
    const stateOf = uploadStates()
    return loadTickets()
        .map((ticket) => describe(ticket, stateOf(ticket.id)))
        .sort((a, b) => (b.day ?? '').localeCompare(a.day ?? '') || b.saved - a.saved)
}

/** Ya vienen ordenados: cada mes es un tramo seguido. */
function byMonth(tickets: Ticket[]) {
    const months = new Map<string, Ticket[]>()
    for (const ticket of tickets) {
        const month = ticket.day?.slice(0, 7) ?? ''
        months.set(month, [...(months.get(month) ?? []), ticket])
    }
    return [...months]
}

/** Cuántos tickets se dibujan de una vez. */
const PAGE = 20

type Actions = {
    /** El ticket que vuelve abierto y con el foco, después de corregir. */
    back: string | null
    onCorrect: (ticket: Ticket) => void
    onDelete: (ticket: Ticket) => void
}

export function TicketsScreen() {
    const client = useQueryClient()
    usePreloadedReview()
    // Sin datos en el servidor ni al hidratar: los tickets solo existen en el teléfono.
    const { data } = useQuery({ queryKey: ['local', 'tickets'], queryFn: read, staleTime: 0 })
    const [correcting, setCorrecting] = useState<Ticket | null>(null)
    const [back, setBack] = useState<string | null>(null)
    // Aquí y no en la lista: al volver de corregir siguen los mismos a la vista.
    const [shown, setShown] = useState(PAGE)
    // `key` cambia en cada aviso: así vuelve a anunciarse y a recibir el foco.
    const [notice, setNotice] = useState<{ key: number; text: string } | null>(null)
    const say = (text: string) => setNotice((old) => ({ key: (old?.key ?? 0) + 1, text }))

    const refresh = () => client.invalidateQueries({ queryKey: ['local'] })
    const sync = useCallback(
        () =>
            syncTickets().then((changes) => {
                void client.invalidateQueries(changes ? undefined : { queryKey: ['local'] })
            }),
        [client],
    )

    // Lo pendiente se envía al abrir y al volver la conexión.
    useEffect(() => {
        const reconnect = () => void sync()
        reconnect()
        window.addEventListener('online', reconnect)
        return () => window.removeEventListener('online', reconnect)
    }, [sync])

    function remove({ id }: Ticket) {
        try {
            deleteTicket(id)
        } catch {
            return say('No pudimos borrarlo. Libera espacio en este teléfono y vuelve a intentar.')
        }
        say('Ticket borrado.')
        void refresh()
        void sync()
    }

    function leave(saved: boolean) {
        const id = correcting!.id
        setCorrecting(null)
        setNotice(null)
        window.scrollTo?.(0, 0)
        if (!saved) return setBack(id)
        setBack(null)
        say('Cambios guardados.')
        void refresh()
        void sync()
    }

    return (
        <>
            <BackHeader>
                <h1 className={headerTitle}>{correcting ? 'Corregir ticket' : 'Mis tickets'}</h1>
            </BackHeader>
            <main className="flex flex-1 flex-col bg-[#f8faf9] text-base leading-normal break-words">
                <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 pt-5">
                    {correcting ? (
                        <Review
                            savedId={correcting.id}
                            initial={{
                                ...toDraft(correcting, correcting),
                                city: correcting.city ?? '',
                                online: correcting.online ?? false,
                                readMatched: correcting.readMatched,
                                // La suma ya se revisó al guardar: no hubo lectura de la que dudar.
                                unmatched: false,
                            }}
                            readStore={correcting.store}
                            storeKeys={[]}
                            onSaved={() => leave(true)}
                            onDiscard={() => leave(false)}
                        />
                    ) : (
                        <>
                            {notice && <Notice key={notice.key} text={notice.text} />}
                            {!data ? (
                                <div role="status" className="flex flex-col gap-4">
                                    <span className="sr-only">Cargando tus tickets…</span>
                                    <Skeleton className="h-8 w-2/3" />
                                    <Skeleton className="h-24 w-full" />
                                    <Skeleton className="h-24 w-full" />
                                </div>
                            ) : data.length ? (
                                <List
                                    tickets={data}
                                    shown={shown}
                                    onMore={() => setShown(shown + PAGE)}
                                    back={back}
                                    onCorrect={(ticket) => {
                                        setNotice(null)
                                        setCorrecting(ticket)
                                    }}
                                    onDelete={remove}
                                />
                            ) : (
                                <div className="flex flex-col items-center gap-3 pt-6 text-center">
                                    {/* El dibujo es blanco: necesita fondo oscuro. */}
                                    <span className="rounded-3xl bg-night p-5 shadow-lift">
                                        <ScanArt className="h-auto w-28" />
                                    </span>
                                    <h2 className={heading}>
                                        <Words text="Aún no tienes tickets" />
                                    </h2>
                                    <p className="text-muted">
                                        Escanea el primero y aquí lo verás.
                                    </p>
                                    {scan}
                                </div>
                            )}
                            {data && (
                                <Backup
                                    unsent={data.filter((ticket) => ticket.state !== 'sent').length}
                                />
                            )}
                        </>
                    )}
                </div>
            </main>
        </>
    )
}

function Notice({ text }: { text: string }) {
    const ref = useRef<HTMLDivElement>(null)
    // Lo borrado o corregido ya no está donde estaba el foco.
    useEffect(() => ref.current?.focus(), [])
    return (
        <Alert ref={ref} tabIndex={-1} variant="success" className="enter font-semibold">
            {text}
        </Alert>
    )
}

/** El enlace lleva el token en el fragmento: nunca llega a un servidor. */
function Backup({ unsent }: { unsent: number }) {
    const [message, setMessage] = useState('')
    const [link, setLink] = useState('')

    async function share() {
        const url = `${location.origin}/tickets/recuperar#${deviceToken()}`
        setMessage('')
        setLink('')
        try {
            if (navigator.share) return await navigator.share({ title: 'Mis tickets', url })
        } catch (error) {
            // Cerrar la hoja de compartir no es una falla.
            if ((error as Error).name === 'AbortError') return
        }
        try {
            await navigator.clipboard.writeText(url)
            setMessage('Enlace copiado. Pégalo donde puedas encontrarlo, como un mensaje para ti.')
        } catch {
            setLink(url)
            setMessage('No pudimos copiarlo. Mantén presionado el enlace para copiarlo.')
        }
    }

    return (
        <Card className="flex flex-col gap-3 p-4" render={<section aria-labelledby="copia" />}>
            <h2 id="copia" className={heading}>
                Guarda una copia de tus tickets
            </h2>
            <p>
                Guarda este enlace y ábrelo en tu teléfono nuevo para recuperar tus tickets. Es
                privado: quien lo tenga puede ver tus compras.
            </p>
            {unsent > 0 && (
                <Alert role={undefined} className="font-semibold">
                    {unsent === 1
                        ? 'Hay 1 ticket sin subir: todavía no se recupera con el enlace.'
                        : `Hay ${unsent} tickets sin subir: todavía no se recuperan con el enlace.`}
                </Alert>
            )}
            <Button data-sound onClick={() => void share()} variant="outline">
                <Share2 aria-hidden className="size-5 shrink-0" />
                Guardar mi enlace
            </Button>
            <p role="status" className={message ? '' : 'sr-only'}>
                {message}
            </p>
            {link && (
                <p className="rounded-lg border border-edge bg-[#f8f9fb] p-3 break-all select-all">
                    {link}
                </p>
            )}
        </Card>
    )
}

const scan = (
    <Button className="w-full" render={<a href="/tickets/escanear" data-sound />}>
        <Camera aria-hidden className="draw size-5 shrink-0" />
        Escanear ticket
    </Button>
)

function List({
    tickets,
    shown,
    onMore,
    ...actions
}: { tickets: Ticket[]; shown: number; onMore: () => void } & Actions) {
    const total = cents(tickets.reduce((sum, ticket) => sum + ticket.amount, 0))
    return (
        <>
            <p className="text-center text-xl font-bold">
                {tickets.length} {tickets.length === 1 ? 'ticket' : 'tickets'} ·{' '}
                <RollingNumber value={total} format={money} suffix=" en total" />
            </p>
            <Spending tickets={tickets} />
            {byMonth(tickets.slice(0, shown)).map(([month, list]) => (
                <section key={month} aria-labelledby={`mes-${month}`}>
                    <h2 id={`mes-${month}`} className={heading}>
                        {month ? monthTitle(month) : 'Sin fecha'}
                    </h2>
                    <ul className="stagger mt-3 flex flex-col gap-4">
                        {list.map((ticket) => (
                            <TicketCard key={ticket.id} ticket={ticket} {...actions} />
                        ))}
                    </ul>
                </section>
            ))}
            {tickets.length > shown && (
                <Button onClick={onMore} variant="outline">
                    Ver más tickets
                </Button>
            )}
            {scan}
        </>
    )
}

/** Cuántos meses caben en el teléfono sin encimar sus nombres. */
const MONTHS = 6

/** Con uno o dos meses bastan los números de cada ticket. */
function Spending({ tickets }: { tickets: Ticket[] }) {
    const spent = new Map(
        byMonth(tickets).map(([month, list]) => [
            month,
            cents(list.reduce((sum, ticket) => sum + ticket.amount, 0)),
        ]),
    )
    const last = tickets[0].day?.slice(0, 7)
    if (!last) return null
    const months = Array.from({ length: MONTHS }, (_, i) => shiftMonth(last, i + 1 - MONTHS)).map(
        (month) => ({ month, spent: spent.get(month) ?? 0 }),
    )
    if (months.filter(({ spent }) => spent > 0).length < 3) return null
    return (
        <section aria-labelledby="por-mes">
            <h2 id="por-mes" className={heading}>
                Tu gasto por mes
            </h2>
            <Card className="mt-3 px-3 pt-1 pb-3">
                <SpendingChart months={months.slice(months.findIndex(({ spent }) => spent > 0))} />
            </Card>
        </section>
    )
}

// En rojo solo lo que falló: lo pendiente se envía solo.
const states: Record<string, { text: string; variant: 'warning' | 'error' }> = {
    pending: { text: 'Pendiente de sumar', variant: 'warning' },
    rejected: { text: 'No pudimos sumarlo', variant: 'error' },
}

function TicketCard({ ticket, back, onCorrect, onDelete }: { ticket: Ticket } & Actions) {
    const returned = back === ticket.id
    const [open, setOpen] = useState(returned)
    const [asking, setAsking] = useState(false)
    const header = useRef<HTMLButtonElement>(null)
    const trash = useRef<HTMLButtonElement>(null)
    const wasAsking = useRef(false)
    const detail = useId()
    const question = useId()
    useEffect(() => {
        if (returned) header.current?.focus()
    }, [returned])
    // Al decir que no, el foco vuelve a «Borrar».
    useEffect(() => {
        if (wasAsking.current && !asking && open) trash.current?.focus()
        wasAsking.current = asking
    }, [asking, open])
    const count = ticket.items.length
    return (
        <li className="ticket">
            <button
                ref={header}
                type="button"
                aria-expanded={open}
                aria-controls={detail}
                onClick={() => {
                    setOpen(!open)
                    setAsking(false)
                }}
                className={`flex min-h-12 w-full cursor-pointer flex-col rounded-t-2xl bg-surface p-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary`}
            >
                <span className="flex w-full flex-wrap items-baseline justify-between gap-x-4 text-xl font-bold">
                    <span className="min-w-0">{ticket.store || 'Tienda sin nombre'}</span>
                    <span className="ml-auto">{money(ticket.amount)}</span>
                </span>
                {ticket.summed && (
                    <span className={`${small} self-end text-muted`}>Suma de los productos</span>
                )}
                <span className={`${small} flex w-full items-center justify-between gap-2`}>
                    <span className="text-muted">
                        {ticket.when} ·{' '}
                        <span className="whitespace-nowrap">
                            {count} {count === 1 ? 'producto' : 'productos'}
                        </span>
                    </span>
                    <ChevronDown
                        aria-hidden
                        className={`size-6 shrink-0 text-muted motion-safe:transition-transform ${open ? 'rotate-180' : ''}`}
                    />
                </span>
                {states[ticket.state] && (
                    <Badge variant={states[ticket.state].variant} className="mt-1">
                        {states[ticket.state].text}
                    </Badge>
                )}
            </button>
            <div
                id={detail}
                inert={!open}
                className={`grid bg-surface motion-safe:transition-[grid-template-rows] motion-safe:duration-300 ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
            >
                <div className="min-h-0 overflow-hidden">
                    <ul className="mx-4 border-t border-dashed border-edge">
                        {ticket.items.map((item, i) => (
                            <li
                                key={i}
                                className={`flex flex-wrap items-start gap-x-4 py-2 ${open ? 'enter' : ''}`}
                                style={{ animationDelay: `${Math.min(i * 40, 320)}ms` }}
                            >
                                <span className="min-w-0 flex-1 basis-24">
                                    <span className="block">{shortName(item.name)}</span>
                                    <span className={`${small} block text-muted`}>
                                        {item.quantity} × {money(item.unitPrice)}
                                    </span>
                                </span>
                                <span className="ml-auto font-semibold">{money(item.total)}</span>
                            </li>
                        ))}
                    </ul>
                    <p className="mx-4 flex flex-wrap justify-between gap-x-4 border-t border-dashed border-edge py-3 text-lg font-bold">
                        <span>Total</span>
                        <span>{money(ticket.amount)}</span>
                    </p>
                    {asking ? (
                        <Alert
                            variant="error"
                            role="group"
                            aria-labelledby={question}
                            className="enter mx-[16px] mb-4 w-auto!"
                        >
                            <p id={question} role="alert">
                                ¿Borrar este ticket? Ya no contará en tu gasto.
                            </p>
                            <Button
                                data-sound
                                onClick={() => onDelete(ticket)}
                                variant="destructive-outline"
                            >
                                Sí, borrar
                            </Button>
                            <Button
                                autoFocus
                                aria-describedby={question}
                                onClick={() => setAsking(false)}
                                variant="outline"
                            >
                                No
                            </Button>
                        </Alert>
                    ) : (
                        <div className="mx-[16px] mb-4 flex flex-wrap gap-2 *:flex-auto *:flex-wrap">
                            <Button onClick={() => onCorrect(ticket)} variant="outline">
                                <Pencil aria-hidden className="size-5 shrink-0" />
                                Corregir
                            </Button>
                            <Button
                                ref={trash}
                                onClick={() => setAsking(true)}
                                variant="destructive-outline"
                            >
                                <Trash2 aria-hidden className="size-5 shrink-0" />
                                Borrar
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </li>
    )
}
