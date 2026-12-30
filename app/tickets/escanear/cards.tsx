'use client'

import { Check, CircleAlert, Trash2, TriangleAlert } from 'lucide-react'
import {
    draftMatches,
    draftSum,
    parseAmount,
    type Draft,
    type DraftItem,
} from '@/src/lib/tickets/draft'
import { cents } from '@/src/lib/tickets/math'
import {
    findSuspect,
    itemCauses,
    money,
    SEVERAL,
    SHIFTED,
    taxNote,
    type Cause,
    type FieldName,
    type ProblemKey,
} from '@/src/lib/tickets/problems'
import { ItemEditor } from './item-editor'
import { button, Crop, Field, primary, secondary, Suggestions, tertiary } from './ui'

/** Toque que resuelve algo: la pantalla decide si fue un toque repetido. */
export type Act = (event: React.MouseEvent, run: () => void) => void

export const cardId = (key: ProblemKey) => (key.startsWith('item-') ? key : `p-${key}`)

/** Tarjeta de un problema: la activa se ve completa; las demás, en un renglón que la abre. */
function Card({
    id,
    label,
    title,
    hint,
    amount,
    active,
    done,
    onOpen,
    children,
}: {
    id: string
    label: string
    title: string
    hint: string
    amount?: string
    active: boolean
    done?: boolean
    onOpen: () => void
    children: React.ReactNode
}) {
    const Icon = done ? Check : TriangleAlert
    const tone = done ? 'text-success' : 'text-danger'
    return (
        <li
            id={id}
            tabIndex={-1}
            aria-label={label}
            className={`enter rounded-2xl bg-surface outline-none focus-visible:outline-2 focus-visible:outline-primary ${
                done
                    ? 'border-2 border-success'
                    : active
                      ? 'border-2 border-danger'
                      : 'border border-dashed border-danger'
            }`}
        >
            {active ? (
                <div className="enter flex flex-col gap-2 p-3">
                    <h3 className="flex items-start gap-2 font-semibold break-words">
                        <Icon
                            aria-hidden
                            className={`mt-0.5 size-5 shrink-0 ${tone} ${done ? 'pop' : ''}`}
                        />
                        <span className="min-w-0">{title}</span>
                    </h3>
                    {children}
                </div>
            ) : (
                <button
                    type="button"
                    aria-expanded={false}
                    onClick={onOpen}
                    className="flex min-h-14 w-full items-center gap-2 rounded-2xl px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-primary"
                >
                    <Icon aria-hidden className={`size-5 shrink-0 ${tone}`} />
                    <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-semibold">{title}</span>
                        <span className="truncate text-sm text-muted">{hint}</span>
                    </span>
                    {amount && <span className="shrink-0 font-semibold">{amount}</span>}
                </button>
            )}
        </li>
    )
}

const amountOf = (text: string) => {
    const value = parseAmount(text)
    return value === null ? 'sin importe' : money(value)
}

export function ItemCard({
    item,
    number,
    active,
    fields,
    showAll,
    act,
    onOpen,
    onChange,
    onConfirm,
    onFix,
    onShowAll,
    onOffer,
    onRemove,
    photo,
    onZoom,
    suggestions,
    onSuggest,
}: {
    item: DraftItem
    number: number
    active: boolean
    fields: ReadonlySet<FieldName>
    showAll: boolean
    act: Act
    onOpen: () => void
    onChange: (next: Partial<DraftItem>) => void
    onConfirm: () => void
    onFix: (cause: Cause) => void
    onShowAll: () => void
    onOffer?: () => void
    onRemove: () => void
    photo?: File
    onZoom: () => void
    suggestions: string[]
    onSuggest: (name: string) => void
}) {
    const causes = itemCauses(item)
    const name = item.name.trim() || 'Producto nuevo'
    const fixes = causes.filter((c) => c.fix)
    // "No, es «…»" deshace algo aprendido: no es lo que se invita a tocar.
    const numeric = fixes.filter((c) => c.reason?.kind !== 'learned')
    // Solo manda si la duda es del nombre; lo que la persona ya tecleó pesa más que adivinar.
    const guessFirst =
        !numeric.length &&
        suggestions.length > 0 &&
        item.name === item.shownName &&
        causes.some((c) => c.reason?.kind === 'name' && c.fields.includes('name'))
    const fixButton = (cause: Cause) => (
        <button
            key={cause.message}
            type="button"
            className={cause === numeric[0] ? primary : secondary}
            onClick={(event) => act(event, () => onFix(cause))}
        >
            {cause.fix!.label}
        </button>
    )
    return (
        <Card
            id={`item-${item.id}`}
            label={`Producto ${number}, ${causes.length ? 'por revisar' : 'por confirmar'}`}
            title={name}
            hint={causes.map((c) => c.short).join(' · ') || 'Ya quedó: confírmalo'}
            amount={amountOf(item.total)}
            active={active}
            done={causes.length === 0}
            onOpen={onOpen}
        >
            <ul className="flex flex-col gap-1">
                {causes.map((cause) => (
                    <li key={cause.message}>{cause.message}</li>
                ))}
                {causes.length === 0 && <li>Ya quedó bien. Confírmalo para seguir.</li>}
            </ul>
            {photo && item.region && <Crop file={photo} region={item.region} onZoom={onZoom} />}
            <p className="text-sm text-muted">
                Producto {number}: {item.quantity || '?'} × {amountOf(item.unitPrice)} ={' '}
                {amountOf(item.total)}
            </p>
            {item.readName !== null && item.readName !== item.shownName && (
                <p className="text-sm break-words text-muted">
                    En la foto se leyó: {item.readName}
                </p>
            )}
            <ItemEditor item={item} number={number} fields={fields} onChange={onChange} />
            {numeric.map(fixButton)}
            {fixes.filter((c) => !numeric.includes(c)).map(fixButton)}
            <Suggestions
                names={suggestions}
                main={guessFirst}
                onPick={(event, picked) => act(event, () => onSuggest(picked))}
            />
            <button
                type="button"
                className={numeric.length || guessFirst ? secondary : primary}
                onClick={(event) => act(event, onConfirm)}
            >
                <Check aria-hidden className="size-5" />
                Está correcto
            </button>
            {(!showAll || onOffer) && (
                <div className="flex flex-wrap items-center gap-x-2">
                    {!showAll && (
                        <button type="button" className={tertiary} onClick={onShowAll}>
                            Ver todos los datos
                        </button>
                    )}
                    {onOffer && (
                        <button
                            type="button"
                            className={tertiary}
                            aria-label={`Oferta: agregar precio normal del producto ${number}`}
                            onClick={onOffer}
                        >
                            + Oferta
                        </button>
                    )}
                </div>
            )}
            {/* Lo que borra va aparte, lejos de los demás toques. */}
            <div className="mt-1 flex justify-end border-t border-line pt-1">
                <button
                    type="button"
                    className={`${button} min-w-11 px-2 text-sm text-danger`}
                    aria-label={`Quitar producto ${number}: ${item.name}`}
                    title="Quitar producto"
                    onClick={(event) => act(event, onRemove)}
                >
                    <Trash2 aria-hidden className="size-4" />
                    Quitar
                </button>
            </div>
        </Card>
    )
}

export function SumCard({
    draft,
    doubtful,
    listed,
    active,
    act,
    onOpen,
    onTotal,
    onAdd,
    onRemove,
    onFix,
    onShowList,
    onDone,
}: {
    draft: Draft
    doubtful: number
    /** Productos en la lista de abajo; sin ellos no hay nada que comparar ahí. */
    listed: number
    active: boolean
    act: Act
    onOpen: () => void
    onTotal: (value: string) => void
    onAdd: (amount: number) => void
    onRemove: (item: DraftItem) => void
    onFix: (item: DraftItem, next: Partial<DraftItem>) => void
    onShowList: () => void
    onDone: () => void
}) {
    const matches = draftMatches(draft)
    const total = parseAmount(draft.total)
    const sum = draftSum(draft)
    const missing = total === null ? 0 : (cents(total) - cents(sum)) / 100
    const extra = draft.items.find((i) => cents(parseAmount(i.total) ?? 0) === cents(-missing))
    const suspect = extra ? null : findSuspect(draft)
    const title = matches
        ? 'La suma ya cuadra'
        : total === null
          ? 'Falta el total del ticket'
          : `La suma no cuadra: ${missing > 0 ? 'faltan' : 'sobran'} ${money(Math.abs(missing))}`
    return (
        <Card
            id="p-sum"
            label={title}
            title={title}
            hint={`Productos ${money(sum)} · total ${total === null ? 'sin leer' : money(total)}`}
            active={active}
            done={matches}
            onOpen={onOpen}
        >
            {matches ? (
                <p className="pop">
                    Los productos suman {money(sum)}, igual que el total del ticket.
                </p>
            ) : total === null ? (
                <p>Los productos suman {money(sum)}. Escribe el total como viene en tu ticket.</p>
            ) : (
                <>
                    <p>
                        Los productos suman {money(sum)} y el total dice {money(total)}.
                    </p>
                    <ul className="list-disc pl-5">
                        {missing > 0 ? (
                            <>
                                <li>Puede faltar un producto en la lista.</li>
                                <li>Puede haber un importe leído más bajo.</li>
                            </>
                        ) : (
                            <>
                                <li>Puede haber un producto repetido o que no es del ticket.</li>
                                <li>Puede haber un importe leído más alto.</li>
                            </>
                        )}
                        <li>El total pudo leerse mal.</li>
                    </ul>
                    {suspect && <p className="font-semibold">{suspect.message}</p>}
                    {doubtful > 0 && !suspect && (
                        <p className="font-semibold">
                            Empieza por{' '}
                            {doubtful === 1
                                ? 'el producto con dudas'
                                : `los ${doubtful} productos con dudas`}{' '}
                            de abajo.
                        </p>
                    )}
                </>
            )}
            {draft.shifted && <p className="font-semibold">{SHIFTED}</p>}
            <Field
                id="total"
                label="Total del ticket"
                inputMode="decimal"
                value={draft.total}
                onChange={onTotal}
            />
            {!matches && suspect && (
                <button
                    type="button"
                    className={secondary}
                    onClick={(event) => act(event, () => onFix(suspect.item, suspect.apply))}
                >
                    Poner {amountOf(suspect.apply.total)} en «{suspect.item.name}»
                </button>
            )}
            {!matches && missing > 0 && (
                <button
                    type="button"
                    className={secondary}
                    onClick={(event) => act(event, () => onAdd(missing))}
                >
                    Agregar el producto que falta ({money(missing)})
                </button>
            )}
            {!matches && missing < 0 && extra && (
                <button
                    type="button"
                    className={secondary}
                    onClick={(event) => act(event, () => onRemove(extra))}
                >
                    Quitar «{extra.name}» ({amountOf(extra.total)})
                </button>
            )}
            {matches ? (
                <button type="button" className={primary} onClick={(e) => act(e, onDone)}>
                    Continuar
                </button>
            ) : (
                <button type="button" className={primary} onClick={onShowList}>
                    {listed
                        ? 'Comparar todos los productos'
                        : doubtful === 0
                          ? 'Agregar producto'
                          : doubtful === 1
                            ? 'Ver el producto con dudas'
                            : 'Ver el primer producto con dudas'}
                </button>
            )}
        </Card>
    )
}

export function DateCard({
    value,
    valid,
    active,
    act,
    onOpen,
    onChange,
    onDone,
}: {
    value: string
    valid: boolean
    active: boolean
    act: Act
    onOpen: () => void
    onChange: (value: string) => void
    onDone: () => void
}) {
    const title = valid ? 'Fecha corregida' : 'La fecha no es válida'
    return (
        <Card
            id="p-date"
            label={title}
            title={title}
            hint="Corrígela o déjala vacía"
            active={active}
            done={valid}
            onOpen={onOpen}
        >
            <Field id="date" label="Fecha" type="date" value={value} onChange={onChange} />
            {valid && (
                <button type="button" className={primary} onClick={(e) => act(e, onDone)}>
                    Continuar
                </button>
            )}
        </Card>
    )
}

export function EmptyCard({
    active,
    onOpen,
    correcting,
}: {
    active: boolean
    onOpen: () => void
    correcting?: boolean
}) {
    return (
        <Card
            id="p-empty"
            label="No hay productos"
            title="No hay productos"
            hint="Agrega al menos uno"
            active={active}
            onOpen={onOpen}
        >
            <p>
                Agrega al menos un producto con el botón de abajo
                {correcting ? '.' : ', o escanea otra foto.'}
            </p>
        </Card>
    )
}

/** Varios productos que se confirman juntos porque la duda era del ticket, no de cada uno. */
export function GroupCard({
    kind,
    items,
    draft,
    active,
    act,
    onOpen,
    onConfirm,
    onEdit,
    suggest,
    onSuggest,
}: {
    kind: 'list' | 'savings'
    items: DraftItem[]
    draft: Draft
    active: boolean
    act: Act
    onOpen: () => void
    onConfirm: () => void
    onEdit: (item: DraftItem) => void
    suggest: (name: string) => string[]
    onSuggest: (item: DraftItem, name: string) => void
}) {
    const savings = kind === 'savings'
    const { shifted } = draft
    // Confirmar los precios normales cubre también lo demás: tiene que estar dicho aquí.
    const also = [
        draft.several && SEVERAL,
        draft.taxApart && taxNote(draft.taxApart),
        shifted && 'El papel se ve corrido: confirma que cada precio es de su producto.',
        draft.unmatched && 'La suma no cuadraba al leer: compara también los importes.',
    ].filter(Boolean)
    const title = savings
        ? 'Los precios normales no se pudieron comprobar'
        : draft.several
          ? 'Hay dos tickets en la foto'
          : draft.taxApart
            ? 'El impuesto viene aparte'
            : shifted
              ? 'Los precios pudieron quedar recorridos'
              : 'Dales un vistazo antes de guardar'
    const message = savings
        ? 'El ahorro impreso no coincide con las ofertas leídas. Revisa cada precio normal.'
        : draft.several
          ? SEVERAL
          : draft.taxApart
            ? taxNote(draft.taxApart)
            : shifted
              ? 'El papel se ve corrido: confirma que cada precio es de su producto.'
              : 'La suma no cuadraba al leer el ticket. Compara estos productos con tu ticket.'
    return (
        <Card
            id={`p-${kind}`}
            label={title}
            title={title}
            hint={items.length === 1 ? '1 producto' : `${items.length} productos`}
            active={active}
            onOpen={onOpen}
        >
            <p className="flex items-start gap-2">
                <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
                {savings ? [message, ...also].join(' ') : message}
            </p>
            <ul className="divide-y divide-line">
                {items.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-center gap-2 py-1">
                        <span className="min-w-0 flex-1 break-words">
                            {item.name}
                            {/* Un toque los da por revisados: se ve todo lo que cubre. */}
                            <span className="block text-sm text-muted">
                                {item.quantity} × {amountOf(item.unitPrice)}
                            </span>
                        </span>
                        <span className="shrink-0 text-right">
                            {amountOf(item.total)}
                            {savings && (
                                <span className="block text-sm text-muted">
                                    normal {amountOf(item.regularPrice)}
                                </span>
                            )}
                        </span>
                        <button
                            type="button"
                            className={`${button} min-w-11 px-2 text-primary-deep underline`}
                            aria-label={`Corregir ${item.name}`}
                            onClick={() => onEdit(item)}
                        >
                            Corregir
                        </button>
                        {active && (
                            <Suggestions
                                names={suggest(item.name)}
                                onPick={(event, name) => act(event, () => onSuggest(item, name))}
                            />
                        )}
                    </li>
                ))}
            </ul>
            <button type="button" className={primary} onClick={(e) => act(e, onConfirm)}>
                <Check aria-hidden className="size-5" />
                {items.length === 1 ? 'Está correcto' : `Los ${items.length} están correctos`}
            </button>
        </Card>
    )
}
