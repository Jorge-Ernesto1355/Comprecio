'use client'

import { useQuery } from '@tanstack/react-query'
import { ChevronRight, LayoutGrid } from 'lucide-react'
import Link from 'next/link'
import { getCategories, type CategoryList } from '@/src/lib/api'
import { CategoryIcon } from '../_home/category-icon'
import { Screen, Waiting } from '../_home/screen'
import { Card } from '../_ui/card'
import { Empty } from '../_ui/empty'

/** `early`: lo que el servidor ya puso en la página; se confirma al abrir. */
export function CategoriesScreen({ early }: { early?: CategoryList }) {
    const query = useQuery({
        queryKey: ['categories'],
        queryFn: ({ signal }) => getCategories(signal),
        initialData: early,
        initialDataUpdatedAt: 0,
    })
    return (
        <Screen title="Categorías">
            {!query.data ? (
                <Waiting query={query} />
            ) : !query.data.length ? (
                <Empty icon={<LayoutGrid />}>
                    <p className="text-muted">
                        Todavía no hay productos. Aparecerán cuando se escaneen tickets.
                    </p>
                </Empty>
            ) : (
                <ul className="stagger flex flex-col gap-2">
                    {query.data.map(({ slug, label, products }) => (
                        <li key={slug}>
                            <Card
                                press
                                className="flex min-h-16 items-center gap-3 p-3"
                                render={<Link href={`/categorias/${slug}`} />}
                            >
                                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-success">
                                    <CategoryIcon slug={slug} className="size-6" />
                                </span>
                                <span className="min-w-0 flex-1 leading-snug">
                                    <span className="block font-semibold">{label}</span>{' '}
                                    <span className="block text-[0.9375rem] text-muted">
                                        {products} {products === 1 ? 'producto' : 'productos'}
                                    </span>
                                </span>
                                <ChevronRight aria-hidden className="size-5 shrink-0 text-edge" />
                            </Card>
                        </li>
                    ))}
                </ul>
            )}
        </Screen>
    )
}
