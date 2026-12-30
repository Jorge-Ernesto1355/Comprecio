'use client'

import ErrorScreen from './error'
import { inter } from './font'
import './globals.css'

/** Reemplaza al layout cuando este falla: trae su propio documento, estilos y letra. */
export default function GlobalError({ retry }: { retry: () => void }) {
    return (
        <html lang="es" className={`${inter.variable} h-full antialiased`}>
            <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
                <title>Comprecio</title>
                <ErrorScreen retry={retry} />
            </body>
        </html>
    )
}
