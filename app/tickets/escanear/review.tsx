'use client'

import { Check, Plus, Trash2, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
    arithmeticFails,
    draftMatches,
    draftSum,
    emptyItem,
    findProblem,
    parseAmount,
    toResult,
    type Draft,
    type DraftItem,
} from '@/src/lib/tickets/draft'
import { saveTicket, StorageError } from '@/src/lib/tickets/storage'

export const button =
    'flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
export const primary = `${button} bg-primary text-white hover:bg-primary-deep`
export const secondary = `${button} border border-edge bg-surface text-primary-deep hover:bg-primary-soft`

const input =
    'min-h-11 w-full min-w-0 rounded-lg border border-edge bg-surface px-2 text-base focus-visible:outline-2 focus-visible:outline-primary'

const money = (value: number) =>
    value.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })

function Field({
    id,
    label,
    value,
    onChange,
    ...props
}: {
    id: string
    label: string
    value: string
    onChange: (value: string) => void
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'>) {
    return (
        <label htmlFor={id} className="flex min-w-0 flex-col gap-1 text-sm text-muted">
            {label}
            <input
                {...props}
                id={id}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className={`${input} text-foreground`}
            />
        </label>
    )
}

/** La foto se muestra desde el teléfono; su URL local se libera al salir de la revisión. */
function Photo({ file }: { file: File }) {
    const [big, setBig] = useState(false)
    const show = useCallback(
        (img: HTMLImageElement | null) => {
            if (!img) return
            const url = URL.createObjectURL(file)
            img.src = url
            return () => URL.revokeObjectURL(url)
        },
        [file],
    )
    return (
        <details className="rounded-xl border border-edge bg-surface">
            <summary className="flex min-h-11 cursor-pointer items-center px-3 font-semibold text-primary-deep">
                Ver la foto del ticket
            </summary>
            <div className="flex flex-col gap-2 p-2">
                <button type="button" className={secondary} onClick={() => setBig(!big)}>
                    {big ? 'Reducir foto' : 'Ampliar foto'}
                </button>
                <div tabIndex={0} className="max-h-[60vh] overflow-auto">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        ref={show}
                        alt="Foto de tu ticket"
                        className={big ? 'w-[250%] max-w-none' : 'w-full'}
                    />
                </div>
            </div>
        </details>
    )
}

const focus = (id: string) => document.getElementById(id)?.focus()

export function Review({
    initial,
    photo,
    readStore,
    storeKeys,
    onSaved,
    onDiscard,
}: {
    initial: Draft
    photo?: File
    readStore: string | null
    storeKeys: string[]
    onSaved: () => void
    onDiscard: () => void
}) {
    const [draft, setDraft] = useState(initial)
    const [error, setError] = useState('')
    const [confirmed, setConfirmed] = useState(false)
    // El precio normal solo ocupa espacio si hubo oferta o la persona lo pide.
    const [offers, setOffers] = useState(
        () => new Set(initial.items.filter((i) => i.regularPrice).map((i) => i.id)),
    )
    const [discarding, setDiscarding] = useState(false)
    const heading = useRef<HTMLHeadingElement>(null)
    const nextId = useRef(initial.items.length)

    useEffect(() => heading.current?.focus(), [])

    const change = (next: Partial<Draft>) => {
        setDraft((current) => ({ ...current, ...next }))
        setError('')
        setConfirmed(false)
    }
    const changeItem = (id: number, next: Partial<DraftItem>) =>
        change({ items: draft.items.map((i) => (i.id === id ? { ...i, ...next } : i)) })

    const pending = draft.items.filter((i) => i.needsReview).length
    const total = parseAmount(draft.total)
    const sum = draftSum(draft)

    function save(event: React.FormEvent) {
        event.preventDefault()
        const problem = findProblem(draft)
        if (problem) {
            setError(problem.message)
            focus(problem.field)
            return
        }
        // Guardar datos dudosos pide una segunda confirmación.
        const doubts = pending > 0 || !draftMatches(draft) || draft.items.some(arithmeticFails)
        if (doubts && !confirmed) {
            setConfirmed(true)
            setError(
                'Todavía hay datos por revisar o cuentas que no cuadran. Si así está bien, toca "Guardar de todos modos".',
            )
            return
        }
        try {
            const result = toResult(draft)
            saveTicket(result, {
                keys: storeKeys,
                readStore,
                store: result.store,
                // Un nombre sin confirmar ni corregir no se aprende.
                names: draft.items.flatMap((i) =>
                    i.readName === null || (i.needsReview && i.name === i.shownName)
                        ? []
                        : [{ read: i.readName, final: i.name }],
                ),
            })
            onSaved()
        } catch (cause) {
            console.error(cause)
            setError(
                cause instanceof StorageError
                    ? cause.message
                    : 'No se pudo guardar. Revisa los datos y vuelve a intentar.',
            )
        }
    }

    return (
        <form
            onSubmit={save}
            onKeyDown={(event) => {
                // Enter en un campo no guarda a medias, y dejarlo apretado no confirma solo.
                const typing = event.target instanceof HTMLInputElement
                if (event.key === 'Enter' && (typing || event.repeat)) event.preventDefault()
            }}
            noValidate
            className="flex flex-col gap-5"
        >
            <h2
                ref={heading}
                tabIndex={-1}
                className="font-display text-xl font-semibold outline-none"
            >
                Revisa tu ticket
            </h2>
            {pending > 0 && (
                <p className="flex items-start gap-2 rounded-xl border-2 border-danger p-3">
                    <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
                    {pending === 1
                        ? 'Hay 1 producto marcado con "Revisar".'
                        : `Hay ${pending} productos marcados con "Revisar".`}{' '}
                    Compáralos con tu ticket.
                </p>
            )}
            {photo && <Photo file={photo} />}

            <Field
                id="store"
                label="Tienda"
                value={draft.store}
                placeholder="No se ve en la foto"
                maxLength={120}
                onChange={(store) => change({ store })}
            />
            <Field
                id="date"
                label={draft.date ? 'Fecha' : 'Fecha (no se ve en la foto)'}
                type="date"
                value={draft.date}
                onChange={(date) => change({ date })}
            />

            <ol className="flex flex-col gap-3">
                {draft.items.map((item, index) => (
                    <li
                        key={item.id}
                        id={`item-${item.id}`}
                        tabIndex={-1}
                        aria-label={`Producto ${index + 1}${item.needsReview ? ', por revisar' : ''}`}
                        className={`flex flex-col gap-2 rounded-2xl bg-surface p-3 focus-visible:outline-2 focus-visible:outline-primary ${
                            item.needsReview
                                ? 'border-2 border-dashed border-danger'
                                : 'border border-line'
                        }`}
                    >
                        {item.needsReview && (
                            <p className="flex items-center gap-2 font-semibold text-danger">
                                <TriangleAlert aria-hidden className="size-5" />
                                Revisar
                            </p>
                        )}
                        <Field
                            id={`name-${item.id}`}
                            label={`Producto ${index + 1}`}
                            value={item.name}
                            maxLength={120}
                            onChange={(name) => changeItem(item.id, { name })}
                        />
                        {item.readName !== null && item.readName !== item.shownName && (
                            <p className="text-sm text-muted">
                                En la foto se leyó: {item.readName}
                            </p>
                        )}
                        <div className="grid grid-cols-[3fr_4fr_4fr] items-end gap-2">
                            {(
                                [
                                    ['quantity', 'Cantidad'],
                                    ['unitPrice', 'Precio pagado'],
                                    ['total', 'Importe'],
                                    ['regularPrice', 'Precio normal'],
                                ] as const
                            )
                                .filter(([key]) => key !== 'regularPrice' || offers.has(item.id))
                                .map(([key, label]) => (
                                    <div
                                        key={key}
                                        className={key === 'regularPrice' ? 'col-span-2' : ''}
                                    >
                                        <Field
                                            id={`${key}-${item.id}`}
                                            label={label}
                                            inputMode="decimal"
                                            value={item[key]}
                                            // Recién agregado: se escribe ahí mismo.
                                            autoFocus={key === 'regularPrice' && !item[key]}
                                            // El aviso solo se quita con "Está correcto".
                                            onChange={(value) =>
                                                changeItem(item.id, { [key]: value })
                                            }
                                        />
                                    </div>
                                ))}
                        </div>
                        {arithmeticFails(item) && (
                            <p className="flex items-center gap-2 text-sm text-danger">
                                <TriangleAlert aria-hidden className="size-4 shrink-0" />
                                Cantidad por precio no da el importe.
                            </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                            {item.needsReview && (
                                <button
                                    type="button"
                                    className={secondary}
                                    onClick={() => {
                                        // El botón desaparece: el foco se queda en su producto.
                                        focus(`item-${item.id}`)
                                        changeItem(item.id, { needsReview: false })
                                    }}
                                >
                                    <Check aria-hidden className="size-5" />
                                    Está correcto
                                </button>
                            )}
                            {!offers.has(item.id) && (
                                <button
                                    type="button"
                                    className={secondary}
                                    aria-label={`Oferta: agregar precio normal del producto ${index + 1}`}
                                    onClick={() => setOffers(new Set(offers).add(item.id))}
                                >
                                    <Plus aria-hidden className="size-5" />
                                    Oferta
                                </button>
                            )}
                            <button
                                type="button"
                                className={`${button} ml-auto min-w-11 text-danger`}
                                aria-label={`Quitar producto ${index + 1}: ${item.name}`}
                                title="Quitar producto"
                                onClick={() => {
                                    const near = draft.items[index + 1] ?? draft.items[index - 1]
                                    focus(near ? `item-${near.id}` : 'add')
                                    change({ items: draft.items.filter((i) => i.id !== item.id) })
                                }}
                            >
                                <Trash2 aria-hidden className="size-5" />
                            </button>
                        </div>
                    </li>
                ))}
            </ol>
            <button
                id="add"
                type="button"
                className={secondary}
                onClick={() => change({ items: [...draft.items, emptyItem(nextId.current++)] })}
            >
                <Plus aria-hidden className="size-5" />
                Agregar producto
            </button>

            <Field
                id="total"
                label="Total del ticket"
                inputMode="decimal"
                value={draft.total}
                onChange={(value) => change({ total: value })}
            />
            <p
                role="status"
                className={`flex items-start gap-2 ${draftMatches(draft) ? 'text-success' : 'font-semibold text-danger'}`}
            >
                {draftMatches(draft) ? (
                    <>
                        <Check aria-hidden className="mt-0.5 size-5 shrink-0" />
                        La suma de los productos cuadra con el total.
                    </>
                ) : (
                    <>
                        <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
                        {total === null
                            ? `Los productos suman ${money(sum)}. Escribe el total del ticket.`
                            : `La suma no cuadra: los productos suman ${money(sum)} y el total dice ${money(total)}. Puede faltar un producto o haber un precio mal leído.`}
                    </>
                )}
            </p>

            {error && (
                <p role="alert" className="rounded-xl border-2 border-danger p-3">
                    {error}
                </p>
            )}
            <button type="submit" className={primary}>
                {confirmed ? 'Guardar de todos modos' : 'Guardar ticket'}
            </button>
            <button
                id="discard"
                type="button"
                className={secondary}
                onClick={() => (draft === initial ? onDiscard() : setDiscarding(true))}
            >
                Descartar y escanear otro
            </button>
            {discarding && (
                <div className="flex flex-col gap-2 rounded-xl border-2 border-danger p-3">
                    <p role="alert">Se perderán los cambios que hiciste.</p>
                    <button type="button" className={secondary} onClick={onDiscard}>
                        Sí, descartar
                    </button>
                    <button
                        type="button"
                        autoFocus
                        className={primary}
                        onClick={() => {
                            focus('discard')
                            setDiscarding(false)
                        }}
                    >
                        Seguir revisando
                    </button>
                </div>
            )}
        </form>
    )
}
