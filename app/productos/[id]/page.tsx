import type { Metadata } from 'next'
import { chosenCity, earlyPrices } from '@/src/lib/early'
import { InCity } from '../../_home/in-city'
import { ProductScreen } from './product'

// El nombre lo pone la pantalla cuando llega.
export const metadata: Metadata = { title: 'Producto · Comprecio' }

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const [city, early] = await Promise.all([chosenCity(), earlyPrices(id)])
    return (
        <InCity city={city}>
            <ProductScreen key={id} id={id} early={early} />
        </InCity>
    )
}
