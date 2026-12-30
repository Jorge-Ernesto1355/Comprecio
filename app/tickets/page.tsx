import type { Metadata } from 'next'
import { TicketsScreen } from './tickets'

export const metadata: Metadata = { title: 'Mis tickets · Comprecio' }

export default function TicketsPage() {
    return <TicketsScreen />
}
