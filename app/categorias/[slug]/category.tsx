'use client'

import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useEffect } from 'react'
import { ApiError, getCategory } from '@/src/lib/api'
import { useCity } from '@/src/lib/city'
import { bestPrice, shortName } from '../../_home/format'
import { CityPicker } from '../../_home/city'
import { Screen, Waiting } from '../../_home/screen'
import { card, heading, main, outline } from '../../_home/ui'

export function CategoryScreen({ slug }: { slug: string }) {
    const city = useCity()
    const query = useQuery({
        queryKey: ['category', slug, city],
        queryFn: ({ signal }) => getCategory(slug, city, signal),
    })
    const { data, error } = query
    const label = data?.label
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
                        {data.products.map((product) => (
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
                    <Link href="/categorias" className={outline}>
                        Ver todas las categorías
                    </Link>
                </>
            )}
        </Screen>
    )
}
