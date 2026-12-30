/** En qué ciudad está la tienda, solo si el ticket lo dice. */

/** Estado como se escribe, y las formas en que se imprime. */
const STATES: [string, string][] = [
    ['Ags.', 'AGUASCALIENTES|AGS'],
    ['B.C.S.', 'BAJA CALIFORNIA SUR|B ?C ?S'],
    ['B.C.', 'BAJA CALIFORNIA|B ?C'],
    ['Camp.', 'CAMPECHE|CAMP'],
    ['Chis.', 'CHIAPAS|CHIS'],
    ['Chih.', 'CHIHUAHUA|CHIH'],
    ['CDMX', 'CIUDAD DE MEXICO|CDMX|C D M X|DISTRITO FEDERAL|D ?F'],
    ['Coah.', 'COAHUILA(?: DE ZARAGOZA)?|COAH'],
    ['Col.', 'COLIMA'],
    ['Dgo.', 'DURANGO|DGO'],
    ['Méx.', 'ESTADO DE MEXICO|EDO(?: DE)? MEX(?:ICO)?|MEXICO|MEX'],
    ['Gto.', 'GUANAJUATO|GTO'],
    ['Gro.', 'GUERRERO|GRO'],
    ['Hgo.', 'HIDALGO|HGO'],
    ['Jal.', 'JALISCO|JAL'],
    ['Mich.', 'MICHOACAN(?: DE OCAMPO)?|MICH'],
    ['Mor.', 'MORELOS|MOR'],
    ['Nay.', 'NAYARIT|NAY'],
    ['N.L.', 'NUEVO LEON|N ?L'],
    ['Oax.', 'OAXACA|OAX'],
    ['Pue.', 'PUEBLA|PUE'],
    ['Qro.', 'QUERETARO|QRO'],
    ['Q. Roo', 'QUINTANA ROO|Q ?ROO'],
    ['S.L.P.', 'SAN LUIS POTOSI|S ?L ?P'],
    ['Sin.', 'SINALOA|SIN'],
    ['Son.', 'SONORA|SON'],
    ['Tab.', 'TABASCO|TAB'],
    ['Tamps.', 'TAMAULIPAS|TAMPS'],
    ['Tlax.', 'TLAXCALA|TLAX'],
    ['Ver.', 'VERACRUZ(?: DE IGNACIO DE LA LLAVE)?|VER'],
    ['Yuc.', 'YUCATAN|YUC'],
    ['Zac.', 'ZACATECAS|ZAC'],
]
const ENDS = STATES.map(([short, forms]) => [short, new RegExp(`^(.*?) (?:${forms})$`)] as const)

const plain = (text: string) =>
    text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        // Un cero leído como letra dentro del código postal: "8189O".
        .replace(/\d[\dO]{4}/g, (code) => code.replace(/O/g, '0'))
        .replace(/[^A-Z0-9]+/g, ' ')
        .trim()

const LOWER = /^(De|Del|La|Las|Los|El|Y)$/
const title = (text: string) =>
    text
        .toLowerCase()
        .replace(/(^| )[a-z]/g, (letter) => letter.toUpperCase())
        .split(' ')
        .map((word, i) => (i && LOWER.test(word) ? word.toLowerCase() : word))
        .join(' ')

/** "CULIACAN SINALOA" → "Culiacan, Sin."; null si no termina en un estado. */
function withState(text: string): string | null {
    for (const [short, form] of ENDS) {
        const city = text.match(form)?.[1]
        if (city && /^[A-Z ]{3,40}$/.test(city)) return `${title(city)}, ${short}`
    }
    return null
}

/** Lo que la persona escribe, con el estado como lo escriben los demás. */
export function tidyCity(text: string): string | null {
    const clean = plain(text)
    if (clean.length < 2) return null
    if (/^(CDMX|CIUDAD DE MEXICO|MEXICO)$/.test(clean)) return 'CDMX'
    const found = withState(clean)
    const typed = text.trim().replace(/\s+/g, ' ')
    // Conserva sus acentos: solo se arregla el estado.
    if (found)
        return typed.includes(',') ? `${typed.split(',')[0].trim()},${found.split(',')[1]}` : found
    return typed.slice(0, 60)
}

/**
 * Una cadena imprime primero su domicilio fiscal, que puede estar en otra ciudad: sin «SUC» no
 * se sabe cuál es, y se deja vacío.
 */
export function findCity(lines: string[], isChain: boolean): string | null {
    const all = lines.map(plain)
    const branch = all.findIndex((line) => /^SUC(URSAL)?\b/.test(line))
    if (branch < 0 && isChain) return null
    const address = all.slice(Math.max(branch, 0))
    const found = address.flatMap((line, i) => {
        const locality = line.match(/^LOCALIDAD ([A-Z ]{3,30}?)(?= CP| \d|$)/)?.[1]
        // Lo que sigue al código postal, o el renglón entero si es corto: "LOS MOCHIS SIN".
        const after =
            line.match(/(?:\bCP )?\b\d{5} (.+)$/)?.[1] ?? line.replace(/^.*\bCP \d{0,5} ?/, '')
        const city = withState(after.replace(/ \d{1,3}(?= )/g, ''))
        if (!city || (i === 0 && branch < 0 && after.split(' ').length > 5)) return []
        // La localidad es más precisa que el municipio.
        return [locality ? `${title(locality)},${city.split(',')[1]}` : city]
    })
    const [one, ...others] = new Set(found)
    return one && others.length === 0 ? one : null
}
