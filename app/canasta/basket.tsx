'use client'

import { useQuery } from '@tanstack/react-query'
import { ListChecks, Minus, Plus, Share2, Trash2, Undo2 } from 'lucide-react'
import Link from 'next/link'
import { Fragment, useEffect, useRef, useState } from 'react'
import { ApiError, compareBasket, getUsual, type Basket } from '@/src/lib/api'
import { useCity } from '@/src/lib/city'
import { MAX_LIST, saveList, useList, type ListItem } from '@/src/lib/list'
import { PROMOS } from '@/src/lib/promos'
import { loadStores, nearest, readableDistance, whereAmI } from '@/src/lib/stores'
import { CityPicker } from '../_home/city'
import { money, placeOf, readable } from '../_home/format'
import { Screen, Waiting } from '../_home/screen'
import { heading } from '../_home/ui'
import { Button } from '../_ui/button'
import { Alert } from '../_ui/alert'
import { Badge } from '../_ui/badge'
import { Empty } from '../_ui/empty'
import { Card } from '../_ui/card'

const small = 'text-[0.9375rem]'
const count = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`

export function BasketScreen() {
    const list = useList()
    const city = useCity()
    // Lo último que se quitó y dónde estaba, para regresarlo.
    const [removed, setRemoved] = useState<Removed>(null)
    const undo = removed && (
        <Undone
            removed={removed}
            onUndo={() => {
                saveList(list.toSpliced(removed.at, 0, removed.item))
                setRemoved(null)
            }}
        />
    )
    const items = list.map(({ productId, quantity }) => ({ productId, quantity }))
    const query = useQuery({
        queryKey: ['basket', city, items],
        queryFn: ({ signal }) => compareBasket(items, city, signal),
        enabled: items.length > 0,
        // Al cambiar una cantidad se conserva lo anterior en lugar de parpadear.
        placeholderData: (previous) => previous,
    })
    const none = query.error instanceof ApiError && query.error.status === 404
    // Si falla, la pantalla queda como siempre.
    const usual = useQuery({ queryKey: ['usual'], queryFn: ({ signal }) => getUsual(signal) })
    const extra = (usual.data ?? [])
        .filter((one) => !list.some((item) => item.productId === one.productId))
        .slice(0, Math.max(0, MAX_LIST - list.length))
    const addUsual = () =>
        saveList([
            ...list,
            ...extra.map(({ productId, name }) => ({ productId, name, quantity: 1 })),
        ])

    /** Solo productos, cantidades y dónde sale mejor: nada de gasto ni de tickets. */
    async function send() {
        // Lo anterior que se muestra mientras carga puede ser de otra lista u otra ciudad.
        const data = query.isPlaceholderData || query.isError ? undefined : query.data
        const best = data && data.cheapest !== null ? data.stores[data.cheapest] : undefined
        const text = [
            'Lista del súper:',
            ...list.map((item) => `${item.quantity} × ${readable(item.name)}`),
            ...(best ? [`Sale mejor en ${best.store}.`] : []),
            location.origin,
        ].join('\n')
        if (navigator.share) {
            try {
                return await navigator.share({ text })
            } catch (error) {
                // Cerrar la hoja de compartir no es una falla.
                if ((error as Error).name === 'AbortError') return
            }
        }
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
    }
    return (
        <Screen title="Mi lista">
            <CityPicker />
            {!list.length && undo}
            {!list.length && extra.length > 0 ? (
                <Card
                    tone="accent"
                    className="flex flex-col gap-3 p-4"
                    render={<section aria-labelledby="proxima" />}
                >
                    <h2 id="proxima" className={heading}>
                        Tu próxima compra: la hicimos con lo que compras seguido
                    </h2>
                    <ul className="list-disc pl-5">
                        {extra.map((one) => (
                            <li key={one.productId}>{readable(one.name)}</li>
                        ))}
                    </ul>
                    <Button onClick={addUsual}>Usar esta lista</Button>
                </Card>
            ) : !list.length ? (
                <Empty
                    className="mt-auto"
                    icon={<ListChecks />}
                    title={<h2 className={heading}>Tu lista está vacía</h2>}
                >
                    <p className="text-muted">
                        Busca un producto y toca «Agregar a mi lista». Aquí verás cuánto cuesta todo
                        en cada tienda.
                    </p>
                    <Button className="w-full" render={<Link href="/" />}>
                        Buscar productos
                    </Button>
                </Empty>
            ) : (
                <>
                    <List list={list} at={removed?.at} undo={undo} onRemove={setRemoved} />
                    {extra.length > 0 && (
                        <Button variant="link" onClick={addUsual}>
                            Agregar lo que compras seguido ({extra.length})
                        </Button>
                    )}
                    <Button variant="outline" onClick={() => void send()}>
                        <Share2 aria-hidden className="size-5 shrink-0" />
                        Mandar lista
                    </Button>
                    {none ? (
                        <Alert>
                            Ya no hay precios de estos productos. Quítalos y agrega otros.
                        </Alert>
                    ) : !query.data ? (
                        <Waiting query={query} />
                    ) : (
                        <Stores basket={query.data} city={city} />
                    )}
                </>
            )}
        </Screen>
    )
}

type Removed = { item: ListItem; at: number } | null

function Undone({ removed, onUndo }: { removed: NonNullable<Removed>; onUndo: () => void }) {
    const undo = useRef<HTMLButtonElement>(null)
    // El botón que se tocó ya no existe.
    useEffect(() => undo.current?.focus({ preventScroll: true }), [removed])
    return (
        <Card
            tone="accent"
            className="enter flex flex-wrap items-center justify-between gap-2 py-2 pr-2 pl-4"
        >
            <p role="status" className="min-w-0 flex-1 basis-32">
                Quitaste {readable(removed.item.name)}
            </p>
            <Button ref={undo} onClick={onUndo} variant="outline">
                <Undo2 aria-hidden className="size-5" />
                Deshacer
            </Button>
        </Card>
    )
}

function List({
    list,
    at: gone,
    undo,
    onRemove,
}: {
    list: ListItem[]
    /** En qué lugar va el aviso de lo que se quitó. */
    at?: number
    undo: React.ReactNode
    onRemove: (removed: Removed) => void
}) {
    const change = (id: string, by: number) =>
        saveList(
            list.map((item) =>
                item.productId === id
                    ? { ...item, quantity: Math.max(1, item.quantity + by) }
                    : item,
            ),
        )
    return (
        <section aria-labelledby="lista">
            <h2 id="lista" className={heading}>
                {count(list.length)}
            </h2>
            {list.length >= MAX_LIST && (
                <p className={`${small} text-muted`}>Es lo más que cabe en una lista.</p>
            )}
            <ul className="mt-2 flex flex-col gap-2">
                {list.map((item, at) => {
                    const { productId, name, quantity } = item
                    return (
                        <Fragment key={productId}>
                            {gone === at && <li>{undo}</li>}
                            <Card className="flex flex-col gap-2 p-3" render={<li />}>
                                <Link
                                    href={`/productos/${encodeURIComponent(productId)}`}
                                    className="flex min-h-12 min-w-0 items-center font-semibold focus-visible:outline-2 focus-visible:outline-primary"
                                >
                                    {readable(name)}
                                </Link>
                                {/* Lo que quita va en la otra orilla, lejos de más y menos. */}
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <Button
                                        aria-label={`Quitar ${name} de la lista`}
                                        onClick={() => {
                                            onRemove({ item, at })
                                            saveList(list.filter((one) => one !== item))
                                        }}
                                        variant="destructive-ghost"
                                        size="text"
                                    >
                                        <Trash2 aria-hidden className="size-5" />
                                        Quitar
                                    </Button>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            aria-label={`Uno menos de ${name}`}
                                            disabled={quantity <= 1}
                                            onClick={() => change(productId, -1)}
                                            variant="outline"
                                            size="icon"
                                        >
                                            <Minus aria-hidden className="size-5" />
                                        </Button>
                                        <span
                                            aria-live="polite"
                                            className="min-w-8 text-center font-semibold"
                                        >
                                            {quantity}
                                        </span>
                                        <Button
                                            aria-label={`Uno más de ${name}`}
                                            onClick={() => change(productId, 1)}
                                            variant="outline"
                                            size="icon"
                                        >
                                            <Plus aria-hidden className="size-5" />
                                        </Button>
                                    </div>
                                </div>
                            </Card>
                        </Fragment>
                    )
                })}
                {gone !== undefined && gone >= list.length && <li>{undo}</li>}
            </ul>
        </section>
    )
}

function Stores({ basket, city }: { basket: Basket; city: string }) {
    const { stores, items, cheapest, substitutes, gone } = basket
    const [near, setNear] = useState<Map<string, string> | string>('')
    const nameOf = (id: string) => readable(items.find((item) => item.productId === id)?.name ?? '')
    const names = (ids: string[]) => ids.map(nameOf).join(', ')
    const complete = stores.filter((store) => store.complete).length

    async function locate() {
        setNear('Buscando…')
        try {
            const [file, here] = await Promise.all([loadStores(), whereAmI()])
            setNear(
                new Map(nearest(file, here).map(({ store, km }) => [store, readableDistance(km)])),
            )
        } catch {
            setNear('No pudimos saber dónde estás. Revisa el permiso de ubicación.')
        }
    }

    if (!stores.length)
        return (
            <Alert>
                Todavía no hay precios de tu lista en esta ciudad. Escanea un ticket para empezar.
            </Alert>
        )
    return (
        <section aria-labelledby="por-tienda" className="flex flex-col gap-3">
            <h2 id="por-tienda" className={heading}>
                Cuánto cuesta en cada tienda
            </h2>
            <p className="text-muted">
                {complete === 0
                    ? 'Ninguna tienda tiene toda tu lista: sus totales no se pueden comparar entre sí.'
                    : cheapest === null
                      ? city
                          ? 'Falta otra tienda de tu ciudad con toda tu lista y precios recientes para decir cuál es más barata.'
                          : 'Elige tu ciudad para saber cuál es más barata: no comparamos una ciudad con otra.'
                      : 'Solo comparamos las tiendas que tienen toda tu lista con precios recientes.'}
            </p>
            {gone.length > 0 && <p>{count(gone.length)} de tu lista ya no tienen precio.</p>}
            <ol className="flex flex-col gap-2">
                {stores.map((store, i) => (
                    <Card
                        key={`${store.store}|${store.city}|${store.online}`}
                        className="flex flex-col gap-1 p-4"
                        render={<li />}
                    >
                        {i === cheapest && <Badge>La más barata</Badge>}
                        <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-xl font-bold">
                            <span className="min-w-0">{store.store}</span>
                            <span>{money(store.total)}</span>
                        </p>
                        <p className={`${small} text-muted`}>
                            {placeOf(store)}
                            {near instanceof Map &&
                                near.has(store.store) &&
                                ` · la más cercana a ${near.get(store.store)}`}
                        </p>
                        <p className={store.complete ? 'font-medium' : 'font-medium text-danger'}>
                            {store.complete
                                ? 'Tiene toda tu lista'
                                : `Total incompleto: tiene ${store.found} de ${items.length}`}
                        </p>
                        {store.missing.length > 0 && (
                            <p className={small}>Le falta: {names(store.missing)}.</p>
                        )}
                        {store.old.length > 0 && (
                            <p className={small}>
                                Con precio viejo, puede haber cambiado: {names(store.old)}.
                            </p>
                        )}
                        {store.conditions.map(({ productId, promo }) => (
                            <p key={productId} className={small}>
                                {nameOf(productId)}: ese precio es{' '}
                                {(
                                    PROMOS[promo as keyof typeof PROMOS] ?? 'con condición'
                                ).toLowerCase()}
                                .
                            </p>
                        ))}
                    </Card>
                ))}
            </ol>
            <Button onClick={() => void locate()} variant="outline">
                Ver qué tan lejos quedan
            </Button>
            {typeof near === 'string' && near && <p role="status">{near}</p>}
            {substitutes.length > 0 && (
                <section aria-labelledby="parecidos">
                    <h3 id="parecidos" className={heading}>
                        En lugar de lo que falta
                    </h3>
                    <p className={`${small} text-muted`}>
                        Se parecen, pero pueden no ser iguales. No los sumamos.
                    </p>
                    <ul className="mt-2 flex flex-col gap-2">
                        {substitutes.flatMap(({ productId, options }) =>
                            options.map((option) => (
                                <li key={`${productId}|${option.id}`}>
                                    <Card
                                        press
                                        className="block p-3"
                                        render={
                                            <Link
                                                href={`/productos/${encodeURIComponent(option.id)}`}
                                            />
                                        }
                                    >
                                        <span className={`${small} block text-muted`}>
                                            Por {nameOf(productId)}
                                        </span>
                                        <span className="block font-semibold">
                                            {readable(option.name)}
                                        </span>
                                        <span className={`${small} block`}>
                                            {money(option.price)} en {option.store} ·{' '}
                                            {placeOf(option)}
                                        </span>
                                    </Card>
                                </li>
                            )),
                        )}
                    </ul>
                </section>
            )}
        </section>
    )
}
