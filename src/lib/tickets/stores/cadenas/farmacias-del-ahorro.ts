import type { StoreProfile } from '../profile'

/** Sin verificar: falta un ticket real. Se reconoce por su nombre y se lee con el genérico. */
export default {
    name: 'Farmacias del Ahorro',
    brand: /\bFARMACIAS? DEL AHORRO\b/,
    verified: 0,
} satisfies StoreProfile
