import type { StoreProfile } from '../profile'

/** Sin verificar: falta un ticket real. Se reconoce por su nombre y se lee con el genérico. */
export default {
    name: 'Extra',
    brand: /\b(TIENDAS?|SUPER) EXTRA\b/,
    verified: 0,
} satisfies StoreProfile
