/** Tienda y fecha, a partir de los renglones del encabezado. */

const plain = (text: string) =>
    text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()

/** Cadenas comunes en México; las demás se reconocen por el giro ("Abarrotes ...") o se aprenden. */
const CHAINS: [RegExp, string][] = [
    [/BODEGA ?AURRERA|\bAURRERA\b/, 'Bodega Aurrera'],
    [/\bSORIANA\b/, 'Soriana'],
    [/\bCHEDRAUI\b/, 'Chedraui'],
    [/\b(CASA|SUPER) ?LEY\b|\bLEY EXPRESS\b/, 'Ley'],
    [/\bOXXO\b/, 'Oxxo'],
    [/\b7 ?- ?ELEVEN\b/, '7-Eleven'],
    [/\bLA COMER\b|\bCITY MARKET\b|\bFRESKO\b/, 'La Comer'],
    [/\bCOSTCO\b/, 'Costco'],
    [/SAM'?S CLUB/, "Sam's Club"],
    [/\bCALIMAX\b/, 'Calimax'],
    [/\bH-?E-?B\b/, 'HEB'],
    [/\bSMART ?& ?FINAL\b|SMART AND FINAL/, 'Smart & Final'],
    [/\bMERZA\b/, 'Merza'],
    [/\bALSUPER\b/, 'Alsuper'],
    [/\bSUPERAMA\b/, 'Superama'],
    [/TIENDAS 3B|\bTIENDA 3B\b/, 'Tiendas 3B'],
    [/\bFARMACIAS? GUADALAJARA\b/, 'Farmacias Guadalajara'],
    [/\bFARMACIAS? DEL AHORRO\b/, 'Farmacias del Ahorro'],
    [/\bFARMACIAS? (DE )?SIMILARES\b/, 'Farmacias Similares'],
    [/\bFARMACIAS? BENAVIDES\b/, 'Farmacias Benavides'],
    // Al final: es también la razón social de Bodega Aurrera y Sam's Club.
    [/WAL ?-? ?MART/, 'Walmart'],
]

const TRADES = [
    'ABARROTERA',
    'ABARROTES',
    'SUPERMERCADO',
    'MINISUPER',
    'MERCADO',
    'COMERCIAL',
    'MAYORISTA',
    'FARMACIA',
    'FRUTERIA',
    'CARNICERIA',
    'PANADERIA',
    'MISCELANEA',
    'TIENDA',
    'SUPER',
]

// El régimen fiscal dice "General de Ley Personas Morales": no es la tienda Ley.
const NOT_STORE = /REGIMEN|PERSONAS|GENERAL DE LEY|CLIENTE|ATENDI|CAJER|GRACIAS|HTTP|WWW|FACTUR/

const titleCase = (text: string) =>
    text.toLowerCase().replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase())

export function findStore(lines: string[]): string | null {
    const usable = lines.map(plain).filter((line) => !NOT_STORE.test(line))
    for (const [pattern, name] of CHAINS) {
        if (usable.some((line) => pattern.test(line))) return name
    }
    for (const line of usable) {
        const words: string[] =
            line
                .replace(/[^A-Z0-9Ñ ]/g, ' ')
                .replace(/ (S ?A( ?B)?( ?P ?I)?|S DE R ?L) DE( C ?V?)?\s*$/, '')
                .match(/\S+/g) ?? []
        for (let i = 0; i < words.length; i++) {
            // La impresora puede cortar el margen: "ROTERA" es el final de "ABARROTERA".
            const trade =
                // Completa, antes que como final de otra: MERCADO no es SUPERMERCADO cortado.
                TRADES.find((t) => t === words[i]) ??
                TRADES.find(
                    (t) =>
                        // En la orilla cortada suele quedar además una letra de ruido ("KROTERA").
                        i === 0 &&
                        [words[i], words[i].slice(1)].some((w) => w.length >= 5 && t.endsWith(w)),
                )
            const rest = words.slice(i + 1, i + 4).filter((w) => w.length > 1 && !/\d/.test(w))
            if (trade && rest.length > 0) return titleCase([trade, ...rest].join(' '))
        }
    }
    return null
}

/** Solo RFC de empresa (3 letras) y sucursal: nunca datos de la persona que compra. */
export function storeKeys(lines: string[], store: string | null) {
    const rfcs: string[] = []
    const branches: string[] = []
    for (const line of lines.map(plain)) {
        const rfc = line.match(/(?<![A-Z&Ñ])[A-Z&Ñ]{3}[ -]?\d{6}[ -]?[A-Z0-9]{3}(?![A-Z0-9])/)
        if (rfc) rfcs.push(rfc[0].replace(/[ -]/g, ''))
        const branch = line.match(/\bSUC(?:URSA[L1I]|\.)\s*:?\s*(.{3,40})/)
        if (branch) branches.push(branch[1].replace(/[^A-Z0-9]/g, ''))
    }
    const name = store ? plain(store).replace(/[^A-Z0-9]/g, '') : null
    // "Sucursal Centro" la tienen muchas cadenas: va con la tienda o el RFC. Sola solo sirve
    // cuando el ticket no trae ninguno de los dos.
    const owners = [...(name ? [name] : []), ...rfcs]
    const keys = [
        // La sucursal es la seña más precisa y va primero.
        ...branches.flatMap((branch) =>
            owners.length ? owners.map((owner) => `suc:${owner}:${branch}`) : [`suc:${branch}`],
        ),
        ...rfcs.map((rfc) => `rfc:${rfc}`),
        ...(name ? [`nombre:${name}`] : []),
    ]
    return [...new Set(keys)]
}

const MONTHS =
    'ENERO FEBRERO MARZO ABRIL MAYO JUNIO JULIO AGOSTO SEPTIEMBRE OCTUBRE NOVIEMBRE DICIEMBRE'.split(
        ' ',
    )

/** Exige día, mes y año completos: si el margen cortó el día, no hay fecha. */
export function findDate(lines: string[]): string | null {
    for (const line of lines) {
        const dmy = line.match(/(?<![\d.:/-])(\d{2})([/-])(\d{2})\2(20\d{2})(?![\d/-])/)
        const ymd = line.match(/(?<![\d.:/-])(20\d{2})-(\d{2})-(\d{2})(?![\d/-])/)
        const parts = dmy ? [dmy[4], dmy[3], dmy[1]] : ymd ? [ymd[1], ymd[2], ymd[3]] : null
        if (parts && isRealDate(parts.join('-'))) return parts.join('-')
    }
    // Solo si ninguna trae el año completo: con dos cifras o con el mes en letras, "05/MAR/26".
    for (const line of lines.map(plain)) {
        const short = line.match(/(?<![\d.:/-])(\d{2})([/-])(\d{2})\2(\d{2})(?![\d/:-])/)
        const named = line.match(
            /(?<![\d.:/-])(\d{1,2})(?:[/-]| DE | )([A-Z]{3,10})(?:[/-]| DE(?:L)? | )((?:20)?\d{2})(?![\d/:-])/,
        )
        const month =
            named && MONTHS.findIndex((name) => name === named[2] || name.slice(0, 3) === named[2])
        const parts = short
            ? [short[4], short[3], short[1]]
            : named && month !== null && month >= 0
              ? [named[3], String(month + 1), named[1]]
              : null
        if (!parts) continue
        const date = [parts[0].padStart(4, '20'), ...parts.slice(1).map((p) => p.padStart(2, '0'))]
        if (isRealDate(date.join('-'))) return date.join('-')
    }
    return null
}

export function isRealDate(date: string) {
    if (!/^20\d{2}-\d{2}-\d{2}$/.test(date)) return false
    const parsed = new Date(`${date}T00:00:00Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date)
}
