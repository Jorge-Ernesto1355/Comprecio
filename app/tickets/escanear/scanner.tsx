'use client'

import { Camera, Check, ImageUp, Lock } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { cancelScan, checkFile, ScanFailure, scanPhoto } from '@/src/lib/tickets/client'
import { toDraft, type Draft } from '@/src/lib/tickets/draft'
import type { ScanErrorCode } from '@/src/lib/tickets/errors'
import { joinReadings } from '@/src/lib/tickets/join'
import { KIND_NOTES } from '@/src/lib/tickets/kind'
import { applyLearning } from '@/src/lib/tickets/learning'
import type { Progress } from '@/src/lib/tickets/ocr.worker'
import type { Reading as Read, Reason } from '@/src/lib/tickets/parse'
import { forgetPending, keepPending, loadPending, type Pending } from '@/src/lib/tickets/pending'
import { applyShared, sharedNames } from '@/src/lib/tickets/shared-names'
import { loadLearned, loadTickets } from '@/src/lib/tickets/storage'
import { findSwaps, type Swap } from '@/src/lib/tickets/swap'
import { syncTickets } from '@/src/lib/tickets/sync'
import { PhotoGuide } from './guide'
import { Reading } from './reading'
import { SwapNotice } from './swap-notice'
import { money } from '@/src/lib/tickets/problems'
import { button, primary, secondary } from './ui'

/** Solo hace falta cuando ya hay un ticket leído. */
const loadReview = () => import('./review').then((file) => file.Review)
const Review = dynamic(loadReview)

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
          saved?: { items: number; total: number | null }
          /** Se volvió de otra pantalla: el foco necesita un lugar. */
          back?: boolean
          /** La foto que no se pudo leer: se puede volver a intentar. */
          retry?: { file: File; force: boolean; label: string }
      }
    | { step: 'reading'; file: File; progress: Progress; base?: Open }
    | Open

const picker =
    'cursor-pointer flex-col gap-0! focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary'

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
    const saving = useRef<ReturnType<typeof setTimeout>>(undefined)

    useEffect(() => cancelScan, [])
    // Se baja con calma después de la pantalla, para que esté aunque luego se vaya la señal.
    useEffect(() => {
        const timer = setTimeout(() => void loadReview().catch(() => {}), 2500)
        return () => clearTimeout(timer)
    }, [])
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
            const shared = await sharedNames(reading.ticket.store)
            if (mine !== turn.current) return
            if (!base) {
                const note = reading.next && 'Hay más de un ticket en la foto. Este es el primero.'
                return setState(open(reading, [file], { note }, shared))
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

    function saved(
        from: Open,
        { id, ...totals }: { id: string; items: number; total: number | null },
    ) {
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

    const swapNotice = swapped && (
        <SwapNotice
            key={swapped.id}
            ticketId={swapped.id}
            swaps={swapped.swaps}
            onClose={() => setSwapped(null)}
        />
    )

    const dragging = useFileDrop(state.step === 'start', (files) => {
        if (files.length > 1)
            setState({ step: 'start', error: 'Suelta una sola foto a la vez.', back: true })
        else scan(files[0])
    })

    if (state.step === 'review')
        return (
            <div className="flex flex-col gap-3">
                {state.note && (
                    <p
                        role="status"
                        className="enter rounded-xl border-2 border-success bg-surface p-3 font-semibold"
                    >
                        {state.note}
                    </p>
                )}
                {state.error && (
                    <p role="alert" className="enter rounded-xl border-2 border-danger p-3">
                        {state.error} Tu ticket sigue como estaba.
                    </p>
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
            <div className="enter">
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

    return (
        <div className="enter flex flex-1 flex-col gap-4">
            {state.error && (
                <p role="alert" className="rounded-xl border-2 border-danger p-3">
                    {state.error}
                </p>
            )}
            {state.retry && (
                <button
                    type="button"
                    className={secondary}
                    onClick={() => void scan(state.retry!.file, undefined, state.retry!.force)}
                >
                    {state.retry.label}
                </button>
            )}
            {pending && !state.retry && (
                <section
                    aria-labelledby="a-medias"
                    className="enter flex flex-col gap-2 rounded-2xl border-2 border-primary bg-surface p-4"
                >
                    <h2 id="a-medias" className="font-semibold">
                        {pending.review ? 'Tienes un ticket a medias' : 'Tienes una foto sin leer'}
                    </h2>
                    <p className="text-sm text-muted">
                        {pending.review
                            ? `${pending.review.draft.store || 'Tienda sin nombre'}. Tus correcciones siguen ahí.`
                            : 'Quedó guardada en este teléfono.'}
                    </p>
                    <button type="button" className={primary} onClick={() => resume(pending)}>
                        {pending.review ? 'Continuar' : 'Leerla ahora'}
                    </button>
                    <button type="button" className={secondary} onClick={forget}>
                        Descartarlo
                    </button>
                </section>
            )}
            {state.saved && (
                <div
                    ref={(node) => node?.focus()}
                    tabIndex={-1}
                    role="status"
                    className="flex flex-col items-center gap-2 rounded-2xl border-2 border-success bg-surface p-4 text-center"
                >
                    <span className="pop-late flex size-14 items-center justify-center rounded-full bg-success text-white">
                        <Check aria-hidden className="size-8" />
                    </span>
                    <p className="font-semibold text-success">
                        Ticket guardado en este dispositivo.
                    </p>
                    <p className="enter tabular-nums">
                        {state.saved.items} {state.saved.items === 1 ? 'producto' : 'productos'}
                        {state.saved.total !== null && ` · ${money(state.saved.total)}`}
                    </p>
                </div>
            )}
            {swapNotice}
            {/* Recién guardado, el aviso ocupa su lugar y los botones siguen a la vista. */}
            {!state.saved && <PhotoGuide />}
            <div className="flex flex-col gap-1.5 text-center text-balance">
                <p className="text-[1.0625rem] leading-snug font-semibold">
                    Toma la foto de frente, con buena luz y con todo el ticket dentro.
                </p>
                <p className="leading-snug text-muted">
                    ¿Es muy largo? Empieza por arriba y luego agregas otra foto.
                </p>
                <p className="leading-snug text-muted">
                    La foto se procesa en tu teléfono: no se envía a ningún lado.
                </p>
                <p className="mt-1 text-sm text-muted">
                    <Lock aria-hidden className="mr-1.5 inline size-4 align-text-bottom" />
                    Procesamiento 100% privado en tu dispositivo
                </p>
            </div>
            <div className="flex flex-col gap-3">
                <label className={`${primary} ${picker} py-2.5`}>
                    <span className="flex items-center gap-2 text-lg leading-snug">
                        <Camera aria-hidden className="size-6" />
                        Tomar foto
                    </span>
                    <span className="text-[0.9375rem] leading-snug font-normal">Usar cámara</span>
                    {input('Tomar foto', 'environment')}
                </label>
                {/* Se puede soltar en toda la página; aquí se ve dónde cae. */}
                <label
                    data-dragging={dragging}
                    className={`${button} ${picker} group border-2 border-dashed border-primary bg-surface py-4 text-primary-deep transition hover:bg-primary-soft data-[dragging=true]:scale-[1.03] data-[dragging=true]:border-solid data-[dragging=true]:bg-primary-soft data-[dragging=true]:shadow-lg`}
                >
                    <span
                        aria-hidden
                        className={`mb-1.5 flex size-12 items-center justify-center rounded-full transition motion-reduce:transition-none ${dragging ? 'hover-bob bg-primary text-white' : 'bg-primary-soft group-hover:-translate-y-0.5'}`}
                    >
                        <ImageUp className="size-6" />
                    </span>
                    <span className="text-lg leading-snug">
                        {dragging ? 'Suelta la foto aquí' : 'Subir una foto'}
                    </span>
                    <span className="text-center text-[0.9375rem] leading-snug font-normal text-muted group-data-[dragging=true]:invisible">
                        {/* Con el dedo no se arrastra: ahí se dice otra cosa. */}
                        <span className="hidden pointer-fine:inline">
                            Arrástrala aquí o haz clic para elegirla
                        </span>
                        <span className="pointer-fine:hidden">
                            Toca para elegirla de tu galería
                        </span>
                    </span>
                    {input('Subir una foto')}
                </label>
            </div>
            <p className="-mx-5 mt-auto flex items-center justify-center gap-2 border-t border-line px-5 pt-3 text-sm leading-snug text-muted">
                <Lock aria-hidden className="size-4 shrink-0" />
                Al guardar solo compartimos la tienda, su ciudad, la fecha, los productos y sus
                precios, sin tu nombre.
            </p>
        </div>
    )
}
