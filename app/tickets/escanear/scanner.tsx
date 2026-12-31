'use client'

import { Camera, ImageUp, Lock } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { loadCity, saveCity } from '@/src/lib/city'
import { isCertain } from '@/src/lib/tickets/certain'
import {
    cancelScan,
    checkFile,
    preloadReader,
    ScanFailure,
    scanPhoto,
} from '@/src/lib/tickets/client'
import { savedDraft, toDraft, toResult, type Draft } from '@/src/lib/tickets/draft'
import type { ScanErrorCode } from '@/src/lib/tickets/errors'
import { joinReadings } from '@/src/lib/tickets/join'
import { KIND_NOTES } from '@/src/lib/tickets/kind'
import { applyLearning } from '@/src/lib/tickets/learning'
import type { Progress } from '@/src/lib/tickets/ocr.worker'
import type { Reading as Read, Reason } from '@/src/lib/tickets/parse'
import { readerSaved } from '@/src/lib/tickets/model'
import { forgetPending, keepPending, loadPending, type Pending } from '@/src/lib/tickets/pending'
import { applyShared, sharedNames } from '@/src/lib/tickets/shared-names'
import { deleteTicket, loadLearned, loadTickets, saveTicket } from '@/src/lib/tickets/storage'
import { findSwaps, type Swap } from '@/src/lib/tickets/swap'
import { syncTickets } from '@/src/lib/tickets/sync'
import { PhotoGuide } from './guide'
import { Review, usePreloadedReview } from './lazy-review'
import { MODEL_MB, Reading } from './reading'
import { Result, type Saved } from './result'
import { SwapNotice } from './swap-notice'
import { ActionBar } from '../../_home/ui'
import { Button } from '../../_ui/button'
import { Alert } from '../../_ui/alert'
import { Card } from '../../_ui/card'

/** Un ticket leído, abierto para revisarlo. */
interface Open {
    step: 'review'
    key: number
    reading: Read
    photos: File[]
    draft: Draft
    note?: string
    error?: string
    /** Venía guardado a medias: ya tiene correcciones. */
    resumed?: boolean
}

type State =
    | {
          step: 'start'
          error?: string
          saved?: Saved
          note?: string
          /** Se volvió de otra pantalla: el foco necesita un lugar. */
          back?: boolean
          /** La foto que no se pudo leer: se puede volver a intentar. */
          retry?: { file: File; force: boolean; label: string }
      }
    | { step: 'reading'; file: File; progress: Progress; base?: Open }
    | Open

/**
 * Archivos soltados en cualquier parte de la página. Siempre se atrapan: si no, el navegador
 * abre la foto y se pierde lo que se estaba revisando.
 */
function useFileDrop(active: boolean, onDrop: (files: FileList) => void) {
    const [dragging, setDragging] = useState(false)
    const over = useEffectEvent((data: DataTransfer) => {
        data.dropEffect = active ? 'copy' : 'none'
        setDragging(active)
    })
    const drop = useEffectEvent((files: FileList) => {
        setDragging(false)
        if (active && files.length) onDrop(files)
    })
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>
        const handle = (event: DragEvent) => {
            const data = event.dataTransfer
            if (!data?.types.includes('Files')) return
            event.preventDefault()
            clearTimeout(timer)
            if (event.type === 'drop') return drop(data.files)
            over(data)
            // `dragover` se repite mientras haya algo encima; al salir solo deja de llegar.
            timer = setTimeout(() => setDragging(false), 400)
        }
        window.addEventListener('dragover', handle)
        window.addEventListener('drop', handle)
        return () => {
            clearTimeout(timer)
            window.removeEventListener('dragover', handle)
            window.removeEventListener('drop', handle)
        }
    }, [])
    return dragging
}

let opened = 0

/** Estable: el foco llega al aparecer y no se roba en cada dibujo. */
const focusNode = (node: HTMLElement | null) => node?.focus()

const noNames = new Map<string, string>()

function open(
    reading: Read,
    photos: File[],
    say: Pick<Open, 'note' | 'error'> = {},
    shared = noNames,
): Open {
    const { ticket, storeKeys } = reading
    const reasons = reading.reasons.map((list): Reason[] => [...list])
    const own = applyLearning(ticket, storeKeys, loadLearned(), (index) =>
        reasons[index].push({ kind: 'learned', read: ticket.items[index].name }),
    )
    const known = applyShared(ticket, own, shared, reasons)
    const draft = toDraft(ticket, known, { ...reading, reasons })
    const note = [say.note, KIND_NOTES[reading.kind]].filter(Boolean).join(' ')
    return { step: 'review', key: ++opened, reading, photos, draft, ...say, ...(note && { note }) }
}

/** Lo que falló no fue la foto: vale la pena conservarla. */
const KEEP: ScanErrorCode[] = ['offline', 'model', 'start', 'failed']
const RETRY: Partial<Record<ScanErrorCode, string>> = {
    blurry: 'Leerla de todos modos',
    dark: 'Leerla de todos modos',
    offline: 'Leer la foto ahora',
    model: 'Volver a intentar con esta foto',
    start: 'Volver a intentar con esta foto',
    failed: 'Volver a intentar con esta foto',
}

export function Scanner() {
    const [state, setState] = useState<State>({ step: 'start' })
    // Aparte del paso: puede llegar cuando ya se revisa el segundo ticket de la foto.
    const [swapped, setSwapped] = useState<{ id: string; swaps: Swap[] } | null>(null)
    // Cada lectura tiene su turno: una respuesta cancelada no debe pisar la pantalla.
    const turn = useRef(0)

    const [pending, setPending] = useState<Pending | null>(null)
    const [dropping, setDropping] = useState(false)
    const saving = useRef<ReturnType<typeof setTimeout>>(undefined)
    /** El ticket que se guardó solo y la persona abrió para corregir. */
    const [correcting, setCorrecting] = useState<{
        id: string
        draft: Draft
        store: string | null
    } | null>(null)
    const [photos, setPhotos] = useState<File[]>([])
    const [firstTime, setFirstTime] = useState(false)

    useEffect(() => cancelScan, [])
    useEffect(() => {
        let gone = false
        void readerSaved().then((saved) => {
            if (gone || saved) return
            setFirstTime(true)
            // Solo se baja sin pedirlo cuando consta que no son datos del celular.
            const { connection: net } = navigator as {
                connection?: { type?: string; saveData?: boolean }
            }
            if (!net?.saveData && (net?.type === 'wifi' || net?.type === 'ethernet'))
                preloadReader()
        })
        return () => {
            gone = true
        }
    }, [])
    usePreloadedReview()
    useEffect(() => {
        let gone = false
        void loadPending().then((found) => !gone && setPending(found))
        return () => {
            gone = true
        }
    }, [])

    /** Lo corregido se guarda solo, para que cerrar la app no lo pierda. */
    function keep({ reading, photos }: Open, draft: Draft) {
        clearTimeout(saving.current)
        saving.current = setTimeout(() => void keepPending(photos, { reading, draft }), 400)
    }
    function forget() {
        clearTimeout(saving.current)
        setPending(null)
        setDropping(false)
        void forgetPending()
    }
    function resume({ photos, review }: Pending) {
        setPending(null)
        if (!review) return void scan(photos[0])
        setState({
            step: 'review',
            key: ++opened,
            reading: review.reading,
            photos,
            draft: review.draft,
            note: 'Sigue donde te quedaste.',
            resumed: true,
        })
    }

    /** Con `base`, la foto es otra parte de ese mismo ticket. */
    async function scan(file: File | undefined, base?: Open, force = false) {
        if (!file) return
        const mine = ++turn.current
        if (!base) {
            setSwapped(null)
            setPending(null)
            // Antes de leer: si la app se cierra o no hay señal, la foto no se pierde.
            if (!checkFile(file)) void keepPending([file])
        }
        setState({ step: 'reading', file, progress: { stage: 'open' }, base })
        try {
            const reading = await scanPhoto(
                file,
                (progress) => {
                    if (mine === turn.current) setState({ step: 'reading', file, progress, base })
                },
                force,
            )
            if (mine !== turn.current) return
            // Ya leyó: el lector está en el teléfono.
            setFirstTime(false)
            const shared = await sharedNames(reading.ticket.store)
            if (mine !== turn.current) return
            if (!base) {
                const note = reading.next && 'Hay más de un ticket en la foto. Este es el primero.'
                const first = open(reading, [file], { note }, shared)
                // Sin ninguna duda se guarda sola; una foto que hubo que forzar ya es una duda.
                if (!force && isCertain(reading, first.draft, loadTickets()) && saveAlone(first))
                    return
                return setState(first)
            }
            const photos = [...base.photos, file]
            const joined = joinReadings(base.reading, reading)
            const note = `Juntamos ${photos.length} fotos.`
            setState(open(joined, photos, { note }, shared))
        } catch (error) {
            if (mine !== turn.current) return
            const { message } = error as Error
            // Una foto mala no echa a perder lo que ya se había leído.
            if (base) return setState(open(base.reading, base.photos, { error: message }))
            const code = error instanceof ScanFailure ? error.code : 'failed'
            const label = RETRY[code]
            const retry = label ? { file, label, force: !KEEP.includes(code) } : undefined
            if (!KEEP.includes(code)) void forgetPending()
            setState({ step: 'start', error: message, back: true, retry })
        }
    }

    function cancel() {
        turn.current++
        cancelScan()
        const base = state.step === 'reading' && state.base
        if (!base) forget()
        setState(base || { step: 'start', back: true })
    }

    /** El siguiente ticket de la misma foto, o null si ya no hay. */
    const following = ({ reading, photos }: Open, note: string) =>
        reading.next ? open(reading.next, photos, { note }) : null

    /** Cada ticket abierto se guarda a medias hasta que se guarda bien o se descarta. */
    const opened_ = state.step === 'review' ? state : null
    const openKey = opened_?.key
    useEffect(() => {
        if (opened_) keep(opened_, opened_.draft)
        // Solo al abrir otro: los cambios llegan por `onDraft`.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openKey])

    /** false si no se pudo: la revisión de siempre lo explica al tocar «Guardar». */
    function saveAlone(from: Open) {
        const result = toResult(from.draft)
        try {
            // Nadie corrigió nada: no hay nada que aprender.
            const { id } = saveTicket(result, {
                keys: [],
                readStore: null,
                store: null,
                names: [],
            })
            if (result.city && !loadCity()) saveCity(result.city)
            setPhotos(from.photos)
            saved(from, { id, items: result.items.length, total: result.total, auto: true })
            return true
        } catch (cause) {
            console.error(cause)
            return false
        }
    }

    function saved(from: Open, totals: Saved) {
        const { id } = totals
        window.scrollTo?.(0, 0)
        const next = following(from, 'Ticket guardado. Ahora revisa el otro de la foto.')
        if (!next) forget()
        setState(next ?? { step: 'start', saved: totals })
        // En segundo plano: el ticket ya quedó guardado en el teléfono.
        void syncTickets()
        const ticket = loadTickets().find((one) => one.id === id)
        if (ticket)
            void findSwaps(ticket).then((swaps) => {
                if (swaps.length) setSwapped({ id, swaps })
            })
    }

    /** El ticket se volvió a guardar con otro id. */
    const replaced = (before: string, after: string) =>
        setState((now) =>
            now.step === 'start' && now.saved?.id === before
                ? { ...now, saved: { ...now.saved, id: after } }
                : now,
        )

    function correct(id: string) {
        const ticket = loadTickets().find((one) => one.id === id)
        if (!ticket) return
        setSwapped(null)
        setCorrecting({ id, draft: savedDraft(ticket), store: ticket.store })
    }

    /** Falla si no se pudo borrar; lo explica quien lo pidió. */
    function erase(id: string) {
        deleteTicket(id)
        void syncTickets()
        setSwapped(null)
        window.scrollTo?.(0, 0)
        setState({ step: 'start', note: 'Ticket borrado.' })
    }

    const swapNotice = swapped && (
        <SwapNotice
            key={swapped.id}
            ticketId={swapped.id}
            swaps={swapped.swaps}
            onClose={() => setSwapped(null)}
            onReplaced={replaced}
        />
    )

    const dragging = useFileDrop(state.step === 'start' && !correcting, (files) => {
        if (files.length > 1)
            setState({ step: 'start', error: 'Suelta una sola foto a la vez.', back: true })
        else scan(files[0])
    })

    if (correcting)
        return (
            <div className="flex flex-1 flex-col gap-3">
                <Review
                    savedId={correcting.id}
                    initial={correcting.draft}
                    photos={photos}
                    readStore={correcting.store}
                    storeKeys={[]}
                    onSaved={(result) => {
                        setCorrecting(null)
                        window.scrollTo?.(0, 0)
                        setState({ step: 'start', saved: result, note: 'Cambios guardados.' })
                        void syncTickets()
                    }}
                    onDiscard={() => setCorrecting(null)}
                />
            </div>
        )

    if (state.step === 'review')
        return (
            <div className="flex flex-1 flex-col gap-3">
                {state.note && (
                    <Alert variant="success" className="enter font-semibold">
                        {state.note}
                    </Alert>
                )}
                {state.error && (
                    <Alert variant="error" className="enter">
                        <p>{state.error} Tu ticket sigue como estaba.</p>
                    </Alert>
                )}
                {swapNotice}
                <Review
                    key={state.key}
                    initial={state.draft}
                    photos={state.photos}
                    readStore={state.reading.ticket.store}
                    storeKeys={state.reading.storeKeys}
                    resumed={state.resumed}
                    onDraft={(draft) => keep(state, draft)}
                    onSaved={(result) => saved(state, result)}
                    onDiscard={() => {
                        const next = following(state, 'Este es el otro ticket de la foto.')
                        if (!next) forget()
                        setState(next ?? { step: 'start', back: true })
                    }}
                    onMore={(file) => void scan(file, state)}
                />
            </div>
        )

    if (state.step === 'reading')
        return (
            <div className="enter flex flex-1 flex-col">
                <Reading file={state.file} progress={state.progress} onCancel={cancel} />
            </div>
        )

    const input = (label: string, capture?: 'environment') => (
        <input
            aria-label={label}
            // En el campo y no en la etiqueta: así suena una vez, con dedo o teclado.
            data-sound={capture ? true : undefined}
            ref={state.back && capture ? (node) => node?.focus() : undefined}
            type="file"
            accept="image/*"
            capture={capture}
            className="sr-only"
            onChange={(event) => {
                scan(event.target.files?.[0])
                // Permite volver a elegir la misma foto después de un error.
                event.target.value = ''
            }}
        />
    )

    // Al abrir la página el texto se ve de inmediato; se anima solo al volver a este paso.
    const again = state.back || state.saved || state.error
    return (
        <div className={`${again ? 'enter ' : ''}flex flex-1 flex-col gap-4`}>
            {state.error && <Alert variant="error">{state.error}</Alert>}
            {state.retry && (
                <Button
                    onClick={() => void scan(state.retry!.file, undefined, state.retry!.force)}
                    variant="outline"
                >
                    {state.retry.label}
                </Button>
            )}
            {pending && !state.retry && (
                <Card
                    tone="accent"
                    className="enter flex flex-col gap-2 p-4"
                    render={<section aria-labelledby="a-medias" />}
                >
                    <h2 id="a-medias" className="font-semibold">
                        {pending.review ? 'Tienes un ticket a medias' : 'Tienes una foto sin leer'}
                    </h2>
                    <p className="text-sm text-muted">
                        {pending.review
                            ? `${pending.review.draft.store || 'Tienda sin nombre'}. Tus correcciones siguen ahí.`
                            : 'Quedó guardada en este teléfono.'}
                    </p>
                    <Button onClick={() => resume(pending)}>
                        {pending.review ? 'Continuar' : 'Leerla ahora'}
                    </Button>
                    {dropping ? (
                        <div className="enter mt-2 flex flex-col gap-2 border-t border-line pt-3">
                            <p role="alert">
                                {pending.review
                                    ? 'Se perderá el ticket con lo que corregiste.'
                                    : 'Se perderá la foto.'}
                            </p>
                            <Button onClick={forget} variant="destructive-outline">
                                Sí, descartar
                            </Button>
                            <Button autoFocus onClick={() => setDropping(false)} variant="outline">
                                No
                            </Button>
                        </div>
                    ) : (
                        <Button onClick={() => setDropping(true)} variant="outline">
                            Descartarlo
                        </Button>
                    )}
                </Card>
            )}
            {state.note && (
                <Alert
                    // Sin resultado, el aviso es lo que queda a la vista: ahí va el foco.
                    ref={state.saved ? undefined : focusNode}
                    tabIndex={-1}
                    variant="success"
                    className="font-semibold"
                >
                    {state.note}
                </Alert>
            )}
            {state.saved && (
                <Result
                    saved={state.saved}
                    // Primero se contesta lo de los precios cambiados: los dos guardan el ticket.
                    askCity={!swapped}
                    onReplaced={replaced}
                    onCorrect={correct}
                    onDelete={erase}
                />
            )}
            {swapNotice}
            {/* Recién guardado, el aviso ocupa su lugar y los botones siguen a la vista. */}
            {!state.saved && <PhotoGuide />}
            {!state.saved && (
                <div className="flex flex-col gap-1.5 text-center text-balance">
                    <h2 className="font-display text-2xl font-bold">Revisa tu súper</h2>
                    <p className="text-[1.0625rem] leading-snug font-semibold">
                        Toma la foto y te decimos qué te subió y qué estaba más barato.
                    </p>
                    {firstTime && (
                        <p className="leading-snug text-muted">
                            La primera vez se descarga el lector ({MODEL_MB} MB).
                        </p>
                    )}
                    <p className="leading-snug text-muted">
                        De frente, con buena luz y con todo el ticket. Si es muy largo, empieza por
                        arriba y luego agregas otra foto.
                    </p>
                </div>
            )}
            <p className="flex items-start gap-2 pb-3 text-sm leading-snug text-muted">
                <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
                La foto no sale de tu teléfono. Si la cuenta cuadra, se guarda sola y compartimos la
                tienda, su ciudad, la fecha, los productos y sus precios, sin tu nombre.
            </p>
            {/* Se puede soltar en toda la página; en la barra se ve dónde cae. */}
            <ActionBar>
                <div className="flex flex-wrap gap-2 *:flex-1 *:basis-48">
                    <Button size="lg" render={<label />}>
                        <span className="flex items-center gap-2 text-lg leading-snug">
                            <Camera aria-hidden className="size-6" />
                            Tomar foto
                        </span>
                        {input('Tomar foto', 'environment')}
                    </Button>
                    <Button
                        variant="outline"
                        className="flex-col gap-0.5! border-dashed data-[dragging=true]:border-solid data-[dragging=true]:border-primary data-[dragging=true]:bg-primary-soft"
                        render={<label data-dragging={dragging} />}
                    >
                        <span className="flex items-center gap-2 leading-snug">
                            <ImageUp
                                aria-hidden
                                className={`size-5 ${dragging ? 'hover-bob' : ''}`}
                            />
                            {dragging ? 'Suelta la foto aquí' : 'Subir una foto'}
                        </span>
                        {/* Con el dedo no se arrastra. */}
                        <span className="hidden text-center text-[0.9375rem] leading-snug font-normal text-muted pointer-fine:inline">
                            Arrástrala aquí o haz clic para elegirla
                        </span>
                        {input('Subir una foto')}
                    </Button>
                </div>
            </ActionBar>
        </div>
    )
}
