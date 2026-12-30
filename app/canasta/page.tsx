import type { Metadata } from 'next'
import { BasketScreen } from './basket'

export const metadata: Metadata = { title: 'Mi lista · Comprecio' }

export default function BasketPage() {
    return <BasketScreen />
}
