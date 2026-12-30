/** Escribe la lista de cadenas a partir de los archivos de `cadenas/`: npm run cadenas */
import { readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const folder = path.join(import.meta.dirname, '../src/lib/tickets/stores')

export function storesIndex() {
    const files = readdirSync(path.join(folder, 'cadenas'))
        .filter((file) => file.endsWith('.ts'))
        .map((file) => file.slice(0, -3))
        .sort()
    const imports = files.map((file, i) => `import c${i} from './cadenas/${file}'\n`).join('')
    return `/** Generado por \`npm run cadenas\`: no se edita a mano. */
${imports}import type { StoreProfile } from './profile'

export const PROFILES: StoreProfile[] = [${files.map((_, i) => `c${i}`).join(', ')}]
`
}

export const indexPath = path.join(folder, 'index.ts')

if (process.argv[1] === import.meta.filename) writeFileSync(indexPath, storesIndex())
