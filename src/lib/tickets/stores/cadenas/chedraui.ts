import type { StoreProfile } from '../profile'

/** Sin verificar: falta un ticket real. Se reconoce por su nombre y se lee con el genérico. */
export default {
    name: 'Chedraui',
    brand: /\bCHEDRAUI\b/,
    company: { rfc: 'TCH850701RM1' },
    verified: 0,
} satisfies StoreProfile
