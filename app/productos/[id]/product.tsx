'use client'

import { useQuery } from '@tanstack/react-query'
import { Camera, Check, ListPlus, MapPin, Search } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ApiError, getPrices, type ProductPrices, type StoreHistory } from '@/src/lib/api'
import { sameCity, useCity } from '@/src/lib/city'
import { toggleInList, useList } from '@/src/lib/list'
import { CityPicker } from '../../_home/city'
import { secondaryLink, ServiceError } from '../../_error/service-error'
import { RollingNumber } from '../../_fx/rolling-number'
import { artFor } from '../../_home/art'
import { BackHeader, headerTitle } from '../../_home/back-header'
import { offerText, type Promo } from '@/src/lib/promos'
import {
    daysInMexico as daysSince,
    longAgo,
    longDate,
    money,
    perUnit,
    placeOf,
    readable,
} from '../../_home/format'
import { CategoryIcon } from '../../_home/category-icon'
import { SearchSheet } from '../../_home/search'
import { openFrom } from '../../_home/sheet'
import {
    ActionBar,
    Bar,
    card,
    heading,
    main,
    outline,
    SLOW,
    softCard,
    useFailed,
    useSlow,
} from '../../_home/ui'
import { History } from './history'
import { ProductPhoto } from './photo'
import { ReportPrice } from './report'

type Entry = {
    store: string
    price: number
    date: string
    offer?: boolean
    promo?: Promo
    city?: string
    online?: boolean
    people?: number
}
type Content = { amount: number; unit: string } | null
type Similar = Entry & { id: string; name: string }
type Order = 'low' | 'high' | 'recent'

/** Para los parecidos, que no dicen cuánto dura su precio. */
const OLD_DAYS = 60
const keyOf = ({ store, city, online }: Entry) =>
    `${store}|${city ?? ''}|${online ? 'en línea' : ''}`

/**
 * Lo que se puede comparar entre sí: una sola ciudad, sin lo de internet. Con varias ciudades y
 * ninguna elegida, no se dice cuál tienda es la más barata.
 */
function byPlace(list: Entry[], city: string) {
    const stores = list.filter((entry) => !entry.online)
    const mine = city ? stores.filter((entry) => entry.city && sameCity(entry.city, city)) : []
    const here = mine.length ? mine : stores.length ? stores : list
    const places = new Set(here.map((entry) => `${entry.city ?? ''}${entry.online ? '@' : ''}`))
    return {
        here,
        others: list.filter((entry) => !here.includes(entry)),
        /** Se pidió una ciudad y ahí no hay. */
        elsewhere: !!city && !mine.length,
        single: places.size === 1,
    }
}

const orders: { value: Order; label: string; compare: (a: Entry, b: Entry) => number }[] = [
    { value: 'low', label: 'Menor precio', compare: (a, b) => a.price - b.price },
    { value: 'high', label: 'Mayor precio', compare: (a, b) => b.price - a.price },
    { value: 'recent', label: 'Más reciente', compare: (a, b) => b.date.localeCompare(a.date) },
]

const small = 'text-[0.9375rem]'
/** La resta de precios sin los restos de los decimales. */
const gap = (a: number, b: number) => Math.round((a - b) * 100) / 100
const oldNote = (days: number) => `Precio de ${longAgo(days)}. Puede haber cambiado.`

/** El más barato de los precios recientes o, si no hay, de todos. */
function cheapest(list: Entry[], freshDays: number) {
    const recent = list.filter((entry) => daysSince(entry.date) <= freshDays)
    const pool = recent.length ? recent : list
    const price = Math.min(...pool.map((entry) => entry.price))
    return {
        old: !recent.length,
        /** Hay uno más bajo, pero es viejo: decir solo «el más barato» confundiría. */
        beaten: list.some((entry) => entry.price < price),
        winners: pool.filter((entry) => entry.price === price),
        price,
        savings: gap(Math.max(...pool.map((entry) => entry.price)), price),
    }
}

function subscribe(change: () => void) {
    window.addEventListener('online', change)
    window.addEventListener('offline', change)
    return () => {
        window.removeEventListener('online', change)
        window.removeEventListener('offline', change)
    }
}

/** `early`: lo que el servidor ya puso en la página; se confirma al abrir. */
export function ProductScreen({ id, early }: { id: string; early?: ProductPrices }) {
    const prices = useQuery({
        queryKey: ['prices', id],
        queryFn: ({ signal }) => getPrices(id, signal),
        initialData: early,
        initialDataUpdatedAt: 0,
    })
    const online = useSyncExternalStore(
        subscribe,
        () => navigator.onLine,
        () => true,
    )
    const data = prices.data
    const missing = prices.error instanceof ApiError && prices.error.status === 404
    const failed = useFailed(prices)
    const slow = useSlow(!data && !failed)
    const name = data && readable(data.name)

    useEffect(() => {
        if (name) document.title = `${name} · Comprecio`
    }, [name])

    return (
        <>
            <BackHeader>
                <p className={headerTitle}>Producto</p>
            </BackHeader>
            <main className="flex flex-1 flex-col bg-[#f8faf9] text-base leading-normal break-words">
                <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-5">
                    {data ? (
                        <Product
                            id={id}
                            name={data.name}
                            unit={data.unit}
                            content={data.content}
                            category={data.category}
                            all={data.prices}
                            freshDays={data.freshDays}
                            history={data.history}
                            similar={data.similar}
                        />
                    ) : missing ? (
                        <div role="alert" className={`${card} p-5 text-center`}>
                            <h1 className={heading}>No encontramos este producto.</h1>
                            <Link href="/" className={`${main} mt-4`}>
                                Volver al inicio
                            </Link>
                        </div>
                    ) : failed ? (
                        <ServiceError
                            scene="server"
                            title={
                                online ? 'No pudimos conectar con Comprecio' : 'No tienes internet'
                            }
                            onRetry={() => prices.refetch({ cancelRefetch: false })}
                            autoRetry
                            busy={prices.isFetching}
                            secondary={
                                <a href="/tickets/escanear" data-sound className={secondaryLink}>
                                    Escanear ticket
                                </a>
                            }
                        >
                            {!online && <p>Revisa tu wifi o tus datos.</p>}
                            <p>Tus tickets siguen guardados en este teléfono.</p>
                        </ServiceError>
                    ) : (
                        <div role="status" className="flex flex-col gap-5">
                            <span className={slow ? '' : 'sr-only'}>
                                {slow ? SLOW : 'Cargando precios…'}
                            </span>
                            <Bar className="mx-auto size-24" />
                            <Bar className="mx-auto h-8 w-2/3" />
                            <Bar className="h-36 w-full" />
                            <Bar className="h-20 w-full" />
                            <Bar className="h-20 w-full" />
                        </div>
                    )}
                    <Actions
                        product={data && data.prices.length > 0 ? { id, name: data.name } : null}
                    />
                </div>
            </main>
        </>
    )
}

/** Lo que se hace de pie en la tienda: apuntarlo y buscar el siguiente. */
function Actions({ product }: { product: { id: string; name: string } | null }) {
    const [searching, setSearching] = useState(false)
    const inList = useList().some((item) => item.productId === product?.id)
    return (
        <ActionBar>
            <div className="flex flex-wrap gap-2 *:flex-auto">
                <button
                    type="button"
                    aria-haspopup="dialog"
                    className={outline}
                    onClick={openFrom(() => setSearching(true))}
                >
                    <Search aria-hidden className="size-5 shrink-0" />
                    Buscar otro
                </button>
                {product && (
                    <button
                        type="button"
                        aria-pressed={inList}
                        className={
                            inList ? `${outline} border-primary bg-primary-soft` : `${main} px-3`
                        }
                        onClick={() => toggleInList(product.id, product.name)}
                    >
                        {inList ? (
                            <Check aria-hidden className="size-5 shrink-0" />
                        ) : (
                            <ListPlus aria-hidden className="size-5 shrink-0" />
                        )}
                        {inList ? 'Está en mi lista' : 'Agregar a mi lista'}
                    </button>
                )}
            </div>
            {searching && <SearchSheet onClose={() => setSearching(false)} />}
        </ActionBar>
    )
}

const scan = (
    <a href="/tickets/escanear" data-sound className={`${main} mt-3 w-full`}>
        <Camera aria-hidden className="draw size-5 shrink-0" />
        Escanear ticket
    </a>
)

function Product({
    id,
    name,
    unit,
    content,
    category,
    all,
    freshDays,
    history,
    similar,
}: {
    id: string
    name: string
    unit?: 'kilo' | 'pieza' | null
    content?: Content
    category?: { slug: string; label: string }
    all: Entry[]
    freshDays: number
    history: StoreHistory[]
    similar: Similar[]
}) {
    // Los dibujos son funciones sin estado: se llaman, no se declaran al vuelo.
    const art = artFor(name)?.({ className: 'blur-up size-16' })
    const city = useCity()
    const { here: list, others: away, elsewhere, single } = byPlace(all, city)
    const best = list.length ? cheapest(list, freshDays) : null
    const several = list.length > 1
    const listedIn = new Set(all.map((entry) => entry.store)).size
    const others = similar.length > 0 && <Alike list={similar} />

    return (
        <>
            <div className="flex flex-col items-center gap-1 text-center">
                <ProductPhoto id={id}>
                    {art ?? <CategoryIcon slug={category?.slug} className="draw size-10" />}
                </ProductPhoto>
                <h1 className="mt-2 text-[min(1.625rem,8vw)] leading-tight font-bold tracking-tight text-balance">
                    {readable(name)}
                </h1>
                {category && (
                    <Link
                        href={`/categorias/${category.slug}`}
                        className="flex min-h-12 items-center font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary"
                    >
                        {category.label}
                    </Link>
                )}
                {best && (
                    <p className="text-muted">
                        Lo encontramos en {listedIn} {listedIn === 1 ? 'tienda' : 'tiendas'}
                    </p>
                )}
            </div>

            {!best ? (
                <div className={`${softCard} p-4 text-center`}>
                    <p>Todavía no hay precios confiables para comparar.</p>
                    <p className="mt-1 text-muted">Escanea tu ticket y ayuda a comparar.</p>
                    {scan}
                </div>
            ) : (
                <>
                    <CityPicker />
                    {elsewhere && (
                        <p role="status" className={`${softCard} p-4`}>
                            Todavía no tenemos precios en {city}. Estos son de otros lugares.
                        </p>
                    )}
                    <section
                        aria-labelledby="destacado"
                        className="rounded-2xl border border-[#a7e3c8] bg-primary-soft p-4 text-center shadow-soft"
                    >
                        <h2 id="destacado" className="font-semibold text-success">
                            {best.old || !single
                                ? `${several ? 'El más barato' : 'El único precio'} que conocemos`
                                : several
                                  ? 'El más barato'
                                  : 'Precio'}
                        </h2>
                        <p className="mt-1 text-xl leading-snug font-bold">
                            {best.winners.length === 1
                                ? best.winners[0].store
                                : `Cuesta lo mismo en ${
                                      best.winners.length === 2
                                          ? `${best.winners[0].store} y ${best.winners[1].store}`
                                          : `${best.winners.length} tiendas`
                                  }`}
                        </p>
                        <p className={`${small} text-muted`}>
                            {[...new Set(best.winners.map(placeOf))].join(' y ')}
                        </p>
                        <p className="mt-1 text-[min(2.25rem,11vw)] leading-tight font-bold tracking-tight whitespace-nowrap">
                            <RollingNumber value={best.price} format={money} />
                        </p>
                        {unit && <p className="font-semibold">por {unit}</p>}
                        {content && <p className="font-semibold">{perUnit(best.price, content)}</p>}
                        {best.winners.every((entry) => entry.offer) && (
                            <p className={`${small} font-medium text-success`}>
                                {offerText(best.winners[0], 'Es precio de oferta')}
                            </p>
                        )}
                        {best.beaten && (
                            <p className={`${small} text-muted`}>
                                Entre los precios recientes. Hay uno más bajo, pero ya es viejo.
                            </p>
                        )}
                        {!single && (
                            <p className={`${small} text-muted`}>
                                Son precios de varios lugares. Elige tu ciudad para compararlos.
                            </p>
                        )}
                        {single && best.savings > 0 && (
                            <p className={`${small} font-medium text-success`}>
                                Ahorras {money(best.savings)} contra la tienda más cara
                            </p>
                        )}
                        {best.old && (
                            <p className={`${small} mt-1 text-muted`}>
                                {oldNote(
                                    Math.max(...best.winners.map((entry) => daysSince(entry.date))),
                                )}
                            </p>
                        )}
                    </section>
                    <Stores
                        id={id}
                        title="Tiendas que lo tienen"
                        list={list}
                        best={best}
                        single={single}
                        content={content}
                        freshDays={freshDays}
                    />
                    {away.length > 0 && (
                        <Stores
                            id={id}
                            title="En otros lugares o en línea"
                            list={away}
                            content={content}
                            freshDays={freshDays}
                        />
                    )}
                    <Link href="/tiendas" className={outline}>
                        <MapPin aria-hidden className="size-5 shrink-0" />
                        Ver tiendas cerca de mí
                    </Link>
                    <History history={history} />
                    {others}
                    {listedIn === 1 && (
                        <div className={`${softCard} p-4 text-center`}>
                            <p>
                                Solo tenemos el precio de una tienda. Escanea tu ticket y ayuda a
                                comparar.
                            </p>
                            {scan}
                        </div>
                    )}
                </>
            )}
            {!best && others}
        </>
    )
}

/** No se juntan solos: sus precios no cuentan arriba. */
function Alike({ list }: { list: Similar[] }) {
    return (
        <section aria-labelledby="parecidos">
            <h2 id="parecidos" className={heading}>
                Puede ser el mismo producto
            </h2>
            <p className={`${small} mt-1 text-muted`}>
                En otras tiendas se llama distinto. Revisa que sea igual.
            </p>
            <ul className="mt-3 flex flex-col gap-2">
                {list.map((item) => {
                    const days = daysSince(item.date)
                    return (
                        <li key={item.id}>
                            <Link
                                href={`/productos/${encodeURIComponent(item.id)}`}
                                className={`${card} press lift block p-4`}
                            >
                                <span className="block font-semibold">{readable(item.name)}</span>
                                <span className="flex flex-wrap items-baseline justify-between gap-x-4 text-xl font-bold">
                                    <span className="min-w-0">{item.store}</span>
                                    <span>{money(item.price)}</span>
                                </span>
                                <span className={`${small} block font-medium`}>
                                    {placeOf(item)}
                                </span>
                                <span className={`${small} block text-muted`}>
                                    {days > OLD_DAYS
                                        ? oldNote(days)
                                        : `Precio del ${longDate(item.date)}`}
                                </span>
                            </Link>
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}

function Stores({
    id,
    title,
    list,
    best,
    single = false,
    content,
    freshDays,
}: {
    id: string
    title: string
    list: Entry[]
    /** Solo donde se vale comparar. */
    best?: ReturnType<typeof cheapest>
    single?: boolean
    content?: Content
    freshDays: number
}) {
    const uid = useId()
    const [order, setOrder] = useState<Order>('low')
    const [moved, setMoved] = useState(false)
    const rows = useRef<HTMLOListElement>(null)
    // Dónde estaba cada fila antes de reordenar.
    const before = useRef(new Map<Element, number>())
    const chosen = orders.find((option) => option.value === order)!
    // `sort` es estable: en empates queda el orden en que llegaron.
    const sorted = [...list].sort(chosen.compare)

    useLayoutEffect(() => {
        const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        for (const [row, top] of before.current) {
            const by = top - row.getBoundingClientRect().top
            if (by && !still)
                row.animate?.([{ transform: `translateY(${by}px)` }, { transform: 'none' }], {
                    duration: 300,
                    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                })
        }
        before.current.clear()
    }, [order])

    function sortBy(value: Order) {
        for (const row of rows.current?.children ?? [])
            before.current.set(row, row.getBoundingClientRect().top)
        setOrder(value)
        setMoved(true)
    }

    return (
        <section aria-labelledby={uid}>
            <h2 id={uid} className={heading}>
                {title}
            </h2>
            {list.length > 1 && (
                <fieldset className="mt-3">
                    <legend className={`${small} text-muted`}>Ordenar por</legend>
                    <div className="mt-1 flex flex-wrap gap-2">
                        {orders.map((option) => (
                            <label
                                key={option.value}
                                className="press flex min-h-12 flex-auto cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-edge bg-surface px-3 font-semibold has-checked:border-primary has-checked:bg-primary-soft has-checked:text-success has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
                            >
                                <input
                                    type="radio"
                                    name={`orden${uid}`}
                                    className="sr-only"
                                    checked={order === option.value}
                                    onChange={() => sortBy(option.value)}
                                />
                                {order === option.value && (
                                    <Check aria-hidden className="draw size-5 shrink-0" />
                                )}
                                {option.label}
                            </label>
                        ))}
                    </div>
                </fieldset>
            )}
            <p aria-live="polite" className="sr-only">
                {moved ? `Ordenado por ${chosen.label.toLowerCase()}` : ''}
            </p>
            <ol ref={rows} className="stagger mt-3 flex flex-col gap-2">
                {sorted.map((entry) => {
                    const days = daysSince(entry.date)
                    const more = best && single ? gap(entry.price, best.price) : 0
                    return (
                        <li key={keyOf(entry)} className={`${card} p-4`}>
                            {single && list.length > 1 && best?.winners.includes(entry) && (
                                <span className={`${small} block font-bold text-success`}>
                                    El más barato
                                </span>
                            )}
                            <span className="flex flex-wrap items-baseline justify-between gap-x-4 text-xl font-bold">
                                <span className="min-w-0">{entry.store}</span>
                                <span>{money(entry.price)}</span>
                            </span>
                            <span className={`${small} block font-medium`}>{placeOf(entry)}</span>
                            {entry.offer && (
                                <span className={`${small} block font-medium text-success`}>
                                    {offerText(entry)}
                                </span>
                            )}
                            {content && (
                                <span className={`${small} block text-muted`}>
                                    {perUnit(entry.price, content)}
                                </span>
                            )}
                            {more !== 0 && (
                                <span className={`${small} block font-medium`}>
                                    {`${money(Math.abs(more))} ${more > 0 ? 'más' : 'menos'}`}
                                </span>
                            )}
                            <span className={`${small} block text-muted`}>
                                {days > freshDays
                                    ? oldNote(days)
                                    : `Precio del ${longDate(entry.date)}`}
                                {entry.people !== undefined &&
                                    ` · lo ${entry.people === 1 ? 'reportó 1 persona' : `reportaron ${entry.people} personas`}`}
                            </span>
                            <ReportPrice productId={id} store={entry.store} price={entry.price} />
                        </li>
                    )
                })}
            </ol>
        </section>
    )
}
