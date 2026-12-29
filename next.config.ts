import type { NextConfig } from 'next'

// Con la página aislada, el lector puede usar varios hilos.
const headers = [
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
]

const config: NextConfig = {
    async headers() {
        return [
            { source: '/tickets/escanear', headers },
            // El script del worker también debe declararlo o el navegador lo bloquea.
            { source: '/_next/static/:path*', headers },
        ]
    },
}

export default config
