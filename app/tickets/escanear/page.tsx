import type { Metadata } from 'next'
import Link from 'next/link'
import { Scanner } from './scanner'

export const metadata: Metadata = { title: 'Escanear ticket · Comprecio' }

export default function ScanPage() {
    return (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 py-6">
            <Link
                href="/"
                className="flex min-h-11 items-center self-start font-semibold text-primary-deep underline focus-visible:outline-2 focus-visible:outline-primary"
            >
                Volver al inicio
            </Link>
            <h1 className="font-display text-2xl font-semibold tracking-tight">Escanear ticket</h1>
            <Scanner />
        </main>
    )
}
