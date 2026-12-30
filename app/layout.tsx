import type { Metadata, Viewport } from 'next'
import { Toaster } from 'sileo'
import QueryProvider from '@/src/providers/QueryProvider'
import { Effects } from './_fx/effects'
import { inter } from './font'
import './globals.css'

export const metadata: Metadata = {
    title: 'Comprecio',
    description: 'Compara cuánto cuestan los productos en las tiendas cerca de ti.',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="es" className={`${inter.variable} h-full antialiased`}>
            <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
                <Toaster position="top-right" theme="light" />
                <QueryProvider>{children}</QueryProvider>
                <Effects />
            </body>
        </html>
    )
}
