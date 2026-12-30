/** La condición de una oferta. Las claves son las mismas que acepta el servidor. */
export const PROMOS = {
    '2x1': '2x1',
    '3x2': '3x2',
    '4x3': '4x3',
    segundo: 'segundo a menor precio',
    socio: 'precio de socio',
    mayoreo: 'precio de mayoreo',
    combo: 'en combo',
} as const

export type Promo = keyof typeof PROMOS

export const isPromo = (text: string): text is Promo => Object.hasOwn(PROMOS, text)

const WRITTEN: [RegExp, Promo][] = [
    [/\b2 ?X ?1\b/, '2x1'],
    [/\b3 ?X ?2\b/, '3x2'],
    [/\b4 ?X ?3\b/, '4x3'],
    [/\b(2DO|2O|SEGUNDO|SEGUNDA|2DA)\b/, 'segundo'],
    [/\b(SOCIO|MEMBRESIA|CLUB)\b/, 'socio'],
    [/\bMAYOREO\b/, 'mayoreo'],
    [/\bCOMBO\b/, 'combo'],
]

/** La condición impresa junto al descuento, en mayúsculas y sin acentos. */
export const promoIn = (text: string) => WRITTEN.find(([pattern]) => pattern.test(text))?.[1]

export const offerText = ({ promo }: { promo?: Promo }, start = 'En oferta') =>
    promo ? `${start}: ${PROMOS[promo]}` : start
