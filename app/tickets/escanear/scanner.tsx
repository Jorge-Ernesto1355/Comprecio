'use client'

import { Camera, ImageUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cancelScan, scanPhoto } from '@/src/lib/tickets/client'
import { toDraft, type Draft } from '@/src/lib/tickets/draft'
import { applyLearning } from '@/src/lib/tickets/learning'
import { loadLearned } from '@/src/lib/tickets/storage'
import { primary, Review, secondary } from './review'

type State =
    | { step: 'start'; error?: string; saved?: boolean }
    | { step: 'reading'; label: string; percent: number | null }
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
        setState({ step: 'reading', label: 'Abriendo la foto', percent: null })
        try {
            const { ticket, storeKeys } = await scanPhoto(file, (label, percent) => {
                if (mine === turn.current) setState({ step: 'reading', label, percent })
            })
            if (mine !== turn.current) return
            const known = applyLearning(ticket, storeKeys, loadLearned())
            setState({
                step: 'review',
                draft: toDraft(ticket, known),
                photo: file,
                readStore: ticket.store,
                storeKeys,
            })
        } catch (error) {
            if (mine === turn.current) setState({ step: 'start', error: (error as Error).message })
        }
    }

    function cancel() {
        turn.current++
        cancelScan()
        setState({ step: 'start' })
    }

    if (state.step === 'review')
        return (
            <Review
                initial={state.draft}
                photo={state.photo}
                readStore={state.readStore}
                storeKeys={state.storeKeys}
                onSaved={() => setState({ step: 'start', saved: true })}
                onDiscard={() => setState({ step: 'start' })}
            />
        )

    if (state.step === 'reading')
        return (
            <div className="flex flex-col gap-4">
                <p role="status" className="font-semibold">
                    {state.label}
                </p>
                <progress
                    className="h-3 w-full accent-primary"
                    max={100}
                    value={state.percent ?? undefined}
                    aria-label={state.label}
                />
                <button type="button" className={secondary} onClick={cancel}>
                    Cancelar
                </button>
            </div>
        )

    const pick = (label: string, Icon: typeof Camera, style: string, capture?: 'environment') => (
        <label
            className={`${style} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary`}
        >
            <Icon aria-hidden className="size-5" />
            {label}
            <input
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
        <div className="flex flex-col gap-4">
            {state.error && (
                <p role="alert" className="rounded-xl border-2 border-danger p-3">
                    {state.error}
                </p>
            )}
            {state.saved && (
                <p role="status" className="rounded-xl border border-success p-3 text-success">
                    Ticket guardado en este dispositivo.
                </p>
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
