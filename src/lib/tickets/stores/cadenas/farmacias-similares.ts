import type { StoreProfile } from '../profile'

/** Sin verificar: falta un ticket real. Se reconoce por su nombre y se lee con el genérico. */
export default {
    name: 'Farmacias Similares',
    brand: /\bFARMACIAS? (DE )?SIMILARES\b/,
    verified: 0,
} satisfies StoreProfile
