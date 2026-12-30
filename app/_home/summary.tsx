import {
    ArrowDown,
    ArrowUp,
    Camera,
    ChevronLeft,
    ChevronRight,
    CreditCard,
    Lightbulb,
    ListChecks,
    PiggyBank,
    Search,
    ShoppingBasket,
    Store,
    Tag,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useState } from 'react'
import { getMonth, getPopular, type Home } from '@/src/lib/api'
import { useCity } from '@/src/lib/city'
import { RollingNumber } from '../_fx/rolling-number'
import { AppleArt, artFor, BreadArt, EggArt, MilkArt } from './art'
import {
    bestPrice,
    daysAgo,
    longDate,
    money,
    monthLabel,
    monthName,
    monthTitle,
    shiftMonth,
    shortName,
} from './format'
import { Bar, card, heading, outline, softCard, useFailed } from './ui'

const small = 'text-[0.9375rem]'
const iconBox = 'flex items-center justify-center rounded-lg'

const arrow = `${card} press flex size-[48px] shrink-0 items-center justify-center rounded-full text-primary-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary aria-disabled:cursor-default aria-disabled:text-muted aria-disabled:opacity-40`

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
                            <button
                                key={by}
                                type="button"
                                aria-label={`Ver ${label(target)}`}
                                aria-disabled={off}
                                className={`${arrow} ${by < 0 ? 'order-first' : 'order-last'}`}
                                onClick={() => !off && go(target)}
                            >
                                <Chevron aria-hidden className="size-[24px]" />
                            </button>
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
                <div role="alert" className={`${softCard} mt-3 p-4`}>
                    <p>No pudimos cargar {name}.</p>
                    <button
                        type="button"
                        data-sound
                        aria-disabled={query.isFetching}
                        className={`${outline} mt-2 w-full`}
                        onClick={() => void query.refetch({ cancelRefetch: false })}
                    >
                        {query.isFetching ? 'Reintentando…' : 'Intentar de nuevo'}
                    </button>
                </div>
            ) : (
                <div aria-busy={stale} className={stale ? 'opacity-50' : ''}>
                    <div aria-hidden={stale || undefined}>
                        {/* Lado a lado; solo se apilan con letra muy grande. */}
                        <dl className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-3">
                            <div className="rounded-2xl border border-[#a7e3c8] bg-primary-soft p-3 shadow-soft">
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
                                            <span
                                                className={`${small} mt-1.5 inline-block rounded-xl bg-[#d1f6e5] px-2 py-0.5 leading-snug font-medium text-success`}
                                            >
                                                {note}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <Bar className="mt-1 h-7 w-28" />
                                            <Bar className="mt-2 h-6 w-full" />
                                        </>
                                    )}
                                </dd>
                            </div>
                            <div className={`${softCard} p-3`}>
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
                                            <Bar className="mt-1 h-7 w-24" />
                                            <Bar className="mt-2 h-6 w-full" />
                                        </>
                                    )}
                                </dd>
                            </div>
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
                            <Bar className="mt-2 h-6 w-3/4" />
                        )}
                    </div>
                </div>
            )}
            {offerLast && (
                <button
                    type="button"
                    className={`${outline} mt-2 w-full`}
                    onClick={() => go(latest)}
                >
                    Ver {label(latest)}
                </button>
            )}
            {past && shiftMonth(past, 1) !== current && (
                <button
                    type="button"
                    className={`${outline} mt-2 w-full`}
                    onClick={() => go(current!)}
                >
                    Volver a {label(current!)}
                </button>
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

const tile = `${card} lift hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`
const fourTiles = 'mt-3 grid grid-cols-[repeat(auto-fit,minmax(4rem,1fr))] gap-2'
const productPage = (id: string) => `/productos/${encodeURIComponent(id)}`

/** Lo que más se escanea entre todos; ocupa el lugar de la invitación al primer ticket. */
export function Popular() {
    // La misma consulta del buscador: no se pide dos veces.
    const city = useCity()
    const popular = useQuery({
        queryKey: ['popular', city],
        queryFn: ({ signal }) => getPopular(city, signal),
    })
    const items = popular.data
    const failed = useFailed(popular)
    return (
        <section aria-labelledby="populares">
            <h2 id="populares" className={heading}>
                Lo que más se está escaneando
            </h2>
            <p className={`${small} mt-0.5 text-muted`}>Entre todos los que usan Comprecio</p>
            {failed ? (
                <div role="alert" className={`${softCard} mt-3 p-4`}>
                    <p>No pudimos cargar los productos.</p>
                    <button
                        type="button"
                        data-sound
                        aria-disabled={popular.isFetching}
                        className={`${outline} mt-2 w-full`}
                        onClick={() => void popular.refetch({ cancelRefetch: false })}
                    >
                        {popular.isFetching ? 'Reintentando…' : 'Intentar de nuevo'}
                    </button>
                </div>
            ) : items?.length === 0 ? (
                <p className={`${softCard} ${small} mt-3 p-4 text-muted`}>
                    Todavía no hay productos. Aparecerán cuando se escaneen más tickets.
                </p>
            ) : (
                <ol className="stagger mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
                    {items
                        ? items.map((item, i) => (
                              <li key={item.id}>
                                  <Link
                                      href={productPage(item.id)}
                                      className={`${tile} flex min-h-16 w-full items-center gap-3 p-3 text-left`}
                                  >
                                      <span
                                          aria-hidden
                                          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-bold text-success"
                                      >
                                          {i + 1}
                                      </span>
                                      <span className="min-w-0 flex-1 leading-snug">
                                          <span className="line-clamp-3 font-semibold">
                                              {shortName(item.name)}
                                          </span>{' '}
                                          <span className={`${small} block text-muted`}>
                                              {bestPrice(item, city) ?? 'Sin precio reciente'}
                                          </span>
                                      </span>
                                      <ChevronRight
                                          aria-hidden
                                          className="size-5 shrink-0 text-edge"
                                      />
                                  </Link>
                              </li>
                          ))
                        : [0, 1, 2, 3, 4].map((row) => (
                              <li key={row} aria-hidden className={`${card} min-h-16 p-3`}>
                                  <Bar className="h-5 w-1/2" />
                                  <Bar className="mt-2 h-4 w-3/4" />
                              </li>
                          ))}
                </ol>
            )}
        </section>
    )
}

const ownTiles =
    'mt-3 grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.5rem),1fr))] gap-2 md:grid-cols-4'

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
                        <div key={term} className={`${card} p-2`}>
                            <Bar className="mx-auto size-12" />
                            <Bar className="mt-2 h-6 w-full" />
                        </div>
                    ))}
                </div>
            ) : empty ? (
                <>
                    <ul className={fourTiles}>
                        {samples.map(({ Art, label, term }) => (
                            <li key={term} className="flex">
                                <button
                                    type="button"
                                    aria-label={`Buscar precio de ${label.toLowerCase()}`}
                                    className={`${tile} relative flex min-h-24 w-full flex-col items-center justify-end gap-1 pt-5 pb-2`}
                                    onClick={() => onFind(term)}
                                >
                                    <Search
                                        aria-hidden
                                        className="absolute top-2 right-2 size-3.5 text-edge"
                                    />
                                    <Art className="blur-up size-12" />
                                    <span className={`${small} font-semibold`}>{label}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    <div className={`${softCard} mt-3 flex flex-wrap items-center gap-3 p-4`}>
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
                    </div>
                </>
            ) : (
                <ul className={ownTiles}>
                    {items.slice(0, 4).map((item) => {
                        const Art = artFor(item.name)
                        return (
                            <li key={item.productId} className="flex min-w-0">
                                <Link
                                    href={productPage(item.productId)}
                                    className={`${tile} flex w-full min-w-0 flex-col items-start gap-0.5 p-3 text-left`}
                                >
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
                                </Link>
                            </li>
                        )
                    })}
                </ul>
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
                <div className={`${card} mt-3 p-4`}>
                    <Bar className="h-6 w-1/2" />
                    <Bar className="mt-2 h-7 w-11/12" />
                    <Bar className="mt-2 h-6 w-2/3" />
                </div>
            ) : !items.length ? (
                <div className={`${softCard} mt-3 flex items-center gap-3 p-4`}>
                    <p className={`${small} min-w-0 flex-1 leading-snug text-muted`}>
                        Cuando un producto tuyo tenga precio en dos tiendas, aquí te diremos en cuál
                        cuesta menos.
                    </p>
                    <Store aria-hidden className="size-8 shrink-0 text-[#94a3b8]" />
                </div>
            ) : (
                <ul className="mt-3 grid gap-3 md:grid-cols-2">
                    {items.map((item) => (
                        <li key={item.productId} className="flex">
                            <Link
                                href={productPage(item.productId)}
                                className={`${tile} block w-full p-4 tabular-nums`}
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
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}
