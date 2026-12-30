/**
 * Agrega un ticket real a la colección, sin datos personales y sin guardar la foto:
 *   npm run cadenas:agregar -- foto.jpg [medida|ajuste]
 * Escribe lo que leyó; hay que corregir `expected` a mano viendo el papel.
 */
import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseBoxes, toRows, type TextBox } from '../src/lib/tickets/parse'
import { currentModel, folder, scrub, SETS, type Case, type SetName } from './coleccion'
import { readTicketFile } from './scan-ticket-node'

const [photo, set = 'medida'] = process.argv.slice(2)
if (!photo || !SETS.includes(set as SetName)) {
    console.error('Uso: npm run cadenas:agregar -- foto.jpg [medida|ajuste]')
    process.exit(1)
}
const seen: TextBox[][] = []
await readTicketFile(photo, (boxes) => seen.push(boxes))
const value = (boxes: TextBox[]) => {
    const { ticket } = parseBoxes(boxes)
    return (ticket.totalMatches ? 1000 : 0) + ticket.items.length
}
const best = seen.toSorted((a, b) => value(b) - value(a))[0] ?? []
const boxes = scrub(best).map(({ text, confidence, box }) => ({
    text,
    confidence: Math.round(confidence * 1000) / 1000,
    box: Object.fromEntries(
        Object.entries(box).map(([key, n]) => [key, Math.round(n)]),
    ) as unknown as TextBox['box'],
}))
const { ticket, chain } = parseBoxes(boxes)
const data: Case = {
    chain: chain?.name ?? ticket.store ?? 'sin nombre',
    model: currentModel(),
    expected: {
        store: ticket.store,
        date: ticket.date,
        total: ticket.total ?? 0,
        items: ticket.items.map((i) => [i.name, i.quantity, i.unitPrice, i.regularPrice, i.total]),
    },
    boxes,
}
// El nombre no dice de qué foto salió.
let number = 1
const slug = data.chain.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const file = () => path.join(folder, set, `${slug}-${number}.json`)
while (existsSync(file())) number++
writeFileSync(file(), JSON.stringify(data, null, 1))
console.log(
    toRows(boxes)
        .map((row) => row.text)
        .join('\n'),
)
console.log(
    `\nGuardado en ${file()}\n1) Lee lo de arriba: no debe quedar ningún nombre, teléfono ni tarjeta.\n2) Corrige "expected" viendo el papel.`,
)
process.exit(0)
