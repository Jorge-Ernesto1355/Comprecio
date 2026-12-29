import type { Metadata, Viewport } from 'next'
import { Inter_Tight, Sora } from 'next/font/google'
import { Toaster } from 'sileo'
import './globals.css'

const interTight = Inter_Tight({
    variable: '--font-inter-tight',
    subsets: ['latin'],
    weight: ['400', '500', '600', '700'],
    display: 'swap',
})

const sora = Sora({
    variable: '--font-sora',
    subsets: ['latin'],
    weight: ['600', '700'],
    display: 'swap',
})

export const metadata: Metadata = {
    title: 'Comprecio',
    description: 'Compara cuánto cuestan los productos en las tiendas cerca de ti.',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="es" className={`${interTight.variable} ${sora.variable} h-full antialiased`}>
            <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
                <Toaster position="top-right" theme="light" />
                {children}
            </body>
        </html>
    )
}
