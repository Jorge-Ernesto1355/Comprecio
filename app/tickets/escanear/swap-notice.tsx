'use client'

import { ArrowUpDown, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { money } from '@/src/lib/tickets/problems'
import { loadTickets, replaceTicket, StorageError } from '@/src/lib/tickets/storage'
import { swapItems, type Swap } from '@/src/lib/tickets/swap'
import { syncTickets } from '@/src/lib/tickets/sync'
import { Button } from '../../_ui/button'
import { Alert } from '../../_ui/alert'
import { Card } from '../../_ui/card'

/** Pregunta por los precios que parecen estar en el renglón de al lado. Nada cambia solo. */
export function SwapNotice({
    ticketId,
    swaps,
    onClose,
    onReplaced,
}: {
    ticketId: string
    swaps: Swap[]
    onClose: () => void
    onReplaced: (before: string, after: string) => void
}) {
    const [id, setId] = useState(ticketId)
    const [done, setDone] = useState(false)
    const [error, setError] = useState('')
    const ticket = loadTickets().find((saved) => saved.id === id)
    const [before] = useState(ticket?.items ?? [])
    if (!ticket) return null

    function change() {
        try {
            // Al deshacer vuelve lo que había, también la oferta que el cambio quitó.
            const items = done ? before : swapItems(before, swaps)
            const next = replaceTicket(id, { ...ticket!, items }).id
            setId(next)
            onReplaced(id, next)
            setDone(!done)
            setError('')
            void syncTickets()
        } catch (cause) {
            setError(cause instanceof StorageError ? cause.message : 'No se pudieron cambiar.')
        }
    }

    return (
        <Card
            className="enter flex flex-col gap-2 p-4"
            render={<section aria-labelledby="cambiados" />}
        >
            <h2 id="cambiados" className="font-semibold">
                {done ? 'Listo, los cambiamos' : '¿Estos precios están cambiados de lugar?'}
            </h2>
            {!done && (
                <p className="text-sm text-muted">
                    Otras personas pagan casi lo contrario. Compáralos con tu ticket.
                </p>
            )}
            <ul className="divide-y divide-line">
                {swaps.map((swap) => (
                    <li key={swap.items[0]} className="py-2">
                        {swap.items.map((i) => (
                            <span key={i} className="flex justify-between gap-3">
                                <span className="min-w-0 break-words">{ticket.items[i].name}</span>
                                <span className="shrink-0 font-semibold tabular-nums">
                                    {money(ticket.items[i].total)}
                                </span>
                            </span>
                        ))}
                    </li>
                ))}
            </ul>
            {error && <Alert variant="error">{error}</Alert>}
            <Button onClick={change} variant="outline">
                {done ? (
                    <Undo2 aria-hidden className="size-5" />
                ) : (
                    <ArrowUpDown aria-hidden className="size-5" />
                )}
                {done ? 'Deshacer' : 'Sí, cambiarlos'}
            </Button>
            <Button onClick={onClose} variant="outline">
                {done ? 'Cerrar' : 'No, están bien'}
            </Button>
        </Card>
    )
}
