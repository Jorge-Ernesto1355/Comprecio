import type { StoreProfile } from '../profile'

/** Sin verificar: falta un ticket real. Se reconoce por su nombre y se lee con el genérico. */
export default {
    name: '7-Eleven',
    brand: /\b7 ?- ?ELEVEN\b/,
    verified: 0,
} satisfies StoreProfile
