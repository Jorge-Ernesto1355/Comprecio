'use client'

import { Camera, Check, ImageUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cancelScan, scanPhoto } from '@/src/lib/tickets/client'
import { toDraft, type Draft } from '@/src/lib/tickets/draft'
import { applyLearning } from '@/src/lib/tickets/learning'
import type { Progress } from '@/src/lib/tickets/ocr.worker'
import type { Reason } from '@/src/lib/tickets/parse'
import { loadLearned } from '@/src/lib/tickets/storage'
import { Reading } from './reading'
import { Review } from './review'
import { money } from '@/src/lib/tickets/problems'
import { primary, secondary } from './ui'

type State =
    | {
          step: 'start'
          error?: string
          saved?: { items: number; total: number | null }
          /** Se volvió de otra pantalla: el foco necesita un lugar. */
          back?: boolean
      }
    | { step: 'reading'; file: File; progress: Progress }
    | {
          step: 'review'
          draft: Draft
          photo: File
          readStore: string | null
          storeKeys: string[]
      }

export function Scanner() {
    const [state, setState] = useState<State>({ step: 'start' })
    // Cada lectura tiene su turno: una respuesta cancelada no debe pisar la pantalla.
    const turn = useRef(0)

    useEffect(() => cancelScan, [])

    async function scan(file: File | undefined) {
        if (!file) return
        const mine = ++turn.current
        setState({ step: 'reading', file, progress: { stage: 'open' } })
        try {
            const reading = await scanPhoto(file, (progress) => {
                if (mine === turn.current) setState({ step: 'reading', file, progress })
            })
            if (mine !== turn.current) return
            const { ticket, storeKeys } = reading
            const reasons = reading.reasons.map((list): Reason[] => [...list])
            const known = applyLearning(ticket, storeKeys, loadLearned(), (index) =>
                reasons[index].push({ kind: 'learned', read: ticket.items[index].name }),
            )
            setState({
                step: 'review',
                draft: toDraft(ticket, known, { ...reading, reasons }),
                photo: file,
                readStore: ticket.store,
                storeKeys,
            })
        } catch (error) {
            if (mine === turn.current)
                setState({ step: 'start', error: (error as Error).message, back: true })
        }
    }

    function cancel() {
        turn.current++
        cancelScan()
        setState({ step: 'start', back: true })
    }

    if (state.step === 'review')
        return (
            <div>
                <Review
                    initial={state.draft}
                    photo={state.photo}
                    readStore={state.readStore}
                    storeKeys={state.storeKeys}
                    onSaved={(saved) => {
                        window.scrollTo?.(0, 0)
                        setState({ step: 'start', saved })
                    }}
                    onDiscard={() => setState({ step: 'start', back: true })}
                />
            </div>
        )

    if (state.step === 'reading')
        return (
            <div className="enter">
                <Reading file={state.file} progress={state.progress} onCancel={cancel} />
            </div>
        )

    const pick = (label: string, Icon: typeof Camera, style: string, capture?: 'environment') => (
        <label
            className={`${style} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary`}
        >
            <Icon aria-hidden className="size-5" />
            {label}
            <input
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
        </label>
    )

    return (
        <div className="enter flex flex-col gap-4">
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
            <p className="text-muted">
                Toma la foto de frente, con buena luz y con todo el ticket dentro. La foto se lee en
                tu teléfono: no se envía a ningún lado.
            </p>
            {pick('Tomar foto', Camera, primary, 'environment')}
            {pick('Subir una foto', ImageUp, secondary)}
        </div>
    )
}
