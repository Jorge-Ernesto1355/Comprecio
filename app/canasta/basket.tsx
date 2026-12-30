'use client'

import { useQuery } from '@tanstack/react-query'
import { Minus, Plus, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { ApiError, compareBasket, type Basket } from '@/src/lib/api'
import { useCity } from '@/src/lib/city'
import { MAX_LIST, saveList, useList, type ListItem } from '@/src/lib/list'
import { PROMOS } from '@/src/lib/promos'
import { loadStores, nearest, readableDistance, whereAmI } from '@/src/lib/stores'
import { CityPicker } from '../_home/city'
import { money, placeOf, readable } from '../_home/format'
import { Screen, Waiting } from '../_home/screen'
import { card, heading, main, outline, softCard } from '../_home/ui'

const small = 'text-[0.9375rem]'
const count = (n: number) => `${n} ${n === 1 ? 'producto' : 'productos'}`

export function BasketScreen() {
    const list = useList()
    const city = useCity()
    const items = list.map(({ productId, quantity }) => ({ productId, quantity }))
    const query = useQuery({
        queryKey: ['basket', city, items],
        queryFn: ({ signal }) => compareBasket(items, city, signal),
        enabled: items.length > 0,
        // Al cambiar una cantidad se conserva lo anterior en lugar de parpadear.
        placeholderData: (previous) => previous,
    })
    const none = query.error instanceof ApiError && query.error.status === 404
    return (
        <Screen title="Mi lista">
            <CityPicker />
            {!list.length ? (
                <div className={`${softCard} p-5 text-center`}>
                    <h2 className={heading}>Tu lista está vacía</h2>
                    <p className="mt-1 text-muted">
                        Busca un producto y toca «Agregar a mi lista». Aquí verás cuánto cuesta todo
                        en cada tienda.
                    </p>
                    <Link href="/" className={`${main} mt-4`}>
                        Buscar productos
                    </Link>
                </div>
            ) : (
                <>
                    <List list={list} />
                    {none ? (
                        <p className={`${softCard} p-4`}>
                            Ya no hay precios de estos productos. Quítalos y agrega otros.
                        </p>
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

function List({ list }: { list: ListItem[] }) {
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
                {list.map(({ productId, name, quantity }) => (
                    <li key={productId} className={`${card} flex flex-wrap items-center gap-2 p-3`}>
                        <Link
                            href={`/productos/${encodeURIComponent(productId)}`}
                            className="flex min-h-11 min-w-0 flex-1 basis-40 items-center font-semibold"
                        >
                            {readable(name)}
                        </Link>
                        <div className="ml-auto flex items-center gap-1">
                            <button
                                type="button"
                                aria-label={`Uno menos de ${name}`}
                                disabled={quantity <= 1}
                                className={`${outline} size-12 px-0! disabled:opacity-40`}
                                onClick={() => change(productId, -1)}
                            >
                                <Minus aria-hidden className="size-5" />
                            </button>
                            <span aria-live="polite" className="min-w-8 text-center font-semibold">
                                {quantity}
                            </span>
                            <button
                                type="button"
                                aria-label={`Uno más de ${name}`}
                                className={`${outline} size-12 px-0!`}
                                onClick={() => change(productId, 1)}
                            >
                                <Plus aria-hidden className="size-5" />
                            </button>
                            <button
                                type="button"
                                aria-label={`Quitar ${name} de la lista`}
                                className={`${outline} size-12 border-transparent! px-0! text-danger`}
                                onClick={() =>
                                    saveList(list.filter((item) => item.productId !== productId))
                                }
                            >
                                <Trash2 aria-hidden className="size-5" />
                            </button>
                        </div>
                    </li>
                ))}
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
            <p className={`${softCard} p-4`}>
                Todavía no hay precios de tu lista en esta ciudad. Escanea un ticket para empezar.
            </p>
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
                    <li
                        key={`${store.store}|${store.city}|${store.online}`}
                        className={`${card} flex flex-col gap-1 p-4`}
                    >
                        {i === cheapest && (
                            <p className={`${small} font-bold text-success`}>La más barata</p>
                        )}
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
                    </li>
                ))}
            </ol>
            <button type="button" className={outline} onClick={() => void locate()}>
                Ver qué tan lejos quedan
            </button>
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
                                    <Link
                                        href={`/productos/${encodeURIComponent(option.id)}`}
                                        className={`${card} press block p-3`}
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
                                    </Link>
                                </li>
                            )),
                        )}
                    </ul>
                </section>
            )}
        </section>
    )
}
