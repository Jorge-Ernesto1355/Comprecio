'use client'

import { useInfiniteQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useContext, useEffect } from 'react'
import { ApiError, getCategory, type CategoryPage } from '@/src/lib/api'
import { ServedCity, useCity } from '@/src/lib/city'
import { bestPrice, shortName } from '../../_home/format'
import { CityPicker } from '../../_home/city'
import { Screen, Waiting } from '../../_home/screen'
import { card, heading, main, outline } from '../../_home/ui'

/** `early`: la primera página, que el servidor ya puso; se confirma al abrir. */
export function CategoryScreen({ slug, early }: { slug: string; early?: CategoryPage }) {
    const served = useContext(ServedCity)
    const city = useCity()
    const query = useInfiniteQuery({
        queryKey: ['category', slug, city],
        queryFn: ({ pageParam, signal }) => getCategory(slug, city, pageParam, signal),
        initialPageParam: '',
        getNextPageParam: (last) => last.next,
        initialData: early && city === served ? { pages: [early], pageParams: [''] } : undefined,
        initialDataUpdatedAt: 0,
    })
    const { data, error } = query
    const label = data?.pages[0].label
    // Si uno cambió de lugar entre una página y otra, sale una sola vez.
    const products = [
        ...new Map(
            data?.pages.flatMap((page) => page.products).map((one) => [one.id, one]),
        ).values(),
    ]
    useEffect(() => {
        if (label) document.title = `${label} · Comprecio`
    }, [label])

    if (error instanceof ApiError && error.status === 404)
        return (
            <Screen title="Categoría">
                <div role="alert" className={`${card} p-5 text-center`}>
                    <h2 className={heading}>No encontramos esta categoría.</h2>
                    <Link href="/categorias" className={`${main} mt-4`}>
                        Ver todas
                    </Link>
                </div>
            </Screen>
        )
    return (
        <Screen title="Categoría">
            {!data ? (
                <Waiting query={query} />
            ) : (
                <>
                    <h2 className={heading}>{label}</h2>
                    <CityPicker />
                    <ul className="stagger flex flex-col gap-2">
                        {products.map((product) => (
                            <li key={product.id}>
                                <Link
                                    href={`/productos/${encodeURIComponent(product.id)}`}
                                    className={`${card} press lift flex min-h-16 items-center gap-3 p-4`}
                                >
                                    <span className="min-w-0 flex-1 leading-snug">
                                        <span className="line-clamp-3 font-semibold">
                                            {shortName(product.name)}
                                        </span>{' '}
                                        <span className="block text-[0.9375rem] text-muted">
                                            {bestPrice(product, city) ?? 'Sin precio reciente'}
                                        </span>
                                    </span>
                                    <ChevronRight
                                        aria-hidden
                                        className="size-5 shrink-0 text-edge"
                                    />
                                </Link>
                            </li>
                        ))}
                    </ul>
                    {query.hasNextPage && (
                        <button
                            type="button"
                            aria-disabled={query.isFetchingNextPage}
                            className={outline}
                            onClick={() => void query.fetchNextPage({ cancelRefetch: false })}
                        >
                            {query.isFetchingNextPage ? 'Cargando…' : 'Ver más productos'}
                        </button>
                    )}
                    {query.isFetchNextPageError && (
                        <p role="alert" className="text-center font-medium text-danger">
                            No pudimos cargar más. Revisa tu conexión.
                        </p>
                    )}
                    <Link href="/categorias" className={outline}>
                        Ver todas las categorías
                    </Link>
                </>
            )}
        </Screen>
    )
}
