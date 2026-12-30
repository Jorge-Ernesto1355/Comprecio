'use client'

import { Camera, Check, ImageUp, Lock } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { cancelScan, scanPhoto } from '@/src/lib/tickets/client'
import { toDraft, type Draft } from '@/src/lib/tickets/draft'
import { joinReadings } from '@/src/lib/tickets/join'
import { applyLearning } from '@/src/lib/tickets/learning'
import type { Progress } from '@/src/lib/tickets/ocr.worker'
import type { Reading as Read, Reason } from '@/src/lib/tickets/parse'
import { loadLearned, loadTickets } from '@/src/lib/tickets/storage'
import { findSwaps, type Swap } from '@/src/lib/tickets/swap'
import { syncTickets } from '@/src/lib/tickets/sync'
import { PhotoGuide } from './guide'
import { Reading } from './reading'
import { Review } from './review'
import { SwapNotice } from './swap-notice'
import { money } from '@/src/lib/tickets/problems'
import { button, primary } from './ui'

/** Un ticket leído, abierto para revisarlo. */
interface Open {
    step: 'review'
    key: number
    reading: Read
    photos: File[]
    draft: Draft
    note?: string
    error?: string
}

type State =
    | {
          step: 'start'
          error?: string
          saved?: { items: number; total: number | null }
          /** Se volvió de otra pantalla: el foco necesita un lugar. */
          back?: boolean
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

function open(reading: Read, photos: File[], say: Pick<Open, 'note' | 'error'> = {}): Open {
    const { ticket, storeKeys } = reading
    const reasons = reading.reasons.map((list): Reason[] => [...list])
    const known = applyLearning(ticket, storeKeys, loadLearned(), (index) =>
        reasons[index].push({ kind: 'learned', read: ticket.items[index].name }),
    )
    const draft = toDraft(ticket, known, { ...reading, reasons })
    return { step: 'review', key: ++opened, reading, photos, draft, ...say }
}

export function Scanner() {
    const [state, setState] = useState<State>({ step: 'start' })
    // Aparte del paso: puede llegar cuando ya se revisa el segundo ticket de la foto.
    const [swapped, setSwapped] = useState<{ id: string; swaps: Swap[] } | null>(null)
    // Cada lectura tiene su turno: una respuesta cancelada no debe pisar la pantalla.
    const turn = useRef(0)

    useEffect(() => cancelScan, [])

    /** Con `base`, la foto es otra parte de ese mismo ticket. */
    async function scan(file: File | undefined, base?: Open) {
        if (!file) return
        const mine = ++turn.current
        if (!base) setSwapped(null)
        setState({ step: 'reading', file, progress: { stage: 'open' }, base })
        try {
            const reading = await scanPhoto(file, (progress) => {
                if (mine === turn.current) setState({ step: 'reading', file, progress, base })
            })
            if (mine !== turn.current) return
            if (!base) {
                const note = reading.next && 'Hay más de un ticket en la foto. Este es el primero.'
                return setState(open(reading, [file], { note }))
            }
            const photos = [...base.photos, file]
            const joined = joinReadings(base.reading, reading)
            setState(open(joined, photos, { note: `Juntamos ${photos.length} fotos.` }))
        } catch (error) {
            if (mine !== turn.current) return
            const { message } = error as Error
            // Una foto mala no echa a perder lo que ya se había leído.
            if (base) setState(open(base.reading, base.photos, { error: message }))
            else setState({ step: 'start', error: message, back: true })
        }
    }

    function cancel() {
        turn.current++
        cancelScan()
        const base = state.step === 'reading' && state.base
        setState(base || { step: 'start', back: true })
    }

    /** El siguiente ticket de la misma foto, o null si ya no hay. */
    const following = ({ reading, photos }: Open, note: string) =>
        reading.next ? open(reading.next, photos, { note }) : null

    function saved(
        from: Open,
        { id, ...totals }: { id: string; items: number; total: number | null },
    ) {
        window.scrollTo?.(0, 0)
        const next = following(from, 'Ticket guardado. Ahora revisa el otro de la foto.')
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
                    onSaved={(result) => saved(state, result)}
                    onDiscard={() =>
                        setState(
                            following(state, 'Este es el otro ticket de la foto.') ?? {
                                step: 'start',
                                back: true,
                            },
                        )
                    }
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
                Al guardar solo compartimos la tienda, la fecha, los productos y sus precios, sin tu
                nombre.
            </p>
        </div>
    )
}
