import {
    ArrowDown,
    ArrowUp,
    Camera,
    Check,
    ChevronLeft,
    ChevronRight,
    CreditCard,
    LayoutGrid,
    Lightbulb,
    ListChecks,
    MapPin,
    PiggyBank,
    Search,
    ShoppingBasket,
    Store,
    Tag,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { createElement, useRef, useState } from 'react'
import { getMonth, getPopular, type Home } from '@/src/lib/api'
import { useCity } from '@/src/lib/city'
import { RollingNumber } from '../_fx/rolling-number'
import { AppleArt, artFor, BreadArt, EggArt, MilkArt, PopularArt } from './art'
import { CategoryIcon } from './category-icon'
import {
    daysAgo,
    longDate,
    money,
    monthLabel,
    monthName,
    monthTitle,
    shiftMonth,
    shortName,
    whereNote,
} from './format'
import { heading, useFailed } from './ui'
import { Button } from '../_ui/button'
import { Badge } from '../_ui/badge'
import { Card } from '../_ui/card'
import { DepthCarousel, DepthContent } from '../_ui/depth-carousel'
import { Skeleton } from '../_ui/skeleton'

const small = 'text-[0.9375rem]'
const iconBox = 'flex items-center justify-center rounded-lg'

/**
 * El gasto y ahorro de un mes; abre en el actual y deja recorrer los pasados.
 * Sin datos (`undefined`) cada módulo dibuja su misma forma, con huecos.
 */
export function Month({ home, first }: { home?: Home; first: boolean }) {
    const current = home?.month.start.slice(0, 7)
    const oldest = home?.firstMonth?.slice(0, 7)
    const latest = home?.lastMonth?.slice(0, 7)
    const [picked, setPicked] = useState<string | null>(null)
    const [moved, setMoved] = useState(false)
    // Si cambia el mes a media noche, lo elegido nunca queda en el futuro ni fuera del recorrido.
    const past = current && oldest && picked && picked < current && picked >= oldest ? picked : null
    const query = useQuery({
        queryKey: ['month', past],
        queryFn: ({ signal }) => getMonth(past!, signal),
        enabled: !!past,
    })
    const fresh = past ? query.data : home?.month
    // Mientras llega otro mes se conserva el anterior, atenuado.
    const [kept, setKept] = useState(fresh)
    if (fresh && fresh !== kept) setKept(fresh)
    const failed = useFailed(query, past)
    const month = fresh ?? kept
    const stale = !!past && !fresh && !failed

    const selected = past ?? current
    const label = (ym: string) => monthLabel(ym, current!)
    const name = selected ? label(selected) : monthName()
    // Los textos hablan del mes de las cifras que se ven, no del que se está pidiendo.
    const shown = month?.start.slice(0, 7)
    const isCurrent = shown === current
    const when = !shown || isCurrent ? 'este mes' : `en ${label(shown)}`

    function go(target: string) {
        setMoved(true)
        // El actual no se guarda: así sigue siendo el actual aunque cambie el mes.
        setPicked(target === current ? null : target)
    }

    const none = month?.tickets === 0
    const offerLast = none && !past && !!latest
    const [saved, note] = !month
        ? [null, null]
        : none
          ? isCurrent
              ? ['Aún sin tickets', '¡Escanea uno!']
              : ['Sin tickets', `En ${label(shown!)}`]
          : month.saved === null
            ? ['Aún no sabemos', 'Faltan precios']
            : [money(month.saved), month.saved > 0 ? 'Contra el promedio' : `Sin ahorros ${when}`]
    const phrase = !month
        ? null
        : none
          ? !isCurrent
              ? `No tienes tickets de ${label(shown!)}.`
              : latest
                ? `Todavía no tienes tickets de ${label(shown!)}.`
                : first
                  ? 'Escanea tu primer ticket para ver tu gasto y tu ahorro.'
                  : 'Escanea el ticket de tu próxima compra y aquí verás tu gasto y tu ahorro.'
          : month.saved === null
            ? 'Todavía no podemos comparar tus precios. Con más tickets te diremos cuánto ahorras.'
            : month.saved > 0
              ? `Pagaste ${money(month.saved)} menos que el precio normal o promedio de esos productos.`
              : 'No encontramos ahorros contra el precio promedio.'
    const amount =
        'text-[length:clamp(1.25rem,6.6vw,1.625rem)] leading-tight font-bold tracking-tight whitespace-nowrap'
    const words = 'text-xl leading-tight font-bold tracking-tight text-balance'
    return (
        <section aria-labelledby="mes">
            <h2 id="mes" tabIndex={-1} className={`${heading} scroll-mt-4`}>
                Tu gasto y ahorro en {name}
            </h2>
            {current && oldest && oldest < current && (
                <div className="mt-3 flex items-center justify-between gap-2">
                    {[-1, 1].map((by) => {
                        const target = shiftMonth(selected!, by)
                        const off = target < oldest || target > current
                        const Chevron = by < 0 ? ChevronLeft : ChevronRight
                        return (
                            <Button
                                key={by}
                                variant="outline"
                                size="icon"
                                aria-label={`Ver ${label(target)}`}
                                aria-disabled={off}
                                className={`aria-disabled:cursor-default! aria-disabled:opacity-40! ${by < 0 ? 'order-first' : 'order-last'}`}
                                onClick={() => !off && go(target)}
                            >
                                <Chevron aria-hidden className="size-[24px]" />
                            </Button>
                        )
                    })}
                    <p className="min-w-0 text-center text-[min(1rem,5vw)] font-semibold">
                        {monthTitle(selected!)}
                    </p>
                </div>
            )}
            <p aria-live="polite" className="sr-only">
                {moved ? `${stale ? 'Cargando' : 'Mostrando'} ${name}` : ''}
            </p>
            {failed ? (
                <Card role="alert" tone="soft" className="mt-3 p-4">
                    <p>No pudimos cargar {name}.</p>
                    <Button
                        data-sound
                        aria-disabled={query.isFetching}
                        onClick={() => void query.refetch({ cancelRefetch: false })}
                        variant="outline"
                        className="mt-2 w-full"
                    >
                        {query.isFetching ? 'Reintentando…' : 'Intentar de nuevo'}
                    </Button>
                </Card>
            ) : (
                <div aria-busy={stale} className={stale ? 'opacity-50' : ''}>
                    <div aria-hidden={stale || undefined}>
                        {/* Lado a lado; solo se apilan con letra muy grande. */}
                        <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-3">
                            <Card tone="accent" className="p-3">
                                <span
                                    aria-hidden
                                    className={`${iconBox} size-9 bg-[#d1f6e5] text-success`}
                                >
                                    <PiggyBank className="draw size-5" />
                                </span>
                                <dt className={`${small} mt-3 text-muted`}>Ahorro estimado</dt>
                                <dd>
                                    {month ? (
                                        <>
                                            <span
                                                className={`block text-success ${none || month.saved === null ? words : amount}`}
                                            >
                                                {!none && month.saved !== null ? (
                                                    <RollingNumber
                                                        value={month.saved}
                                                        format={money}
                                                    />
                                                ) : (
                                                    saved
                                                )}
                                            </span>
                                            <Badge className="mt-1.5">{note}</Badge>
                                        </>
                                    ) : (
                                        <>
                                            <Skeleton className="mt-1 h-7 w-28" />
                                            <Skeleton className="mt-2 h-6 w-full" />
                                        </>
                                    )}
                                </dd>
                            </Card>
                            <Card tone="soft" className="p-3">
                                <span
                                    aria-hidden
                                    className={`${iconBox} size-9 bg-line text-muted`}
                                >
                                    <CreditCard className="draw size-5" />
                                </span>
                                <dt className={`${small} mt-3 text-muted`}>Total gastado</dt>
                                <dd>
                                    {month ? (
                                        <>
                                            <span className={`block ${amount}`}>
                                                <RollingNumber value={month.spent} format={money} />
                                            </span>
                                            <span
                                                className={`${small} mt-1.5 block py-0.5 leading-snug text-muted`}
                                            >
                                                <RollingNumber
                                                    value={month.tickets}
                                                    suffix={` ${month.tickets === 1 ? 'ticket' : 'tickets'} ${when}`}
                                                />
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <Skeleton className="mt-1 h-7 w-24" />
                                            <Skeleton className="mt-2 h-6 w-full" />
                                        </>
                                    )}
                                </dd>
                            </Card>
                        </dl>
                        {phrase ? (
                            <p className={`${small} mt-2 flex gap-1.5 text-muted`}>
                                <Lightbulb
                                    aria-hidden
                                    className="mt-0.5 size-4 shrink-0 text-amber-500"
                                />
                                {phrase}
                            </p>
                        ) : (
                            <Skeleton className="mt-2 h-6 w-3/4" />
                        )}
                    </div>
                </div>
            )}
            {offerLast && (
                <Button onClick={() => go(latest)} variant="outline" className="mt-2 w-full">
                    Ver {label(latest)}
                </Button>
            )}
            {past && shiftMonth(past, 1) !== current && (
                <Button onClick={() => go(current!)} variant="outline" className="mt-2 w-full">
                    Volver a {label(current!)}
                </Button>
            )}
        </section>
    )
}

const steps = [
    { Icon: Camera, label: 'Toma la foto' },
    { Icon: ListChecks, label: 'Revisa los precios' },
    { Icon: Tag, label: 'Compra más barato' },
]

export function HowItWorks() {
    return (
        <section aria-labelledby="como">
            <h2 id="como" className={heading}>
                Cómo funciona
            </h2>
            <ol className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,5.5rem),1fr))] gap-3">
                {steps.map(({ Icon, label }, i) => (
                    <li key={label} className="flex flex-col items-center gap-2 text-center">
                        <span
                            aria-hidden
                            className={`${iconBox} size-12 bg-primary-soft text-success`}
                        >
                            <Icon className="draw size-6" />
                        </span>
                        <span className={`${small} leading-snug font-medium text-balance`}>
                            {`${i + 1}. ${label}`}
                        </span>
                    </li>
                ))}
            </ol>
        </section>
    )
}

const samples = [
    { Art: MilkArt, label: 'Leche', term: 'leche' },
    { Art: EggArt, label: 'Huevos', term: 'huevo' },
    { Art: BreadArt, label: 'Pan', term: 'pan' },
    { Art: AppleArt, label: 'Manzana', term: 'manzana' },
]

const fourTiles = 'mt-3 grid grid-cols-[repeat(auto-fit,minmax(4rem,1fr))] gap-2'
const productPage = (id: string) => `/productos/${encodeURIComponent(id)}`

const categoryFilters = [
    ['bebidas', 'Bebidas'],
    ['lacteos-huevo', 'Lácteos y huevo'],
    ['frutas-verduras', 'Frutas y verduras'],
    ['despensa', 'Despensa'],
    ['limpieza-hogar', 'Limpieza'],
] as const

type PopularItem = Awaited<ReturnType<typeof getPopular>>[number]

/** Lo que más se escanea entre todos; ocupa el lugar de la invitación al primer ticket. */
export function Popular() {
    const city = useCity()
    const [picked, setPicked] = useState('todo')
    const [moved, setMoved] = useState(false)
    const pills = useRef<HTMLDivElement>(null)
    // Sin ciudad ya no hay filtro de ciudad, y no regresa solo al elegir otra.
    if (picked === 'cerca' && !city) setPicked('todo')
    const filter = picked === 'cerca' && !city ? 'todo' : picked
    const filters = [
        { id: 'todo', label: 'Todo', of: '', icon: <LayoutGrid aria-hidden className="size-5" /> },
        ...(city
            ? [
                  {
                      id: 'cerca',
                      label: `En ${city}`,
                      of: ` en ${city}`,
                      icon: <MapPin aria-hidden className="size-5" />,
                  },
              ]
            : []),
        ...categoryFilters.map(([id, label]) => ({
            id,
            label,
            of: ` de ${label}`,
            icon: <CategoryIcon slug={id} className="size-5" />,
        })),
    ]
    const popular = useQuery({
        // «Todo» es la misma consulta del buscador: no se pide dos veces.
        queryKey: filter === 'todo' ? ['popular', city] : ['popular', city, filter],
        queryFn: ({ signal }) =>
            getPopular(
                city,
                signal,
                filter === 'cerca'
                    ? { near: true }
                    : { category: filter === 'todo' ? undefined : filter },
            ),
    })
    const items = popular.data
    const failed = useFailed(popular, `${city}/${filter}`)
    const chosen = filters.find(({ id }) => id === filter)!
    // Un servidor anterior no filtra: sin categorías no se ofrece lo que no puede cumplir.
    const old = !!items?.some((item) => item.category === undefined)

    function pick(id: string) {
        setMoved(true)
        setPicked(id)
    }

    return (
        <section aria-labelledby="populares">
            <div className="flex flex-wrap items-center gap-3">
                <PopularArt className="size-24 shrink-0" />
                <div className="min-w-0 flex-1 basis-44">
                    <h2
                        id="populares"
                        className="text-2xl leading-tight font-bold tracking-tight text-balance"
                    >
                        Los más escaneados
                    </h2>
                    <p className={`${small} mt-1 leading-snug text-balance text-muted`}>
                        {old
                            ? 'Entre todos los que usan Comprecio'
                            : 'Últimos 60 días · entre todos los que usan Comprecio'}
                    </p>
                </div>
            </div>
            {!old && (
                <div
                    ref={pills}
                    role="group"
                    aria-label="Filtrar los más escaneados"
                    className="-mx-4 mt-2 flex snap-x scroll-px-4 [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-1 motion-safe:scroll-smooth md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
                >
                    {filters.map(({ id, label, icon }) => {
                        const on = id === filter
                        return (
                            <Button
                                key={id}
                                variant={on ? 'default' : 'outline'}
                                aria-pressed={on}
                                className="max-w-[80vw] shrink-0 snap-center rounded-full! before:rounded-full!"
                                onClick={(event) => {
                                    pick(id)
                                    event.currentTarget.scrollIntoView?.({
                                        block: 'nearest',
                                        inline: 'center',
                                    })
                                }}
                            >
                                {on ? <Check aria-hidden className="size-5" /> : icon}
                                {label}
                            </Button>
                        )
                    })}
                </div>
            )}
            <p role="status" className="sr-only">
                {!moved || failed
                    ? ''
                    : items
                      ? `${items.length} ${items.length === 1 ? 'producto' : 'productos'}${chosen.of}`
                      : 'Cargando…'}
            </p>
            {failed ? (
                <Card role="alert" tone="soft" className="mt-2 p-4">
                    <p>No pudimos cargar los productos.</p>
                    <Button
                        data-sound
                        aria-disabled={popular.isFetching}
                        onClick={() => void popular.refetch({ cancelRefetch: false })}
                        variant="outline"
                        className="mt-2 w-full"
                    >
                        {popular.isFetching ? 'Reintentando…' : 'Intentar de nuevo'}
                    </Button>
                </Card>
            ) : (
                <div className="mt-2">
                    {items?.length === 0 ? (
                        <Card tone="soft" className={`${small} p-4 text-muted`}>
                            {filter === 'todo' ? (
                                <p>
                                    Todavía no hay productos. Aparecerán cuando se escaneen más
                                    tickets.
                                </p>
                            ) : (
                                <>
                                    <p>
                                        Nadie ha escaneado{' '}
                                        {filter === 'cerca'
                                            ? `en ${city}`
                                            : `productos de ${chosen.label}`}{' '}
                                        en los últimos 60 días.
                                    </p>
                                    <Button
                                        variant="outline"
                                        className="mt-2 w-full"
                                        onClick={() => {
                                            pick('todo')
                                            pills.current?.querySelector('button')?.focus()
                                        }}
                                    >
                                        Ver todo
                                    </Button>
                                </>
                            )}
                        </Card>
                    ) : (
                        <ol className="stagger grid grid-cols-1 gap-2 md:grid-cols-2">
                            {items
                                ? items.map((item, i) => (
                                      <li key={item.id} className="flex">
                                          <PopularCard item={item} place={i + 1} city={city} />
                                      </li>
                                  ))
                                : [1, 2, 3, 4, 5].map((row) => (
                                      <Card
                                          key={row}
                                          className="flex min-h-38 items-center gap-2 p-3"
                                          render={<li aria-hidden />}
                                      >
                                          <Skeleton className="size-8 shrink-0 rounded-full!" />
                                          <Skeleton className="size-16 shrink-0" />
                                          <span className="min-w-0 flex-1">
                                              <Skeleton className="h-5 w-3/4" />
                                              <Skeleton className="mt-2 h-6 w-1/2" />
                                              <Skeleton className="mt-2 h-4 w-2/3" />
                                          </span>
                                      </Card>
                                  ))}
                        </ol>
                    )}
                </div>
            )}
        </section>
    )
}

const capital = (text: string) => text.charAt(0).toLocaleUpperCase('es-MX') + text.slice(1)

function PopularCard({ item, place, city }: { item: PopularItem; place: number; city: string }) {
    const { best, tickets } = item
    const art = artFor(item.name)
    const seen = [
        tickets !== undefined && `${tickets} ${tickets === 1 ? 'ticket' : 'tickets'}`,
        best && `visto ${daysAgo(best.date)}`,
    ]
        .filter(Boolean)
        .join(' · ')
    const where = best ? whereNote(best, city) : ''
    const line = `${small} block text-balance text-muted`
    return (
        <Card
            press
            className="flex w-full flex-wrap items-center gap-2 p-3 text-left"
            render={<Link href={productPage(item.id)} />}
        >
            <span
                aria-hidden
                className={`flex size-8 shrink-0 items-center justify-center rounded-full text-lg font-bold ${place === 1 ? 'bg-primary text-white' : 'bg-primary-soft text-success'}`}
            >
                {place}
            </span>
            <span
                aria-hidden
                className={`${iconBox} size-16 shrink-0 border border-line ${art ? 'bg-surface' : 'bg-primary-soft text-success'}`}
            >
                {art ? (
                    createElement(art, { className: 'blur-up size-14' })
                ) : (
                    <CategoryIcon slug={item.category} className="size-9" />
                )}
            </span>
            {/* Con letra muy grande el texto baja completo, debajo del dibujo. */}
            <span className="flex min-w-0 flex-1 basis-44 items-center gap-2">
                <span className="min-w-0 flex-1 leading-snug">
                    <span className="line-clamp-3 font-semibold">{shortName(item.name)}</span>{' '}
                    {best ? (
                        <>
                            <span className="flex flex-wrap items-center gap-x-2">
                                <span className="text-lg font-bold text-success">
                                    {money(best.price)}
                                    {item.unit && ' por kilo'}
                                </span>{' '}
                                {best.offer && <Badge>En oferta</Badge>}
                            </span>{' '}
                            <span className={line}>
                                <span className="sr-only">en </span>
                                {best.store}
                            </span>
                        </>
                    ) : (
                        <span className={line}>Sin precio reciente</span>
                    )}{' '}
                    <span className={line}>{capital(seen)}</span>{' '}
                    {where && <span className={line}>{capital(where)}</span>}
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0 text-edge" />
            </span>
        </Card>
    )
}

export function MostBought({
    items,
    onFind,
}: {
    items?: Home['mostBought']
    onFind: (term: string) => void
}) {
    const empty = items?.length === 0
    return (
        <section aria-labelledby="mas-compras">
            <h2 id="mas-compras" className={heading}>
                Lo que más compras
            </h2>
            <p className={`${small} mt-0.5 text-muted`}>
                {empty ? 'Toca uno para ver su precio' : 'Tus productos frecuentes'}
            </p>
            {!items ? (
                <div className={fourTiles}>
                    {samples.map(({ term }) => (
                        <Card key={term} className="p-2">
                            <Skeleton className="mx-auto size-12" />
                            <Skeleton className="mt-2 h-6 w-full" />
                        </Card>
                    ))}
                </div>
            ) : empty ? (
                <>
                    <ul className={fourTiles}>
                        {samples.map(({ Art, label, term }) => (
                            <li key={term} className="flex">
                                <Card
                                    press
                                    className="flex min-h-24 w-full cursor-pointer flex-col items-center justify-end gap-1 pt-5 pb-2"
                                    render={
                                        <button
                                            type="button"
                                            aria-label={`Buscar precio de ${label.toLowerCase()}`}
                                            onClick={() => onFind(term)}
                                        />
                                    }
                                >
                                    <Search
                                        aria-hidden
                                        className="absolute top-2 right-2 size-3.5 text-edge"
                                    />
                                    <Art className="blur-up size-12" />
                                    <span className={`${small} font-semibold`}>{label}</span>
                                </Card>
                            </li>
                        ))}
                    </ul>
                    <Card tone="soft" className="mt-3 flex flex-wrap items-center gap-3 p-4">
                        <div className="min-w-0 flex-1 basis-40">
                            <p className="font-semibold">Aquí verás lo que más compras</p>
                            <p className={`${small} mt-1 leading-snug text-muted`}>
                                Escanea tickets para detectar tus productos habituales y comparar
                                precios.
                            </p>
                        </div>
                        <span
                            aria-hidden
                            className={`${iconBox} h-14 w-20 border-2 border-dashed border-[#cbd5e1] text-[#94a3b8]`}
                        >
                            <ShoppingBasket className="size-6" />
                        </span>
                    </Card>
                </>
            ) : (
                <DepthCarousel
                    items={items.map((item) => {
                        const Art = artFor(item.name)
                        return {
                            id: item.productId,
                            label: shortName(item.name),
                            card: (
                                <Card
                                    press
                                    className="flex w-full min-w-0 overflow-hidden p-3 text-left"
                                    render={<Link href={productPage(item.productId)} />}
                                >
                                    <DepthContent>
                                        {Art ? (
                                            <Art className="blur-up size-10" />
                                        ) : (
                                            <span
                                                aria-hidden
                                                className={`${iconBox} size-10 bg-primary-soft text-success`}
                                            >
                                                <ShoppingBasket className="size-5" />
                                            </span>
                                        )}
                                        <span className="mt-1 line-clamp-4 leading-snug font-semibold">
                                            {shortName(item.name)}
                                        </span>
                                        <span className="text-xl font-bold tabular-nums">
                                            {money(item.price)}
                                        </span>
                                        <span className={`${small} leading-snug text-muted`}>
                                            {item.store && (
                                                <span className="block">en {item.store} </span>
                                            )}
                                            {daysAgo(item.date)}
                                        </span>
                                        {item.change && <Change {...item.change} />}
                                    </DepthContent>
                                </Card>
                            ),
                        }
                    })}
                />
            )}
        </section>
    )
}

/** Discreto, y con palabra y flecha además del color. */
function Change({ direction, amount }: { direction: 'up' | 'down'; amount: number }) {
    const up = direction === 'up'
    const Arrow = up ? ArrowUp : ArrowDown
    return (
        <span
            className={`${small} flex items-center gap-1 tabular-nums ${up ? 'text-muted' : 'text-success'}`}
        >
            <Arrow aria-hidden className="size-4" />
            {`${up ? 'Subió' : 'Bajó'} ${money(amount)}`}
        </span>
    )
}

export function CheapestIn({ items }: { items?: Home['cheapestIn'] }) {
    return (
        <section aria-labelledby="mas-barato">
            <h2 id="mas-barato" className={heading}>
                Más barato en…
            </h2>
            {!items ? (
                <Card className="mt-3 p-4">
                    <Skeleton className="h-6 w-1/2" />
                    <Skeleton className="mt-2 h-7 w-11/12" />
                    <Skeleton className="mt-2 h-6 w-2/3" />
                </Card>
            ) : !items.length ? (
                <Card tone="soft" className="mt-3 flex items-center gap-3 p-4">
                    <p className={`${small} min-w-0 flex-1 leading-snug text-muted`}>
                        Cuando un producto tuyo tenga precio en dos tiendas, aquí te diremos en cuál
                        cuesta menos.
                    </p>
                    <Store aria-hidden className="size-8 shrink-0 text-[#94a3b8]" />
                </Card>
            ) : (
                <ul className="mt-3 grid gap-3 md:grid-cols-2">
                    {items.map((item) => (
                        <li key={item.productId} className="flex">
                            <Card
                                press
                                className="block w-full p-4 tabular-nums"
                                render={<Link href={productPage(item.productId)} />}
                            >
                                <span className="line-clamp-3 font-semibold">
                                    {shortName(item.name)}
                                </span>
                                <span className="flex flex-wrap items-baseline justify-between gap-x-4 text-xl font-bold">
                                    <span className="min-w-0 text-success">{item.store}</span>
                                    <span>{money(item.price)}</span>
                                </span>
                                <span className={`${small} block`}>
                                    {`${item.city ? `En ${item.city}. ` : ''}En ${item.next.store} cuesta ${money(item.next.price)}. Ahorras ${money(item.difference)}.`}
                                </span>
                                <span className={`${small} block text-muted`}>
                                    {`Precio del ${longDate(item.date)}`}
                                </span>
                            </Card>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}
