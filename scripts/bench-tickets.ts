/**
 * Examen del escáner: lee fotos reales y las compara con las respuestas correctas.
 * Uso: npm run bench:tickets -- [--dir carpeta]
 * Las fotos se llaman igual que su clave en tests/tickets/expected.json (se permite un sufijo: IMG_1171__girada.jpg).
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { scanTicketFile } from './scan-ticket-node'

type ExpectedItem = [
    name: string,
    quantity: number,
    unitPrice: number,
    regularPrice: number | null,
    total: number,
]
interface Expected {
    store: string | null
    date: string | null
    total: number
    items: ExpectedItem[]
}

const GOALS = { numbers: 0.96, names: 0.92 }
const NAME_SIMILARITY = 0.8

const dirFlag = process.argv.indexOf('--dir')
const dir = path.resolve(
    dirFlag > 0 ? process.argv[dirFlag + 1] : (process.env.TICKETS_DIR ?? 'tickets_test'),
)
const expectedByPhoto: Record<string, Expected> = JSON.parse(
    readFileSync(path.join(import.meta.dirname, '../tests/tickets/expected.json'), 'utf8'),
)

const normalize = (text: string) =>
    text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')

function similarity(a: string, b: string) {
    const [x, y] = [normalize(a), normalize(b)]
    let row = Array.from({ length: y.length + 1 }, (_, i) => i)
    for (let i = 1; i <= x.length; i++) {
        const next = [i]
        for (let j = 1; j <= y.length; j++) {
            next[j] = Math.min(
                next[j - 1] + 1,
                row[j] + 1,
                row[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1),
            )
        }
        row = next
    }
    return 1 - row[y.length] / Math.max(x.length, y.length, 1)
}

const same = (a: number | null, b: number | null) =>
    a === null || b === null ? a === b : Math.abs(a - b) < 0.0051

async function main() {
    const photos = readdirSync(dir)
        .filter((file) => /\.(jpe?g|png|webp)$/i.test(file))
        .sort()
    if (photos.length === 0) throw new Error(`No hay fotos en ${dir}`)

    const score = {
        items: 0,
        numbers: 0,
        names: 0,
        phantom: 0,
        silent: 0,
        stores: 0,
        dates: 0,
        totals: 0,
        photos: 0,
    }
    for (const file of photos) {
        const key = path.parse(file).name.split('__')[0]
        const expected = expectedByPhoto[key]
        if (!expected) {
            console.log(`- ${file}: sin respuesta correcta, se omite`)
            continue
        }
        score.photos++
        score.items += expected.items.length

        const start = Date.now()
        const ticket = await scanTicketFile(path.join(dir, file))
        const problems: string[] = []
        const pending = [...ticket.items]

        for (const [name, quantity, unitPrice, regularPrice, total] of expected.items) {
            // Se empareja por nombre más importe, para no castigar dos veces el mismo error.
            let best = -1
            let bestRank = 0.6
            pending.forEach((item, index) => {
                const rank = similarity(item.name, name) + (same(item.total, total) ? 0.6 : 0)
                if (rank >= bestRank) [best, bestRank] = [index, rank]
            })
            if (best < 0) {
                problems.push(`falta "${name}"`)
                // Un producto perdido con el ticket marcado como cuadrado pasaría sin que nadie lo note.
                if (ticket.totalMatches) score.silent++
                continue
            }
            const [item] = pending.splice(best, 1)
            const numbersOk =
                same(item.quantity, quantity) &&
                same(item.unitPrice, unitPrice) &&
                same(item.regularPrice, regularPrice) &&
                same(item.total, total)
            const nameOk = similarity(item.name, name) >= NAME_SIMILARITY
            if (numbersOk) score.numbers++
            else {
                problems.push(
                    `números de "${name}": ${item.quantity} x ${item.unitPrice} (${item.regularPrice}) = ${item.total}`,
                )
                if (!item.needsReview) score.silent++
            }
            if (nameOk) score.names++
            else problems.push(`nombre "${name}" -> "${item.name}"`)
        }
        for (const item of pending) {
            score.phantom++
            problems.push(`inventado "${item.name}" ${item.total}`)
        }

        const storeOk =
            expected.store === null
                ? ticket.store === null
                : normalize(ticket.store ?? '').includes(expected.store.toUpperCase())
        const dateOk = ticket.date === expected.date
        const totalOk = same(ticket.total, expected.total)
        if (storeOk) score.stores++
        else problems.push(`tienda "${ticket.store}"`)
        if (dateOk) score.dates++
        else problems.push(`fecha ${ticket.date}`)
        if (totalOk) score.totals++
        else problems.push(`total ${ticket.total}`)

        console.log(`${problems.length ? 'x' : 'ok'} ${file} (${Date.now() - start} ms)`)
        problems.forEach((problem) => console.log(`    ${problem}`))
    }

    if (score.photos === 0) throw new Error('Ninguna foto tiene respuesta correcta')
    console.log(
        `\nNúmeros ${score.numbers}/${score.items} | Nombres ${score.names}/${score.items} | ` +
            `Tienda ${score.stores}/${score.photos} | Fecha ${score.dates}/${score.photos} | Total ${score.totals}/${score.photos} | ` +
            `Inventados ${score.phantom} | Errores sin avisar ${score.silent}`,
    )
    const passed =
        score.numbers / score.items >= GOALS.numbers &&
        score.names / score.items >= GOALS.names &&
        score.phantom === 0 &&
        score.silent === 0
    console.log(passed ? 'APROBADO' : 'REPROBADO')
    process.exit(passed ? 0 : 1)
}

main().catch((error) => {
    console.error(error)
    process.exit(1)
})
