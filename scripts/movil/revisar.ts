/**
 * Recorre las pantallas en tamaño de teléfono, toma capturas y mide lo que se toca.
 *   npm run movil -- <dirección> <carpeta> [chromium|webkit]
 * Necesita la app compilada (`next build` y `next start`) y el backend local, que solo se lee.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { chromium, webkit, type Page } from 'playwright'
import { COCA, prepare, type Setup } from './datos'
import { measure, reach, type Problem } from './medir'

const [base = 'http://localhost:3000', out = '.movil', only] = process.argv.slice(2)
const SIZES = [
    [360, 640],
    [390, 844],
    [430, 932],
] as const

type Screen = Setup & {
    name: string
    url: string
    open?: (page: Page) => Promise<void>
    /** Lo que se usa seguido ahí: debe verse sin bajar y en la mitad inferior. */
    main?: string[]
}
const click = (page: Page, name: string | RegExp) =>
    page.getByRole('button', { name }).first().click({ timeout: 4000 })
const search = async (page: Page) => {
    const nav = page.getByRole('button', { name: 'Buscar', exact: true })
    if (await nav.count()) await nav.click()
    await page
        .getByRole('combobox', { name: /producto/ })
        .last()
        .fill('leche')
    await page.getByRole('listbox').getByRole('option').first().waitFor()
}
const firstTicket = (page: Page) => click(page, /^Ley/)
const correct = async (page: Page) => {
    await firstTicket(page)
    await page.waitForTimeout(400)
    await click(page, 'Corregir')
    await page.getByRole('button', { name: 'Guardar ticket' }).waitFor()
}

const SCREENS: Screen[] = [
    { name: 'inicio-vacio', url: '/', main: ['Escanear ticket', 'Buscar'] },
    { name: 'inicio', url: '/', full: true, main: ['Escanear ticket', 'Buscar', 'Mis gastos'] },
    {
        name: 'menu',
        url: '/',
        full: true,
        open: (page) => click(page, /^(Más|Tu menú)$/),
        main: ['Mis tickets', 'Mi cuenta', 'Tiendas cerca'],
    },
    { name: 'buscar', url: '/', full: true, open: search },
    { name: 'producto', url: `/productos/${COCA}`, full: true, main: ['Está en mi lista'] },
    { name: 'lista', url: '/canasta', full: true, main: ['Escanear ticket', 'Buscar'] },
    { name: 'lista-vacia', url: '/canasta', main: ['Buscar'] },
    { name: 'tiendas', url: '/tiendas', main: ['Usar mi ubicación'] },
    {
        name: 'tiendas-cerca',
        url: '/tiendas',
        open: async (page) => {
            await click(page, 'Usar mi ubicación')
            await page
                .getByRole('link', { name: /^Cómo llegar/ })
                .first()
                .waitFor()
        },
    },
    { name: 'categorias', url: '/categorias', main: ['Escanear ticket', 'Buscar'] },
    { name: 'categoria', url: '/categorias/bebidas', main: ['Escanear ticket', 'Buscar'] },
    { name: 'tickets-vacio', url: '/tickets', main: ['Escanear ticket'] },
    { name: 'tickets', url: '/tickets', full: true, main: ['Escanear ticket'] },
    { name: 'ticket-abierto', url: '/tickets', full: true, open: firstTicket },
    {
        name: 'ticket-borrar',
        url: '/tickets',
        full: true,
        open: async (page) => {
            await firstTicket(page)
            await page.waitForTimeout(400)
            await click(page, 'Borrar')
        },
    },
    { name: 'corregir', url: '/tickets', full: true, open: correct, main: ['Guardar ticket'] },
    {
        name: 'corregir-lista',
        url: '/tickets',
        full: true,
        open: async (page) => {
            await correct(page)
            await click(page, /productos? (\(|sin problemas)/)
            await click(page, /^Editar producto/)
        },
    },
    { name: 'escanear', url: '/tickets/escanear', main: ['Tomar foto', 'Subir una foto'] },
    { name: 'cuenta', url: '/cuenta', main: ['Entrar'] },
    { name: 'cuenta-crear', url: '/cuenta', open: (page) => click(page, 'Crear una cuenta') },
    { name: 'cuenta-perfil', url: '/cuenta', full: true, signedIn: true },
    { name: 'moderacion', url: '/moderacion', signedIn: true },
    {
        name: 'recuperar',
        url: `/tickets/recuperar#${'a'.repeat(43)}`,
        main: ['Recuperar mis tickets'],
    },
    { name: 'sin-conexion', url: '/', offline: true, main: ['Escanear ticket'] },
]

type Result = {
    engine: string
    size: string
    screen: string
    problems: Problem[]
    reach: ReturnType<typeof reach>
    error?: string
}

async function visit(engine: 'chromium' | 'webkit') {
    const results: Result[] = []
    const browser = await { chromium, webkit }[engine].launch()
    const jobs = SCREENS.toSorted((a, b) => Number(!!b.offline) - Number(!!a.offline)).flatMap(
        (screen) => SIZES.map((size) => ({ size, screen })),
    )
    async function work() {
        for (let job = jobs.shift(); job; job = jobs.shift()) {
            const { size, screen } = job
            const [width, height] = size
            const context = await browser.newContext({
                viewport: { width, height },
                deviceScaleFactor: 2,
                isMobile: true,
                hasTouch: true,
                locale: 'es-MX',
                reducedMotion: 'reduce',
                geolocation: { latitude: 25.7904, longitude: -108.9859 },
                permissions: ['geolocation'],
            })
            await prepare(context, screen)
            // tsx agrega esta ayuda a las funciones que viajan a la página.
            await context.addInitScript('globalThis.__name = (fn) => fn')
            const page = await context.newPage()
            const result: Result = {
                engine,
                size: `${width}x${height}`,
                screen: screen.name,
                problems: [],
                reach: [],
            }
            try {
                await page.goto(base + screen.url, { waitUntil: 'load' })
                // Sin conexión, la app avisa a los 10 segundos.
                await page.waitForTimeout(screen.offline ? 11_000 : 900)
                await screen.open?.(page)
                await page.waitForTimeout(500)
                result.reach = await page.evaluate(reach, screen.main ?? [])
                const folder = path.join(out, engine, result.size)
                mkdirSync(folder, { recursive: true })
                await page.screenshot({ path: path.join(folder, `${screen.name}.png`) })
                result.problems = await page.evaluate(measure)
            } catch (error) {
                result.error = String(error).split('\n')[0]
            }
            results.push(result)
            await context.close()
        }
    }
    await Promise.all(Array.from({ length: 5 }, work))
    await browser.close()
    return results
}

function report(results: Result[]) {
    const count = (kind: Problem['kind']) =>
        results.flatMap((r) => r.problems).filter((p) => p.kind === kind).length
    const actions = results.flatMap((r) => r.reach)
    console.log(
        [
            `${results.length} vistas`,
            `chicos ${count('chico')}`,
            `pegados ${count('pegado')}`,
            `tapados ${count('tapado')}`,
            `scroll horizontal ${count('ancho')}`,
            `al alcance ${actions.filter((a) => a.ok).length}/${actions.length}`,
            `errores ${results.filter((r) => r.error).length}`,
        ].join(' · '),
    )
    // Un renglón por pantalla y problema: se repite igual en cada tamaño y motor.
    const lines = new Map<string, string[]>()
    const note = (line: string, r: Result) =>
        lines.set(line, [...(lines.get(line) ?? []), `${r.engine[0]}${r.size.slice(0, 3)}`])
    for (const r of results) {
        if (r.error) note(`${r.screen} · ERROR · ${r.error}`, r)
        for (const p of r.problems) note(`${r.screen} · ${p.kind} · ${p.what} · ${p.detail}`, r)
        for (const a of r.reach) if (!a.ok) note(`${r.screen} · lejos · ${a.text}`, r)
    }
    for (const [line, where] of [...lines].sort()) console.log(`${line} [${where.join(' ')}]`)
}

async function main() {
    const engines = only ? [only as 'chromium' | 'webkit'] : (['chromium', 'webkit'] as const)
    const results = (await Promise.all(engines.map(visit))).flat()
    mkdirSync(out, { recursive: true })
    writeFileSync(path.join(out, 'resultado.json'), JSON.stringify(results, null, 1))
    report(results)
}

void main()
