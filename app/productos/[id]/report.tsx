'use client'

import { Flag } from 'lucide-react'
import { useRef, useState } from 'react'
import { explain, REASONS, reportPrice, type ReportReason } from '@/src/lib/account'
import { outline } from '../../_home/ui'
import { tertiary } from '../../tickets/escanear/ui'

/** Avisar de un precio malo. No lo quita: lo revisa una persona. */
export function ReportPrice({
    productId,
    store,
    price,
}: {
    productId: string
    store: string
    price: number
}) {
    const [state, setState] = useState<'closed' | 'open' | 'sending' | 'done'>('closed')
    const [error, setError] = useState('')
    const trigger = useRef<HTMLButtonElement>(null)

    async function send(reason: ReportReason) {
        if (state === 'sending') return
        setState('sending')
        setError('')
        try {
            await reportPrice({ productId, store, price, reason })
            setState('done')
        } catch (cause) {
            setError(explain(cause))
            setState('open')
        }
    }

    if (state === 'done')
        return (
            <span role="status" className="enter mt-2 block font-medium text-success">
                Gracias. Una persona lo va a revisar.
            </span>
        )
    return (
        <>
            <button
                ref={trigger}
                type="button"
                aria-expanded={state !== 'closed'}
                aria-label={`Reportar el precio de ${store}`}
                className={`${tertiary} -ml-2 text-[0.9375rem]`}
                onClick={() => setState(state === 'closed' ? 'open' : 'closed')}
            >
                <Flag aria-hidden className="size-4" />
                Reportar
            </button>
            {state !== 'closed' && (
                <div
                    role="group"
                    aria-label="¿Qué está mal?"
                    className="enter flex flex-col gap-2 border-t border-line pt-3"
                >
                    <p className="font-semibold">¿Qué está mal?</p>
                    {Object.entries(REASONS).map(([reason, label]) => (
                        <button
                            key={reason}
                            type="button"
                            aria-disabled={state === 'sending'}
                            className={outline}
                            onClick={() => void send(reason as ReportReason)}
                        >
                            {label}
                        </button>
                    ))}
                    {error && <p role="alert">{error}</p>}
                    <button
                        type="button"
                        className={tertiary}
                        onClick={() => {
                            setState('closed')
                            trigger.current?.focus()
                        }}
                    >
                        Cancelar
                    </button>
                </div>
            )}
        </>
    )
}
