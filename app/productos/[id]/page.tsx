import type { Metadata } from 'next'
import { chosenCity, earlyCities, earlyPrices } from '@/src/lib/early'
import { InCity } from '../../_home/in-city'
import { ProductScreen } from './product'

// El nombre lo pone la pantalla cuando llega.
export const metadata: Metadata = { title: 'Producto · Comprecio' }

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    const [city, cities, early] = await Promise.all([chosenCity(), earlyCities(), earlyPrices(id)])
    return (
        <InCity city={city} cities={cities}>
            <ProductScreen key={id} id={id} early={early} />
        </InCity>
    )
}
