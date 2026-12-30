/**
 * Adivina la palabra dañada de un nombre ("EPINO" -> "PEPINO") con un vocabulario de tienda.
 * Solo propone: el nombre cambia cuando la persona toca la sugerencia.
 */
import { simplify } from './learning'
import { PROFILES } from './stores'
import { COMMON, KNOWN, OTHER } from './vocabulary'

/** Lo que cuesta de más apostar por una palabra poco común. */
const RARE = 0.5

const words = (list: string) => list.trim().split(/\s+/)
/** Como `simplify`, pero la Ñ sigue siendo otra letra: "DOÑA" no es "DONA". */
const fold = (word: string) =>
    word.normalize('NFC').toUpperCase().split('Ñ').map(simplify).join('Ñ')
const targets = new Map<string, { word: string; extra: number }>()
for (const word of words(OTHER)) targets.set(fold(word), { word, extra: RARE })
for (const word of words(COMMON)) targets.set(fold(word), { word, extra: 0 })
const abbreviations = PROFILES.flatMap(({ layout }) => words(layout?.abbreviations ?? ''))
const valid = new Set([...targets.keys(), ...[...words(KNOWN), ...abbreviations].map(fold)])
const common = new Set(words(COMMON).map(fold))

/** Palabras vecinas que inclinan un parecido: "ANELA MOLIDA" es canela; "QUESO ANELA", panela. */
const CONTEXT = [
    ['MOLIDA ENTERA RAJA', 'CANELA'],
    ['QUESO', 'PANELA'],
].map((pair) => pair.map(words))

const pairs = (list: string) => new Set(list.split(' ').flatMap((p) => [p, p[1] + p[0]]))

/** Parecidos que en palabras de hasta cuatro letras no bastan: "TANA" no es "TAMAL". */
const LIKELY = pairs('MN HN TY CO IT')

/** Letras y números que la cámara confunde. */
const CONFUSED = pairs('O0 OD OQ OG D0 I1 L1 IL S5 B8 E3 A4 EF CG UV')

const confused = (pair: string, length: number) =>
    CONFUSED.has(pair) || (length > 4 && LIKELY.has(pair))

/**
 * Distancia de lo leído a una palabra. Perder una letra de la orilla (papel doblado o cortado) y
 * confundir parecidas cuesta menos. Cambiar una letra por otra que no se le parece solo se admite
 * en palabras largas, y sobrar una, solo si está repetida: lo demás suele ser otra palabra.
 */
function cost(read: string, word: string) {
    const lost = read.length > 3 ? 1 : Infinity
    const other = read.length > 7 ? 1 : Infinity
    const rows = [Array.from({ length: word.length + 1 }, (_, j) => j * 0.6)]
    for (let i = 1; i <= read.length; i++) {
        const row = [Infinity]
        const doubled = read[i - 1] === read[i - 2] || read[i - 1] === read[i]
        const extra = read.length > 5 && doubled ? 1 : Infinity
        for (let j = 1; j <= word.length; j++) {
            const [a, b] = [read[i - 1], word[j - 1]]
            // La cámara pierde la tilde de la Ñ, pero no la inventa.
            const alike = confused(a + b, read.length) || (a === 'N' && b === 'Ñ')
            let best = Math.min(
                rows[i - 1][j - 1] + (a === b ? 0 : alike ? 0.3 : a === 'Ñ' ? Infinity : other),
                rows[i - 1][j] + extra,
                row[j - 1] + (i === read.length ? 0.6 : lost),
            )
            // "M" y "RN" se ven casi iguales.
            if (a === 'M' && word.slice(j - 2, j) === 'RN')
                best = Math.min(best, rows[i - 1][j - 2] + 0.3)
            if (b === 'M' && read.slice(i - 2, i) === 'RN')
                best = Math.min(best, rows[i - 2][j - 1] + 0.3)
            row.push(best)
        }
        rows.push(row)
    }
    return rows[read.length][word.length]
}

/** Vale también el plural y el otro género: "CLASICA" es tan válida como "CLASICO". */
const isValid = (word: string, own: Set<string>) =>
    [word, word.replace(/S$/, ''), word.replace(/ES$/, '')]
        .flatMap((w) =>
            w.length > 3 ? [w, w.replace(/[AO]$/, (v) => (v === 'A' ? 'O' : 'A'))] : w,
        )
        .some((w) => valid.has(w) || own.has(w))

/** Las palabras posibles para una dañada, la mejor primero; vacío si no hay evidencia. */
function guess(read: string, own: Set<string>, near: string[]): string[] {
    const limit = read.length <= 6 ? 1.2 : 1.6
    const scores = new Map<string, { score: number; usual: boolean }>()
    const all = own.size ? new Map(targets) : targets
    for (const word of own) all.set(word, { word, extra: 0 })
    for (const [plain, { word, extra }] of all) {
        // Cortada al final por dos letras o más: es la abreviatura del ticket, no un error.
        // El plural de la lista no cuenta: "JITOMAT" no es abreviatura de "JITOMATES".
        const listedPlural = plain.endsWith('S') && targets.has(plain.slice(0, -1))
        const cut = plain.length > read.length + 1 && plain.startsWith(read)
        if (read.length > 3 && cut && !listedPlural) return []
        // Con tres letras tampoco se completa el final: "DON" no es "DONAS".
        if (read.length === 3 && cut) continue
        // Con tres letras solo se apuesta a lo más común.
        if (read.length === 3 && extra) continue
        // Singular o plural, lo que más se parezca: "MAYONES" es mayonesa, no mayonesas.
        const plural = /[AEIOU]$/.test(plain) ? 'S' : 'ES'
        for (const end of read.endsWith('S') && !plain.endsWith('S') ? ['', plural] : ['']) {
            const longer = plain.length + end.length - read.length
            // Con una cifra ya hay un daño: no se suponen además letras perdidas ("LOT3").
            if (Math.abs(longer) > 2 || (longer > 0 && /\d/.test(read))) continue
            const distance = cost(read, plain + end)
            const score = distance + extra - (near.includes(plain) ? 0.5 : 0)
            const found = word + end
            if (distance <= limit && score < (scores.get(found)?.score ?? Infinity))
                scores.set(found, { score, usual: own.has(plain) || common.has(plain) })
        }
    }
    const [first, second, third] = [...scores].sort((a, b) => a[1].score - b[1].score)
    if (!first) return []
    const gap = (other: typeof first) => other[1].score - first[1].score
    // Empate: se ofrecen ambas solo si son dos y de las comunes; si no, no hay por qué preferir.
    if (second && gap(second) < 0.05) {
        const both = first[1].usual && second[1].usual && !(third && gap(third) < 0.05)
        return both ? [first[0], second[0]] : []
    }
    return second && gap(second) <= 0.4 ? [first[0], second[0]] : [first[0]]
}

/** La pantalla pregunta por los mismos nombres en cada cambio; `learned` no cambia en ella. */
const caches = new WeakMap<string[], { own: Set<string>; found: Map<string, string[]> }>()
const NONE: string[] = []

function cacheFor(learned: string[]) {
    let cache = caches.get(learned)
    if (!cache) {
        const own = learned
            .flatMap((n) => n.split(/[^\p{L}\d]+/u))
            .map(fold)
            .filter((w) => w.length > 2 && !/\d/.test(w))
        cache = { own: new Set(own), found: new Map() }
        caches.set(learned, cache)
    }
    return cache
}

function options(token: string, others: string[], { own, found }: ReturnType<typeof cacheFor>) {
    const read = fold(token)
    const digits = read.replace(/\D/g, '').length
    // Tamaños ("40GR", "1L"), cantidades y códigos no se tocan.
    if (read.length < 3 || digits >= read.length - digits || /^[1-9]\d*[A-Z]{1,3}$/.test(read))
        return []
    if (/[2679]/.test(read) || isValid(read, own)) return []
    const near = CONTEXT.flatMap(([by, likely]) =>
        by.some((w) => others.includes(w)) ? likely : [],
    )
    const key = `${read} ${near}`
    let result = found.get(key)
    if (!result) {
        // Teclear deja una entrada por letra: se vacía antes de que pese.
        if (found.size >= 500) found.clear()
        result = guess(read, own, near)
        found.set(key, result)
    }
    return result
}

/** Las mayúsculas las decide la mayoría: en "BlMBO" la "l" es una letra mal leída. */
function likeOriginal(original: string, word: string) {
    const upper = original.match(/\p{Lu}/gu)?.length ?? 0
    const lower = original.match(/\p{Ll}/gu)?.length ?? 0
    if (upper > lower) return word
    return /^\p{Lu}/u.test(original) ? word[0] + word.slice(1).toLowerCase() : word.toLowerCase()
}

/**
 * Hasta dos nombres posibles. `learned` son los nombres que la persona ya corrigió en la tienda:
 * sus palabras también son válidas y se pueden proponer.
 */
export function suggestNames(name: string, learned = NONE): string[] {
    const cache = cacheFor(learned)
    // Los pedazos impares son las palabras; lo demás se conserva tal cual.
    const parts = name.split(/([\p{L}\d]+)/u)
    const plain = parts.map((part, i) => (i % 2 ? fold(part) : ''))
    const found = parts.map((part, i) => (i % 2 ? options(part, plain.toSpliced(i, 1), cache) : []))
    const build = (pick: number) =>
        parts
            .map((part, i) => {
                const word = found[i][pick] ?? found[i][0]
                return word ? likeOriginal(part, word) : part
            })
            .join('')
    const first = build(0)
    if (first === name) return []
    const second = build(1)
    return second === first ? [first] : [first, second]
}
