import type { Metadata, Viewport } from 'next'
import QueryProvider from '@/src/providers/QueryProvider'
import { Effects } from './_fx/effects'
import { BottomNav } from './_home/chrome'
import { inter } from './font'
import './globals.css'

export const metadata: Metadata = {
    title: 'Comprecio',
    description: 'Compara cuánto cuestan los productos en las tiendas cerca de ti.',
    // Sin ícono propio todavía: así el navegador no pide /favicon.ico (404).
    icons: { icon: 'data:,' },
}

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    // Usa toda la pantalla; globals.css aparta la muesca y la barra de gestos.
    viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="es" className={`${inter.variable} h-full antialiased`}>
            <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
                <QueryProvider>
                    {children}
                    <BottomNav />
                </QueryProvider>
                <Effects />
            </body>
        </html>
    )
}
