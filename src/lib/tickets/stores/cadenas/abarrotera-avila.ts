import type { StoreProfile } from '../profile'

/**
 * Visto en 3 tickets (Mochicahui, 2024 y 2026). El nombre va en un renglón y abajo
 * «código cantidad precio importe»; el margen izquierdo suele salir cortado.
 */
export default {
    name: 'Abarrotera Avila',
    brand: /\bSUPER ?AVILA\b|(ABA)?R?ROTERA AVILA\b/,
    company: { rfc: 'AAV020404B61', single: true },
    verified: 3,
    layout: {
        header: /DIGO CANTIDAD PRECIO IMPORTE/,
        end: /^\W*T[O0]TA[L1I]\b/,
        nameAbove: true,
        quantity: 'beforePrice',
    },
} satisfies StoreProfile
