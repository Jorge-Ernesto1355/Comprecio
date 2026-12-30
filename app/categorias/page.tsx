import type { Metadata } from 'next'
import { CategoriesScreen } from './categories'

export const metadata: Metadata = { title: 'Categorías · Comprecio' }

export default function CategoriesPage() {
    return <CategoriesScreen />
}
