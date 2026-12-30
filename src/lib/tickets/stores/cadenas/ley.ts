import type { StoreProfile } from '../profile'

/**
 * Casa Ley, Súper Ley y Ley Express. Visto en 2 tickets de Ley Express (Mochicahui, 2026):
 * razón social y domicilio fiscal en Culiacán; la sucursal va después de «SUC.».
 * «CANT. DESCRIPCION P. UNIT PROM. OFERTA TOTAL»; el peso va en la cantidad (0.455).
 */
export default {
    name: 'Ley',
    brand: /\b(CASA|SUPER) ?LEY\b|\bLEY ?EXPRESS\b/,
    company: { rfc: 'CLE810525EA1', single: true },
    verified: 2,
    layout: {
        header: /CANT\.? ?DESCRIPC/,
        end: /^\W*T[O0]TA[L1I]\b/,
        quantity: 'first',
        offerColumns: true,
        abbreviations: 'NESCA CANELIT ST',
    },
} satisfies StoreProfile
