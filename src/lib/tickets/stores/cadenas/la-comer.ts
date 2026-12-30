import type { StoreProfile } from '../profile'

/** Sin verificar: falta un ticket real. Se reconoce por su nombre y se lee con el genérico. */
export default {
    name: 'La Comer',
    brand: /\bLA COMER\b|\bCITY MARKET\b|\bFRESKO\b/,
    verified: 0,
} satisfies StoreProfile
