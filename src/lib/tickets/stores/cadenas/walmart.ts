import type { StoreProfile } from '../profile'

/** Sin verificar: falta un ticket real. Se reconoce por su nombre y se lee con el genérico. */
export default {
    name: 'Walmart',
    brand: /(?<!NUEVA )WAL ?-? ?MART(?! DE MEX)/,
    // La misma empresa opera Walmart, Bodega Aurrera y Sam's: sola no dice cuál es.
    company: { name: /NUEVA WAL ?-? ?MART/, rfc: 'NWM9709244W4' },
    verified: 0,
} satisfies StoreProfile
