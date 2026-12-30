import type { Metadata } from 'next'
import { chosenCity, earlyCategory, earlyCities } from '@/src/lib/early'
import { InCity } from '../../_home/in-city'
import { CategoryScreen } from './category'

// El nombre lo pone la pantalla cuando llega.
export const metadata: Metadata = { title: 'Categoría · Comprecio' }

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params
    const city = await chosenCity()
    const [early, cities] = await Promise.all([earlyCategory(slug, city), earlyCities()])
    return (
        <InCity city={city} cities={cities}>
            <CategoryScreen key={slug} slug={slug} early={early} />
        </InCity>
    )
}
