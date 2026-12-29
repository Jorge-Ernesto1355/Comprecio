import type { Metadata } from 'next'
import Link from 'next/link'
import { Scanner } from './scanner'

export const metadata: Metadata = { title: 'Escanear ticket · Comprecio' }

export default function ScanPage() {
    return (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-5 py-3">
            {/* Un solo renglón: en el teléfono el primer problema tiene que verse sin bajar. */}
            <div className="flex flex-row-reverse items-center justify-between gap-3">
                <Link
                    href="/"
                    className="flex min-h-11 items-center text-sm font-semibold text-primary-deep underline focus-visible:outline-2 focus-visible:outline-primary"
                >
                    Volver al inicio
                </Link>
                <h1 className="font-display text-xl font-semibold tracking-tight">
                    Escanear ticket
                </h1>
            </div>
            <Scanner />
        </main>
    )
}
