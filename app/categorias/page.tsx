import type { Metadata } from 'next'
import { earlyCategories } from '@/src/lib/early'
import { CategoriesScreen } from './categories'

export const metadata: Metadata = { title: 'Categorías · Comprecio' }

export default async function CategoriesPage() {
    return <CategoriesScreen early={await earlyCategories()} />
}
