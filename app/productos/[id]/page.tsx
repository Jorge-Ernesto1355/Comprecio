import type { Metadata } from 'next'
import { ProductScreen } from './product'

// El nombre lo pone la pantalla cuando llega.
export const metadata: Metadata = { title: 'Producto · Comprecio' }

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    return <ProductScreen key={id} id={id} />
}
