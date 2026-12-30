/** Qué tan bien se lee cada cadena, campo por campo: npm run cadenas:medir */
import { PROFILES } from '../src/lib/tickets/stores'
import { add, currentModel, FIELDS, grade, load, SETS, type Score } from './coleccion'

const cell = ({ right, of }: Score[keyof Score]) => (of ? `${right}/${of}` : '-')

for (const set of SETS) {
    const cases = load(set)
    console.log(`\n${set.toUpperCase()}: ${cases.length} tickets`)
    if (!cases.length) {
        console.log('  Vacía. Sin tickets nuevos no se puede decir qué tan bien lee en general.')
        continue
    }
    const old = cases.filter((one) => one.model !== currentModel())
    if (old.length) console.log(`  OJO: ${old.length} se leyeron con otra versión del lector.`)
    console.table(
        Object.fromEntries(
            [...Map.groupBy(cases, (one) => one.chain)].map(([chain, own]) => {
                const total = add(own.map(grade))
                return [
                    chain,
                    {
                        tickets: own.length,
                        ...Object.fromEntries(FIELDS.map((f) => [f, cell(total[f])])),
                    },
                ]
            }),
        ),
    )
}
const pending = PROFILES.filter(({ verified }) => !verified).map(({ name }) => name)
console.log(`\nSin verificar (falta un ticket real): ${pending.join(', ')}`)
