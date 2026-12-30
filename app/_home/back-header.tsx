import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

/** Encabezado de las pantallas interiores: cómo volver al inicio y su título. */
export function BackHeader({ children }: { children: React.ReactNode }) {
    return (
        // Bajo: en el teléfono el primer problema tiene que verse sin bajar.
        <header className="border-b border-line">
            <div className="mx-auto flex min-h-14 w-full max-w-md flex-wrap items-center justify-between gap-x-3 px-5">
                <Link
                    href="/"
                    className="-ml-1 flex min-h-12 items-center gap-1.5 font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary"
                >
                    <ArrowLeft aria-hidden className="size-6 shrink-0" />
                    <span className="underline underline-offset-4">
                        Volver
                        {/* En los teléfonos más angostos no cabe junto al título. */}
                        <span className="max-[359px]:sr-only"> al inicio</span>
                    </span>
                </Link>
                {children}
            </div>
        </header>
    )
}

export const headerTitle = 'font-display text-lg font-semibold tracking-tight'
