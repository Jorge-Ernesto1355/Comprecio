'use client'

import { Flag } from 'lucide-react'
import { useRef, useState } from 'react'
import { explain, REASONS, reportPrice, type ReportReason } from '@/src/lib/account'
import { Button } from '../../_ui/button'
import { Alert } from '../../_ui/alert'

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
            <Button
                ref={trigger}
                aria-expanded={state !== 'closed'}
                aria-label={`Reportar el precio de ${store}`}
                onClick={() => setState(state === 'closed' ? 'open' : 'closed')}
                variant="link"
                size="text"
                className="-ml-2 text-[0.9375rem]!"
            >
                <Flag aria-hidden className="size-4" />
                Reportar
            </Button>
            {state !== 'closed' && (
                <div
                    role="group"
                    aria-label="¿Qué está mal?"
                    className="enter flex flex-col gap-2 border-t border-line pt-3"
                >
                    <p className="font-semibold">¿Qué está mal?</p>
                    {Object.entries(REASONS).map(([reason, label]) => (
                        <Button
                            key={reason}
                            aria-disabled={state === 'sending'}
                            onClick={() => void send(reason as ReportReason)}
                            variant="outline"
                        >
                            {label}
                        </Button>
                    ))}
                    {error && <Alert variant="error">{error}</Alert>}
                    <Button
                        onClick={() => {
                            setState('closed')
                            trigger.current?.focus()
                        }}
                        variant="link"
                        size="text"
                    >
                        Cancelar
                    </Button>
                </div>
            )}
        </>
    )
}
