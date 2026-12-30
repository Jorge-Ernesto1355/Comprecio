'use client'

import { Check, ChevronDown, ImagePlus, Plus, Trash2, Undo2 } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { loadCity, saveCity } from '@/src/lib/city'
import {
    arithmeticFails,
    draftMatches,
    draftSum,
    emptyItem,
    figures,
    findProblem,
    invalidFields,
    parseAmount,
    toResult,
    type Draft,
    type DraftItem,
} from '@/src/lib/tickets/draft'
import { findRepeated } from '@/src/lib/tickets/duplicate'
import { isRealDate } from '@/src/lib/tickets/header'
import { findOddPrice } from '@/src/lib/tickets/odd-price'
import type { Region } from '@/src/lib/tickets/parse'
import {
    findProblems,
    hasItemProblem,
    itemCauses,
    listItems,
    money,
    savingsItems,
    SHIFTED,
    ticketDoubts,
    type Cause,
    type FieldName,
    type ProblemKey,
} from '@/src/lib/tickets/problems'
import { storeNames } from '@/src/lib/tickets/learning'
import {
    loadLearned,
    loadTickets,
    replaceTicket,
    saveTicket,
    StorageError,
    type SavedTicket,
} from '@/src/lib/tickets/storage'
import { suggestNames } from '@/src/lib/tickets/suggest'
import { cardId, DateCard, EmptyCard, GroupCard, ItemCard, SumCard, type Act } from './cards'
import { ItemEditor } from './item-editor'
import { findOddDate } from './odd-date'
import { longDate } from '../../_home/format'
import { useBack } from '../../_home/sheet'
import { ActionBar } from '../../_home/ui'
import {
    button,
    Field,
    primary,
    secondary,
    Suggestions,
    tertiary,
    useObjectUrl,
    useThumbnail,
} from './ui'

/** La foto se muestra desde el teléfono; su URL local se libera al salir de la revisión. */
function Picture({ file, alt, big }: { file: File; alt: string; big: boolean }) {
    const small = useThumbnail(file)
    // Ampliada se necesita toda la nitidez de la original.
    const show = useObjectUrl(big ? file : small)
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            ref={show}
            alt={alt}
            onLoad={(event) => event.currentTarget.classList.add('blur-up')}
            className={big ? 'w-[250%] max-w-none' : 'w-full'}
        />
    )
}

function Photos({ files, zoom }: { files: File[]; zoom: Region | null }) {
    const [big, setBig] = useState(false)
    const details = useRef<HTMLDetailsElement>(null)
    const view = useRef<HTMLDivElement>(null)
    // Tocar un recorte abre la foto ya ampliada en ese renglón.
    const [seen, setSeen] = useState(zoom)
    if (zoom !== seen) {
        setSeen(zoom)
        setBig(true)
    }
    useEffect(() => {
        const box = view.current
        if (!zoom || !box) return
        details.current!.open = true
        const image = box.querySelectorAll('img')[zoom.photo ?? 0]
        const y = image.offsetTop + (zoom.y / zoom.frameHeight) * image.offsetHeight
        box.scrollTop = y - box.clientHeight / 2
        box.scrollLeft = (zoom.x / zoom.frameWidth) * box.scrollWidth - box.clientWidth / 2
        box.focus({ preventScroll: true })
        details.current!.scrollIntoView?.()
    }, [zoom])
    return (
        <details ref={details} className="group">
            <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-3 text-primary-deep">
                {files.length > 1 ? 'Ver las fotos del ticket' : 'Ver la foto del ticket'}
                <ChevronDown
                    aria-hidden
                    className="size-5 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                />
            </summary>
            <div className="enter flex flex-col gap-2 p-2">
                <button type="button" className={secondary} onClick={() => setBig(!big)}>
                    {big ? 'Reducir foto' : 'Ampliar foto'}
                </button>
                <div ref={view} tabIndex={0} className="relative max-h-[60vh] overflow-auto">
                    {files.map((file, i) => (
                        <Picture
                            key={i}
                            file={file}
                            big={big}
                            alt={
                                files.length > 1
                                    ? `Foto ${i + 1} de tu ticket`
                                    : 'Foto de tu ticket'
                            }
                        />
                    ))}
                </div>
            </div>
        </details>
    )
}

/** Una tarjeta en uso: sus campos no cambian mientras se teclea y se puede volver a como estaba. */
interface Held {
    fields: Set<FieldName>
}

interface Undo {
    label: string
    /** `held`: su tarjeta estaba abierta y al deshacer vuelve a estarlo. */
    items: { item: DraftItem; index: number; held?: Held }[]
    added?: number
    /** Se quitó desde la lista de abajo: ahí se ofrece deshacer. */
    fromList?: boolean
    /** A dónde vuelve el foco al deshacer, si no es la tarjeta del producto. */
    back?: string
}

/** Una pregunta que se contesta con un toque; se puede dejar sin contestar. */
function Choices({
    label,
    options,
    onPick,
    onOther,
}: {
    label: string
    options: string[]
    onPick: (value: string) => void
    onOther?: () => void
}) {
    return (
        <div
            role="group"
            aria-label={label}
            className="flex flex-col gap-2 border-t border-line py-2"
        >
            <p className="text-sm">{label}</p>
            <div className="flex flex-wrap gap-2">
                {options.map((option) => (
                    <button
                        key={option}
                        type="button"
                        className={secondary}
                        onClick={() => onPick(option)}
                    >
                        {option}
                    </button>
                ))}
                {onOther && (
                    <button type="button" className={secondary} onClick={onOther}>
                        {options.length ? 'En otra ciudad' : 'Escribir la ciudad'}
                    </button>
                )}
            </div>
        </div>
    )
}

const ALL: FieldName[] = ['name', 'quantity', 'unitPrice', 'total']

export function Review({
    initial,
    photos,
    readStore,
    storeKeys,
    onSaved,
    onDiscard,
    savedId,
    onMore,
    onDraft,
    resumed = false,
}: {
    initial: Draft
    photos?: File[]
    readStore: string | null
    storeKeys: string[]
    onSaved: (saved: { items: number; total: number | null; id: string }) => void
    onDiscard: () => void
    /** Presente al corregir un ticket ya guardado. */
    savedId?: string
    /** Lee otra foto del mismo ticket y la junta con lo que hay. */
    onMore?: (photo: File) => void
    /** Cada cambio, para guardarlo a medias. */
    onDraft?: (draft: Draft) => void
    /** Ya trae correcciones de antes: salir sin avisar las perdería. */
    resumed?: boolean
}) {
    const correcting = savedId !== undefined
    const [repeated, setRepeated] = useState<SavedTicket | null>(null)
    const [draft, setDraft] = useState(initial)
    const [error, setError] = useState('')
    const [confirmed, setConfirmed] = useState(false)
    // El precio normal solo ocupa espacio si hubo oferta o la persona lo pide.
    const [offers, setOffers] = useState(
        () => new Set(initial.items.filter((i) => i.regularPrice).map((i) => i.id)),
    )
    const [held, setHeld] = useState(() => new Map<ProblemKey, Held>())
    const [active, setActive] = useState<ProblemKey | null>(null)
    const [editing, setEditing] = useState<number | null>(null)
    const [listOpen, setListOpen] = useState(false)
    const [dataOpen, setDataOpen] = useState(false)
    const [undos, setUndos] = useState<Undo[]>([])
    const [announce, setAnnounce] = useState('')
    const [discarding, setDiscarding] = useState(false)
    const [zoom, setZoom] = useState<Region | null>(null)
    const [learned] = useState(() => Object.values(storeNames(storeKeys, loadLearned())))
    const heading = useRef<HTMLHeadingElement>(null)
    const [myCity] = useState(loadCity)
    // Al continuar uno a medias, los id ya no van del 0 en adelante.
    const nextId = useRef(Math.max(-1, ...initial.items.map((item) => item.id)) + 1)
    const wanted = useRef<string | null>(null)
    const lastTap = useRef({ at: 0, x: 0, y: 0 })

    useEffect(() => heading.current?.focus(), [])
    // «Atrás» sale de la corrección, no de la página; con cambios, primero pregunta.
    useBack(correcting, () => {
        if (draft === initial) return onDiscard()
        setDiscarding(true)
        return true
    })
    const changed = useEffectEvent((next: Draft) => onDraft?.(next))
    useEffect(() => {
        if (draft !== initial) changed(draft)
    }, [draft, initial])
    // El destino del foco puede aparecer hasta que se vuelve a dibujar.
    useEffect(() => {
        if (!wanted.current) return
        // Con la lista cerrada su renglón no existe: el foco va a la lista, no a la nada.
        const target = document.getElementById(wanted.current) ?? document.getElementById('list')
        target?.focus()
        wanted.current = null
    })

    const problems = findProblems(draft, held)
    // Una tarjeta que sigue abierta ya resuelta no cuenta como pendiente.
    const pending = findProblems(draft, new Set<ProblemKey>()).length
    // Con "Editar" abierto, total y fecha se quedan ahí: mudarlos a media captura tira el foco.
    const inPanel = (key: ProblemKey) => dataOpen && (key === 'sum' || key === 'date')
    const cards = problems.filter((key) => key !== `item-${editing}` && !inPanel(key))
    const current = active && cards.includes(active) ? active : cards[0]
    // Toda tarjeta abierta trae su principal, salvo la vacía y la de una fecha sin corregir.
    const cardPrimary =
        current === 'date'
            ? !draft.date || isRealDate(draft.date)
            : current !== undefined && current !== 'empty'
    const listed = draft.items.filter((i) => i.id === editing || !problems.includes(`item-${i.id}`))
    const ready = draft.items.filter((i) => !i.needsReview && !hasItemProblem(i, draft)).length
    const unchecked = listed.filter((i) => i.needsReview).length
    const matches = draftMatches(draft)
    // Guardar datos dudosos pide una segunda confirmación.
    const doubts = !matches || draft.items.some((i) => i.needsReview || arithmeticFails(i))
    const total = parseAmount(draft.total)
    const numberOf = (id: number) => draft.items.findIndex((i) => i.id === id) + 1

    /**
     * Tras un cambio la lista se mueve: un segundo toque en el mismo lugar caería sobre otra
     * cosa y la daría por buena sin que nadie la viera.
     */
    const act: Act = (event, run) => {
        const { clientX: x, clientY: y, timeStamp: at } = event
        const last = lastTap.current
        // Lo que tarda en verse la tarjeta nueva; después, el toque es intencional.
        const samePlace = (x || y) && at - last.at < 350 && Math.hypot(x - last.x, y - last.y) < 30
        if (samePlace) return event.preventDefault()
        lastTap.current = { at, x, y }
        run()
    }

    const change = (next: Partial<Draft>) => {
        setDraft((value) => ({ ...value, ...next }))
        setError('')
        setConfirmed(false)
        setRepeated(null)
    }
    const patch = (id: number, next: Partial<DraftItem>) =>
        draft.items.map((i) => (i.id === id ? { ...i, ...next } : i))
    /** Lo que se corrige a mano ya no se deshace con un botón. */
    const forget = (id: number) =>
        setUndos((stack) =>
            stack.filter((u) => u.added !== id && u.items.every((s) => s.item.id !== id)),
        )

    const fieldsOf = (item: DraftItem) => {
        const fields = new Set<FieldName>(
            held.get(`item-${item.id}`)?.fields ?? itemCauses(item).flatMap((c) => c.fields),
        )
        if (offers.has(item.id)) fields.add('regularPrice')
        return fields
    }

    function hold(key: ProblemKey, fields: Iterable<FieldName>) {
        setHeld((map) =>
            new Map(map).set(key, {
                fields: new Set([...(map.get(key)?.fields ?? []), ...fields]),
            }),
        )
    }

    function changeItem(item: DraftItem, next: Partial<DraftItem>, inCard: boolean) {
        if (inCard) {
            hold(`item-${item.id}`, fieldsOf(item))
            setActive(`item-${item.id}`)
        }
        forget(item.id)
        change({ items: patch(item.id, next) })
    }

    function open(key: ProblemKey) {
        setActive(key)
        wanted.current = cardId(key)
    }

    /** Aplica el cambio y pasa al siguiente problema. */
    function resolve(key: ProblemKey, items: DraftItem[], label: string, undo?: Undo) {
        const rest = new Map(held)
        rest.delete(key)
        // La suma ya se vio cuadrar: su tarjeta no se queda estorbando.
        if (draftMatches({ ...draft, items })) rest.delete('sum')
        const left = findProblems({ ...draft, items }, rest)
        const at = Math.max(problems.indexOf(key), 0)
        const others = left.filter((k) => k !== key && !inPanel(k))
        const next = others[at] ?? others[0]
        setHeld(rest)
        change({ items })
        if (undo) setUndos((stack) => [...stack, undo])
        setActive(next ?? null)
        wanted.current = next ? cardId(next) : 'save'
        setAnnounce(
            `${label}. ${left.length === 0 ? 'No quedan problemas.' : `Quedan ${left.length} por resolver.`}`,
        )
    }

    const snapshot = (items: DraftItem[]) =>
        items.map((item) => ({
            item,
            index: draft.items.findIndex((i) => i.id === item.id),
            held: held.get(`item-${item.id}`),
        }))

    /** `shown`: las dudas de todo el ticket estaban escritas junto al botón. */
    function confirmItem(item: DraftItem, shown = false) {
        const key = `item-${item.id}` as const
        const [bad] = invalidFields(item)
        if (bad) {
            setError(`Producto ${numberOf(item.id)}: ${bad.message}`)
            hold(key, [...fieldsOf(item), bad.field])
            setActive(key)
            wanted.current = `${bad.field}-${item.id}`
            return
        }
        // Lo que la tarjeta no dijo sigue pendiente y se confirma aparte.
        const needsReview = !shown && item.needsReview && ticketDoubts(item, draft).length > 0
        const next = { needsReview, reasons: [], accepted: figures(item) }
        resolve(key, patch(item.id, next), `Resuelto: ${item.name}`, {
            label: `Confirmaste ${item.name}`,
            items: snapshot([item]),
        })
    }

    const suggest = (name: string) => suggestNames(name, learned)

    /** Solo cambia el nombre y resuelve su duda; las de números siguen pendientes. */
    function rename(item: DraftItem, name: string) {
        const reasons = item.reasons.filter((r) => r.kind !== 'name' && r.kind !== 'learned')
        apply(item, { name }, reasons)
    }

    /** La acción sugerida quita su motivo; si no queda ninguno, el producto está resuelto. */
    function apply(item: DraftItem, values: Partial<DraftItem>, reasons: DraftItem['reasons']) {
        const key = `item-${item.id}` as const
        const next = { ...item, ...values, reasons }
        // Se mira el producto de antes: el precio normal que pone el botón ya lo vio la persona.
        if (reasons.length < item.reasons.length && reasons.length === 0)
            next.needsReview = ticketDoubts(item, draft).length > 0
        if (next.regularPrice) setOffers((set) => new Set(set).add(item.id))
        const items = patch(item.id, next)
        const undo: Undo = { label: `Corregiste ${next.name}`, items: snapshot([item]) }
        // Desde un grupo o desde la lista no hay tarjeta propia: el foco se queda donde estaba.
        if (!cards.includes(key)) {
            undo.back = editing === item.id || !current ? key : cardId(current)
            wanted.current = undo.back
            setUndos((stack) => [...stack, undo])
            setAnnounce(`Corregido: ${next.name}`)
            return change({ items })
        }
        if (!hasItemProblem(next, draft)) {
            return resolve(key, items, `Corregido: ${next.name}`, undo)
        }
        setUndos((stack) => [...stack, undo])
        setHeld((map) => {
            const fields = new Set(itemCauses(next).flatMap((c) => c.fields))
            return new Map(map).set(key, { fields })
        })
        change({ items })
        setAnnounce(`Corregido: ${next.name}. Este producto todavía tiene dudas.`)
        open(key)
    }

    function remove(item: DraftItem) {
        const key = `item-${item.id}` as const
        const items = draft.items.filter((i) => i.id !== item.id)
        const undo = {
            label: `Quitaste ${item.name || 'un producto'}`,
            items: snapshot([item]),
            fromList: !problems.includes(key),
        }
        if (editing === item.id) setEditing(null)
        if (problems.includes(key)) return resolve(key, items, undo.label, undo)
        const index = draft.items.indexOf(item)
        const near = items[index] ?? items[index - 1]
        wanted.current = near ? `item-${near.id}` : 'add'
        setUndos((stack) => [...stack, undo])
        setAnnounce(undo.label)
        change({ items })
    }

    function add(amount?: number) {
        const id = nextId.current++
        const price = amount?.toFixed(2) ?? ''
        const item = { ...emptyItem(id), unitPrice: price, total: price }
        hold(`item-${id}`, ALL)
        setActive(`item-${id}`)
        setUndos((stack) => [...stack, { label: 'Agregaste un producto', items: [], added: id }])
        setAnnounce('Producto agregado. Escribe sus datos.')
        wanted.current = `name-${id}`
        change({ items: [...draft.items, item] })
    }

    function confirmGroup(key: 'list' | 'savings') {
        const group = key === 'list' ? listItems(draft) : savingsItems(draft)
        const ids = new Set(group.map((i) => i.id))
        const items = draft.items.map((i) => (ids.has(i.id) ? { ...i, needsReview: false } : i))
        const label =
            group.length === 1
                ? `Confirmaste ${group[0].name}`
                : `Confirmaste ${group.length} productos`
        resolve(key, items, label, { label, items: snapshot(group) })
    }

    function undo() {
        const last = undos.at(-1)!
        const items = draft.items.filter((i) => i.id !== last.added)
        for (const { item, index } of last.items.toSorted((a, b) => a.index - b.index)) {
            const at = items.findIndex((i) => i.id === item.id)
            if (at < 0) items.splice(index, 0, item)
            else items[at] = item
        }
        const touched = last.items.map((s) => s.item.id)
        if (last.added !== undefined) touched.push(last.added)
        setHeld((map) => {
            const next = new Map(map)
            touched.forEach((id) => next.delete(`item-${id}`))
            last.items.forEach((s) => s.held && next.set(`item-${s.item.id}`, s.held))
            return next
        })
        setUndos(undos.slice(0, -1))
        if (editing !== null && touched.includes(editing)) setEditing(null)
        change({ items })
        setAnnounce(`Se deshizo: ${last.label}`)
        const back = last.items[0]?.item.id
        if (last.back) wanted.current = last.back
        else if (back === undefined) wanted.current = 'add'
        else {
            setActive(`item-${back}`)
            wanted.current = `item-${back}`
        }
    }

    function edit(item: DraftItem) {
        setListOpen(true)
        setEditing(item.id)
        wanted.current = `item-${item.id}`
    }

    /** Abre lo que haga falta para que el campo con error exista, y lleva el foco ahí. */
    function reveal(field: string) {
        wanted.current = field
        const [name, id] = field.split('-')
        if (name === 'date') setActive('date')
        if (name === 'total' && id === undefined) setActive('sum')
        const item = draft.items.find((i) => i.id === Number(id))
        if (!item || item.id === editing) return
        hold(`item-${item.id}`, [...fieldsOf(item), name as FieldName])
        setActive(`item-${item.id}`)
    }

    function save() {
        // Sin cambios no hay nada que reemplazar.
        if (correcting && draft === initial) return onDiscard()
        const problem = findProblem(draft)
        if (problem) {
            setError(problem.message)
            reveal(problem.field)
            return
        }
        // El aviso de repetido ya dice lo dudoso: su «Guardar de todos modos» basta.
        const same = findRepeated(toResult(draft), loadTickets(), savedId)
        if (same) {
            setError('')
            setRepeated(same)
            return
        }
        const odd = findOddPrice(toResult(draft).items, loadTickets(), savedId)
        // Al corregir otra cosa no se vuelve a preguntar por la misma fecha.
        const oddDate = correcting && draft.date === initial.date ? null : findOddDate(draft.date)
        if ((doubts || odd || oddDate) && !confirmed) {
            setConfirmed(true)
            const shifted = draft.shifted && draft.items.some((i) => i.needsReview)
            const reasons = [
                shifted && SHIFTED,
                oddDate,
                odd,
                doubts && 'Todavía hay datos por revisar o cuentas que no cuadran.',
                'Si así está bien, toca "Guardar de todos modos".',
            ]
            setError(reasons.filter(Boolean).join(' '))
            return
        }
        commit()
    }

    function commit() {
        try {
            const result = toResult(draft)
            const { id } = correcting
                ? replaceTicket(savedId, result)
                : saveTicket(result, {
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
            // La primera ciudad que se escribe es la suya mientras no elija otra.
            if (result.city && !myCity) saveCity(result.city)
            onSaved({ items: result.items.length, total: result.total, id })
        } catch (cause) {
            setRepeated(null)
            console.error(cause)
            setError(
                cause instanceof StorageError
                    ? cause.message
                    : 'No se pudo guardar. Revisa los datos y vuelve a intentar.',
            )
        }
    }

    /** Lo que se dice en la lista antes de "Está correcto". */
    function messagesOf(item: DraftItem) {
        const whole = item.needsReview ? ticketDoubts(item, draft) : []
        const own = itemCauses(item).map((cause) => cause.message)
        return whole.length && !hasItemProblem(item, draft) ? whole : [...own, ...whole]
    }

    function card(key: ProblemKey) {
        const shown = key === current
        const onOpen = () => open(key)
        const done = () => resolve(key, draft.items, 'Listo')
        if (key === 'empty')
            return <EmptyCard key={key} active={shown} onOpen={onOpen} correcting={correcting} />
        if (key === 'sum')
            return (
                <SumCard
                    key={key}
                    draft={draft}
                    doubtful={cards.filter((k) => k.startsWith('item-')).length}
                    active={shown}
                    act={act}
                    onOpen={onOpen}
                    onTotal={(value) => {
                        hold('sum', [])
                        setActive('sum')
                        change({ total: value })
                    }}
                    onAdd={(amount) => {
                        hold('sum', [])
                        add(amount)
                    }}
                    onRemove={(item) => {
                        hold('sum', [])
                        setActive('sum')
                        forget(item.id)
                        const undo = {
                            label: `Quitaste ${item.name}`,
                            items: snapshot([item]),
                        }
                        setUndos((stack) => [...stack, undo])
                        setAnnounce(undo.label)
                        wanted.current = 'p-sum'
                        change({ items: draft.items.filter((i) => i.id !== item.id) })
                    }}
                    onFix={(item, next) => {
                        hold('sum', [])
                        setActive('sum')
                        forget(item.id)
                        const undo = {
                            label: `Cambiaste el importe de ${item.name}`,
                            items: snapshot([item]),
                        }
                        setUndos((stack) => [...stack, undo])
                        setAnnounce(undo.label)
                        change({ items: patch(item.id, next) })
                    }}
                    listed={listed.length}
                    onShowList={() => {
                        const first = cards.find((k) => k.startsWith('item-'))
                        if (listed.length) {
                            setListOpen(true)
                            wanted.current = 'list'
                        } else if (first) open(first)
                        else {
                            hold('sum', [])
                            add()
                        }
                    }}
                    onDone={done}
                />
            )
        if (key === 'date')
            return (
                <DateCard
                    key={key}
                    value={draft.date}
                    valid={!draft.date || isRealDate(draft.date)}
                    active={shown}
                    act={act}
                    onOpen={onOpen}
                    onChange={(date) => {
                        hold('date', [])
                        setActive('date')
                        change({ date })
                    }}
                    onDone={done}
                />
            )
        if (key === 'list' || key === 'savings')
            return (
                <GroupCard
                    key={key}
                    kind={key}
                    items={key === 'list' ? listItems(draft) : savingsItems(draft)}
                    draft={draft}
                    active={shown}
                    act={act}
                    onOpen={onOpen}
                    onConfirm={() => confirmGroup(key)}
                    onEdit={edit}
                    suggest={suggest}
                    onSuggest={rename}
                />
            )
        const item = draft.items.find((i) => `item-${i.id}` === key)!
        const fields = fieldsOf(item)
        return (
            <ItemCard
                key={key}
                item={item}
                number={numberOf(item.id)}
                active={shown}
                fields={fields}
                showAll={ALL.every((f) => fields.has(f))}
                act={act}
                onOpen={onOpen}
                onChange={(next) => changeItem(item, next, true)}
                onConfirm={() => confirmItem(item)}
                onFix={(cause: Cause) =>
                    apply(
                        item,
                        cause.fix!.apply,
                        item.reasons.filter((r) => r !== cause.reason),
                    )
                }
                suggestions={shown ? suggest(item.name) : []}
                onSuggest={(name) => rename(item, name)}
                onShowAll={() => hold(key, [...fields, ...ALL])}
                onOffer={
                    offers.has(item.id)
                        ? undefined
                        : () => {
                              hold(key, fields)
                              setOffers(new Set(offers).add(item.id))
                              wanted.current = `regularPrice-${item.id}`
                          }
                }
                onRemove={() => remove(item)}
                photo={photos?.[item.region?.photo ?? 0]}
                onZoom={() => setZoom({ ...item.region! })}
            />
        )
    }

    const summary =
        pending > 0
            ? pending === 1
                ? 'Hay 1 cosa por resolver'
                : `Hay ${pending} cosas por resolver`
            : doubts
              ? 'Ya no hay pendientes, pero quedan cuentas que no cuadran'
              : 'Todo listo para guardar'

    const last = undos.at(-1)
    // Al entrar es la señal de "resuelto"; no se encima con nada ni detiene el siguiente toque.
    const undoRow = last && (
        <div
            key={undos.length}
            className="enter flex items-center gap-2 rounded-xl bg-primary-soft py-1 pr-1 pl-3"
        >
            <Check aria-hidden className="pop size-5 shrink-0 text-success" />
            <p id="undo-what" className="min-w-0 flex-1 text-sm break-words">
                {last.label}
            </p>
            <button
                type="button"
                aria-describedby="undo-what"
                className={`${secondary} shrink-0`}
                onClick={(event) => act(event, undo)}
            >
                <Undo2 aria-hidden className="size-5" />
                Deshacer
            </button>
        </div>
    )

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault()
                save()
            }}
            onKeyDown={(event) => {
                // Enter en un campo no guarda a medias, y dejarlo apretado no confirma solo.
                const typing = event.target instanceof HTMLInputElement
                if (event.key === 'Enter' && (typing || event.repeat)) event.preventDefault()
            }}
            noValidate
            className="stagger flex flex-1 flex-col gap-3"
        >
            <h2 ref={heading} tabIndex={-1} className="sr-only">
                {correcting ? 'Corrige tu ticket' : 'Revisa tu ticket'}
            </h2>
            <p aria-live="polite" className="sr-only">
                {announce}
            </p>

            <section
                aria-label="Resumen"
                className="flex flex-col gap-2 rounded-2xl border border-line bg-surface px-4 pt-3 pb-1"
            >
                <div className="flex flex-wrap items-end justify-between gap-x-3">
                    <p className="min-w-0 flex-1 basis-24 break-words">
                        <span className="block font-semibold">
                            {draft.store.trim() || 'Tienda sin nombre'}
                        </span>
                        <span className="text-sm text-muted">
                            {draft.date
                                ? draft.date.split('-').reverse().join('/')
                                : correcting
                                  ? 'Sin fecha'
                                  : 'Sin fecha en la foto'}
                            {' · '}
                            {draft.online ? 'En línea' : draft.city || 'Sin ciudad'}
                        </span>
                    </p>
                    <p className="ml-auto shrink-0 font-display text-[min(1.875rem,13vw)] leading-tight font-bold tabular-nums">
                        <span className="sr-only">Total </span>
                        {total === null ? '$ ?' : money(total)}
                    </p>
                </div>
                <div>
                    <p className="text-sm">
                        {ready} de {draft.items.length} productos listos
                    </p>
                    <div aria-hidden className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                        <div
                            className="h-full origin-left bg-success transition-transform duration-300 motion-reduce:transition-none"
                            style={{
                                transform: `scaleX(${draft.items.length ? ready / draft.items.length : 0})`,
                            }}
                        />
                    </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p key={String(matches)} className="pop text-sm text-muted">
                        {matches
                            ? 'La suma cuadra con el total.'
                            : `Los productos suman ${money(draftSum(draft))}.`}
                    </p>
                    <button
                        type="button"
                        aria-expanded={dataOpen}
                        aria-label="Editar tienda, ciudad, fecha o total"
                        className={`${button} -mr-3 min-w-11 shrink-0 px-3 text-primary-deep underline`}
                        onClick={() => setDataOpen(!dataOpen)}
                    >
                        Editar
                    </button>
                </div>
                {!draft.store.trim() && !!draft.maybeStores?.length && !dataOpen && (
                    <Choices
                        label="¿En cuál compraste?"
                        options={draft.maybeStores}
                        onPick={(store) => change({ store })}
                    />
                )}
                {!draft.city && !draft.online && !dataOpen && (
                    <Choices
                        label={
                            myCity
                                ? '¿Compraste aquí?'
                                : '¿En qué ciudad compraste? Sirve para comparar precios.'
                        }
                        options={myCity ? [myCity] : []}
                        onPick={(city) => change({ city })}
                        onOther={() => {
                            setDataOpen(true)
                            wanted.current = 'city'
                        }}
                    />
                )}
                {dataOpen && (
                    <div className="enter flex flex-col gap-2">
                        <Field
                            id="store"
                            label="Tienda"
                            value={draft.store}
                            placeholder={correcting ? 'Sin nombre' : 'No se ve en la foto'}
                            maxLength={120}
                            onChange={(store) => change({ store })}
                        />
                        {!draft.online && (
                            <Field
                                id="city"
                                label="Ciudad de la tienda"
                                value={draft.city ?? ''}
                                placeholder="Ejemplo: Los Mochis, Sin."
                                maxLength={60}
                                onChange={(city) => change({ city })}
                            />
                        )}
                        <label className="flex min-h-11 items-center gap-3">
                            <input
                                type="checkbox"
                                checked={!!draft.online}
                                className="size-6 shrink-0 accent-primary"
                                onChange={(event) => change({ online: event.target.checked })}
                            />
                            Fue un pedido en línea
                        </label>
                        <Field
                            id="date"
                            label="Fecha"
                            type="date"
                            value={draft.date}
                            onChange={(date) => change({ date })}
                        />
                        <Field
                            id="total"
                            label="Total del ticket"
                            inputMode="decimal"
                            value={draft.total}
                            onChange={(total) => change({ total })}
                        />
                    </div>
                )}
            </section>

            {/* En el flujo de la página: no flota ni tapa la tarjeta ni sus botones. */}
            <p
                key={summary}
                role="status"
                className={`pop flex items-start gap-2 font-semibold ${pending || doubts ? 'text-danger' : 'text-success'}`}
            >
                {!pending && !doubts && <Check aria-hidden className="mt-0.5 size-5 shrink-0" />}
                {summary}
            </p>
            {/* Lo ya corregido se perdería al volver a leer: solo se ofrece antes de tocar nada. */}
            {onMore && !resumed && draft === initial && !matches && (
                <section
                    aria-label="Otra foto del mismo ticket"
                    className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4"
                >
                    <p className="font-semibold">¿Tu ticket sigue en otra parte?</p>
                    <p className="text-sm text-muted">
                        Toma lo que falta repitiendo unos renglones y lo juntamos.
                    </p>
                    <label
                        className={`${secondary} cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary`}
                    >
                        <ImagePlus aria-hidden className="size-5" />
                        Agregar otra foto
                        <input
                            type="file"
                            accept="image/*"
                            aria-label="Agregar otra foto"
                            className="sr-only"
                            onChange={(event) => {
                                const file = event.target.files?.[0]
                                event.target.value = ''
                                if (file) onMore(file)
                            }}
                        />
                    </label>
                </section>
            )}
            {!last?.fromList && undoRow}
            {cards.length > 0 && (
                <ol aria-label="Por resolver" className="flex flex-col gap-2">
                    {cards.map(card)}
                </ol>
            )}

            {/* Para consultar: juntos y más quietos que lo que resuelve o guarda. */}
            {(photos || listed.length > 0) && (
                <div className="flex flex-col gap-2 *:rounded-2xl *:border *:border-line *:bg-surface">
                    {listed.length > 0 && (
                        <section>
                            <button
                                id="list"
                                type="button"
                                aria-expanded={listOpen}
                                className="flex min-h-12 w-full items-center justify-between gap-2 rounded-t-2xl px-3 text-left font-semibold text-primary-deep focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                                onClick={() => {
                                    setListOpen(!listOpen)
                                    setEditing(null)
                                }}
                            >
                                <span>
                                    {listed.length === 1
                                        ? '1 producto'
                                        : `${listed.length} productos`}
                                    {unchecked ? ` (${unchecked} sin comprobar)` : ' sin problemas'}
                                </span>
                                <ChevronDown
                                    aria-hidden
                                    className={`size-5 transition-transform motion-reduce:transition-none ${listOpen ? 'rotate-180' : ''}`}
                                />
                            </button>
                            {listOpen && (
                                <ol className="enter divide-y divide-line border-t border-line">
                                    {listed.map((item) => {
                                        const number = numberOf(item.id)
                                        const isOpen = item.id === editing
                                        return (
                                            <li
                                                key={item.id}
                                                id={`item-${item.id}`}
                                                tabIndex={-1}
                                                aria-label={`Producto ${number}${item.needsReview ? ', sin comprobar' : ''}`}
                                                className="flex flex-col gap-2 px-3 py-2 outline-none focus-visible:outline-2 focus-visible:outline-primary"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <p className="min-w-0 flex-1 break-words">
                                                        {item.name || 'Producto nuevo'}
                                                        <span className="block text-sm text-muted">
                                                            {item.quantity} ×{' '}
                                                            {money(
                                                                parseAmount(item.unitPrice) ?? 0,
                                                            )}
                                                            {item.needsReview && ' · sin comprobar'}
                                                        </span>
                                                    </p>
                                                    <p className="shrink-0 font-semibold">
                                                        {money(parseAmount(item.total) ?? 0)}
                                                    </p>
                                                    <button
                                                        type="button"
                                                        aria-expanded={isOpen}
                                                        aria-label={`${isOpen ? 'Cerrar' : 'Editar'} producto ${number}: ${item.name}`}
                                                        className={`${button} min-w-11 px-2 text-primary-deep underline`}
                                                        onClick={() =>
                                                            isOpen ? setEditing(null) : edit(item)
                                                        }
                                                    >
                                                        {isOpen ? 'Listo' : 'Editar'}
                                                    </button>
                                                </div>
                                                {isOpen && (
                                                    <div className="enter flex flex-col gap-2 pb-2">
                                                        {messagesOf(item).map((message) => (
                                                            <p key={message} className="text-sm">
                                                                {message}
                                                            </p>
                                                        ))}
                                                        <ItemEditor
                                                            item={item}
                                                            number={number}
                                                            fields={
                                                                new Set<FieldName>(
                                                                    offers.has(item.id)
                                                                        ? [...ALL, 'regularPrice']
                                                                        : ALL,
                                                                )
                                                            }
                                                            onChange={(next) =>
                                                                changeItem(item, next, false)
                                                            }
                                                        />
                                                        <Suggestions
                                                            names={suggest(item.name)}
                                                            onPick={(event, name) =>
                                                                act(event, () => rename(item, name))
                                                            }
                                                        />
                                                        <div className="flex flex-wrap gap-2">
                                                            {item.needsReview && (
                                                                <button
                                                                    type="button"
                                                                    className={secondary}
                                                                    onClick={(event) =>
                                                                        act(event, () => {
                                                                            setEditing(null)
                                                                            confirmItem(item, true)
                                                                        })
                                                                    }
                                                                >
                                                                    <Check
                                                                        aria-hidden
                                                                        className="size-5"
                                                                    />
                                                                    Está correcto
                                                                </button>
                                                            )}
                                                            {!offers.has(item.id) && (
                                                                <button
                                                                    type="button"
                                                                    className={tertiary}
                                                                    aria-label={`Oferta: agregar precio normal del producto ${number}`}
                                                                    onClick={() => {
                                                                        setOffers(
                                                                            new Set(offers).add(
                                                                                item.id,
                                                                            ),
                                                                        )
                                                                        wanted.current = `regularPrice-${item.id}`
                                                                    }}
                                                                >
                                                                    <Plus
                                                                        aria-hidden
                                                                        className="size-5"
                                                                    />
                                                                    Oferta
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                className={`${button} ml-auto px-2 text-sm text-danger`}
                                                                aria-label={`Quitar producto ${number}: ${item.name}`}
                                                                onClick={(event) =>
                                                                    act(event, () => remove(item))
                                                                }
                                                            >
                                                                <Trash2
                                                                    aria-hidden
                                                                    className="size-5"
                                                                />
                                                                Quitar
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </li>
                                        )
                                    })}
                                </ol>
                            )}
                        </section>
                    )}
                    {photos && <Photos files={photos} zoom={zoom} />}
                </div>
            )}
            {last?.fromList && undoRow}
            <button
                id="add"
                type="button"
                className={draft.items.length ? `${tertiary} self-center` : primary}
                onClick={(event) => act(event, () => add())}
            >
                <Plus aria-hidden className="size-5" />
                Agregar producto
            </button>
            <button
                id="discard"
                type="button"
                className={`${button} my-4 px-2 text-sm font-normal text-muted underline`}
                onClick={() => (draft === initial && !resumed ? onDiscard() : setDiscarding(true))}
            >
                {correcting ? 'Salir sin cambios' : 'Descartar y escanear otro'}
            </button>
            {/* Siempre a la vista: cuánto suma y guardarlo, con lo que haya que contestar antes. */}
            <ActionBar>
                {error && (
                    <p role="alert" className="enter rounded-xl border-2 border-danger p-3">
                        {error}
                    </p>
                )}
                {discarding ? (
                    <div className="enter flex flex-col gap-2">
                        <p role="alert">Se perderán los cambios que hiciste.</p>
                        <button
                            type="button"
                            className={`${secondary} text-danger`}
                            onClick={onDiscard}
                        >
                            {correcting ? 'Sí, salir sin cambios' : 'Sí, descartar'}
                        </button>
                        <button
                            type="button"
                            autoFocus
                            className={cardPrimary ? secondary : primary}
                            onClick={() => {
                                wanted.current = 'discard'
                                setDiscarding(false)
                            }}
                        >
                            {correcting ? 'Seguir corrigiendo' : 'Seguir revisando'}
                        </button>
                    </div>
                ) : repeated ? (
                    <div className="enter flex flex-col gap-2">
                        <div role="alert">
                            <p className="font-semibold">Parece que ya guardaste este ticket</p>
                            <p>
                                {repeated.store || 'Tienda sin nombre'} ·{' '}
                                {repeated.date && isRealDate(repeated.date)
                                    ? longDate(repeated.date)
                                    : 'sin fecha'}
                            </p>
                            {doubts && <p>Además, todavía hay datos por revisar.</p>}
                        </div>
                        <button
                            type="button"
                            autoFocus
                            className={`${primary} py-2`}
                            onClick={(event) => act(event, onDiscard)}
                        >
                            No guardarlo otra vez
                        </button>
                        <button
                            type="button"
                            data-sound
                            className={`${secondary} py-2`}
                            onClick={(event) => act(event, commit)}
                        >
                            Guardar de todos modos
                        </button>
                    </div>
                ) : (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        {/* El resumen de arriba ya se lo dice al lector de pantalla. */}
                        <p aria-hidden className="shrink-0 leading-tight">
                            <span className="block text-sm text-muted">Total</span>
                            <span className="text-xl font-bold">
                                {total === null ? '$ ?' : money(total)}
                            </span>
                        </p>
                        <button
                            id="save"
                            type="submit"
                            data-sound
                            // La única acción principal; con tarjetas pendientes, no es esta.
                            className={`${cards.length || pending ? secondary : `${primary} text-lg`} min-h-14 flex-1 basis-40`}
                            onClick={(event) => act(event, () => {})}
                        >
                            {confirmed ? 'Guardar de todos modos' : 'Guardar ticket'}
                        </button>
                    </div>
                )}
            </ActionBar>
        </form>
    )
}
