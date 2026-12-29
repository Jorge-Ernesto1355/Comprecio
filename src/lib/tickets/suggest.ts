/**
 * Adivina la palabra dañada de un nombre ("EPINO" -> "PEPINO") con un vocabulario de tienda.
 * Solo propone: el nombre cambia cuando la persona toca la sugerencia.
 */
import { simplify } from './learning'
import { COMMON, KNOWN, OTHER } from './vocabulary'

/** Lo que cuesta de más apostar por una palabra poco común. */
const RARE = 0.5

const words = (list: string) => list.trim().split(/\s+/)
const targets = new Map<string, { word: string; extra: number }>()
for (const word of words(OTHER)) targets.set(simplify(word), { word, extra: RARE })
for (const word of words(COMMON)) targets.set(simplify(word), { word, extra: 0 })
const valid = new Set([...targets.keys(), ...words(KNOWN)])

/** Letras y números que la cámara confunde. */
const CONFUSED = new Set(
    'O0 OD OQ OG D0 I1 L1 IL S5 B8 E3 A4 EF CG UV'.split(' ').flatMap((p) => [p, p[1] + p[0]]),
)

/**
 * Distancia de lo leído a una palabra. Perder una letra de la orilla (papel doblado o cortado) y
 * confundir parecidas cuesta menos. Con pocas letras no se admiten otros cambios: sería inventar.
 */
function cost(read: string, word: string) {
    const lost = read.length > 3 ? 1 : Infinity
    const other = read.length > 5 ? 1 : Infinity
    const rows = [Array.from({ length: word.length + 1 }, (_, j) => j * 0.6)]
    for (let i = 1; i <= read.length; i++) {
        const row = [i * other]
        for (let j = 1; j <= word.length; j++) {
            const [a, b] = [read[i - 1], word[j - 1]]
            let best = Math.min(
                rows[i - 1][j - 1] + (a === b ? 0 : CONFUSED.has(a + b) ? 0.3 : other),
                rows[i - 1][j] + other,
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

const isValid = (word: string, own: Set<string>) =>
    [word, word.replace(/S$/, ''), word.replace(/ES$/, '')].some((w) => valid.has(w) || own.has(w))

/** Las palabras posibles para una dañada, la mejor primero; vacío si no hay evidencia. */
function guess(read: string, own: Set<string>): string[] {
    const limit = read.length <= 4 ? 1.2 : read.length <= 6 ? 1.2 : 1.6
    const scores = new Map<string, number>()
    const all = own.size ? new Map(targets) : targets
    for (const word of own) all.set(word, { word, extra: 0 })
    for (const [plain, { word, extra }] of all) {
        // Cortada al final por dos letras o más: es la abreviatura del ticket, no un error.
        if (read.length > 3 && plain.length > read.length + 1 && plain.startsWith(read)) return []
        // Con tres letras solo se apuesta a lo más común.
        if (read.length === 3 && extra) continue
        const plural = read.endsWith('S') && !plain.endsWith('S') ? 'S' : ''
        if (Math.abs(plain.length + plural.length - read.length) > 2) continue
        const distance = cost(read, plain + plural)
        const score = distance + extra
        // "GALLETAS" sale de la lista y también del plural de "GALLETA": cuenta una vez.
        if (distance <= limit && score < (scores.get(word + plural) ?? Infinity))
            scores.set(word + plural, score)
    }
    const [first, second] = [...scores].sort((a, b) => a[1] - b[1])
    // Empate: no hay por qué preferir una.
    if (!first || (second && second[1] - first[1] < 0.05)) return []
    return second && second[1] - first[1] <= 0.4 ? [first[0], second[0]] : [first[0]]
}

const cache = new Map<string, string[]>()
const NONE = new Set<string>()

function options(token: string, own: Set<string>): string[] {
    const read = simplify(token)
    const digits = read.replace(/\D/g, '').length
    // Tamaños ("40GR", "1L"), cantidades y códigos no se tocan.
    if (read.length < 3 || digits >= read.length - digits || /^[1-9]\d*[A-Z]{1,3}$/.test(read))
        return []
    if (/[2679]/.test(read) || isValid(read, own)) return []
    if (own.size) return guess(read, own)
    if (!cache.has(read)) cache.set(read, guess(read, own))
    return cache.get(read)!
}

const likeOriginal = (original: string, word: string) =>
    original === original.toUpperCase()
        ? word
        : original[0] === original[0].toUpperCase()
          ? word[0] + word.slice(1).toLowerCase()
          : word.toLowerCase()

/**
 * Hasta dos nombres posibles. `learned` son los nombres que la persona ya corrigió en la tienda:
 * sus palabras también son válidas y se pueden proponer.
 */
export function suggestNames(name: string, learned: string[] = []): string[] {
    const own = learned.length
        ? new Set(
              learned
                  .flatMap((n) => n.split(/[^\p{L}\d]+/u))
                  .map(simplify)
                  .filter((w) => w.length > 2 && !/\d/.test(w)),
          )
        : NONE
    // Los pedazos impares son las palabras; lo demás se conserva tal cual.
    const parts = name.split(/([\p{L}\d]+)/u)
    const found = parts.map((part, i) => (i % 2 ? options(part, own) : []))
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
