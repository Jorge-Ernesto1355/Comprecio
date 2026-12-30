import type { NextConfig } from 'next'

// Con la página aislada, el lector puede usar varios hilos.
const headers = [
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
]

/**
 * Páginas públicas que se rehacen cada minuto. Next les pone un año de «stale-while-revalidate» y
 * Chrome lo obedece: después de publicar podría abrir una página vieja. Así siempre pregunta antes.
 */
const fresh = [{ key: 'Cache-Control', value: 'public, max-age=0, s-maxage=60, must-revalidate' }]

const config: NextConfig = {
    // El botón «N» de Next tapaba «Inicio» en la barra de abajo.
    devIndicators: false,
    async headers() {
        return [
            ...['/', '/canasta', '/categorias'].map((source) => ({ source, headers: fresh })),
            { source: '/tickets/escanear', headers },
            // El script del worker también debe declararlo o el navegador lo bloquea.
            { source: '/_next/static/:path*', headers },
        ]
    },
}

export default config
