'use client'

import { useInfiniteQuery } from '@tanstack/react-query'
import { ChevronRight, SearchX } from 'lucide-react'
import Link from 'next/link'
import { useContext, useEffect } from 'react'
import { ApiError, getCategory, type CategoryPage } from '@/src/lib/api'
import { ServedCity, useCity } from '@/src/lib/city'
import { bestPrice, shortName } from '../../_home/format'
import { CityPicker } from '../../_home/city'
import { Screen, Waiting } from '../../_home/screen'
import { heading } from '../../_home/ui'
import { Button } from '../../_ui/button'
import { Alert } from '../../_ui/alert'
import { Card } from '../../_ui/card'
import { Empty } from '../../_ui/empty'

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
                <Empty
                    role="alert"
                    icon={<SearchX />}
                    title={<h2 className={heading}>No encontramos esta categoría.</h2>}
                >
                    <Button className="w-full" render={<Link href="/categorias" />}>
                        Ver todas
                    </Button>
                </Empty>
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
                                <Card
                                    press
                                    className="flex min-h-16 items-center gap-3 p-4"
                                    render={
                                        <Link
                                            href={`/productos/${encodeURIComponent(product.id)}`}
                                        />
                                    }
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
                                </Card>
                            </li>
                        ))}
                    </ul>
                    {query.hasNextPage && (
                        <Button
                            aria-disabled={query.isFetchingNextPage}
                            onClick={() => void query.fetchNextPage({ cancelRefetch: false })}
                            variant="outline"
                        >
                            {query.isFetchingNextPage ? 'Cargando…' : 'Ver más productos'}
                        </Button>
                    )}
                    {query.isFetchNextPageError && (
                        <Alert variant="error">No pudimos cargar más. Revisa tu conexión.</Alert>
                    )}
                    <Button variant="outline" render={<Link href="/categorias" />}>
                        Ver todas las categorías
                    </Button>
                </>
            )}
        </Screen>
    )
}
