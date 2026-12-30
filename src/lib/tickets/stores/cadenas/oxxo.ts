import type { StoreProfile } from '../profile'

/** Sin verificar: falta un ticket real. Se reconoce por su nombre y se lee con el genérico. */
export default {
    name: 'Oxxo',
    brand: /\bOXXO\b/,
    company: { rfc: 'CCO8605231N4' },
    verified: 0,
} satisfies StoreProfile
