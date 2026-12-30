import type { StoreProfile } from '../profile'

/** Sin verificar: falta un ticket real. Se reconoce por su nombre y se lee con el genérico. */
export default {
    name: 'Soriana',
    brand: /\bSORIANA\b/,
    company: { rfc: 'TSO991022PB6' },
    verified: 0,
} satisfies StoreProfile
