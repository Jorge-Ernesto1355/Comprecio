import type { StoreProfile } from '../profile'

/** Sin verificar: falta un ticket real. Se reconoce por su nombre y se lee con el genérico. */
export default {
    name: 'Calimax',
    brand: /\bCALIMAX\b/,
    verified: 0,
} satisfies StoreProfile
