import type { StoreProfile } from '../profile'

/** Sin verificar: falta un ticket real. Se reconoce por su nombre y se lee con el genérico. */
export default {
    name: 'Smart & Final',
    brand: /\bSMART ?& ?FINAL\b|SMART AND FINAL/,
    verified: 0,
} satisfies StoreProfile
