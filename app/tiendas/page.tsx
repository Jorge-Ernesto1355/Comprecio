import type { Metadata } from 'next'
import { StoresScreen } from './stores'

export const metadata: Metadata = { title: 'Tiendas cerca · Comprecio' }

export default function StoresPage() {
    return <StoresScreen />
}
