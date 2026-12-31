import type { Product } from '@/src/lib/api'
import { sameCity } from '@/src/lib/city'

const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })
const dayMonth = new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
})
// La misma zona con la que el servidor corta el mes.
const month = new Intl.DateTimeFormat('es-MX', { month: 'long', timeZone: 'America/Mazatlan' })

export const money = (value: number) => currency.format(value)

/** AAAA-MM-DD en UTC de ida y vuelta, para que el día no se corra. */
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`)

export const longDate = (day: string) => dayMonth.format(utc(day))

export const monthName = (now = new Date()) => month.format(now)

// Los meses van como AAAA-MM; el día 15 es el mismo mes en cualquier zona.
const nameOf = (ym: string) => monthName(new Date(`${ym}-15T12:00:00Z`))

export function shiftMonth(ym: string, by: number) {
    const [year, number] = ym.split('-').map(Number)
    return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7)
}

/** «octubre», o «octubre de 2025» si no es del año en curso. */
export const monthLabel = (ym: string, current: string) =>
    ym.slice(0, 4) === current.slice(0, 4) ? nameOf(ym) : `${nameOf(ym)} de ${ym.slice(0, 4)}`

/** «Octubre 2026». */
export function monthTitle(ym: string) {
    const name = nameOf(ym)
    return `${name[0].toUpperCase()}${name.slice(1)} ${ym.slice(0, 4)}`
}

/** Días que han pasado desde esa fecha, contados en el calendario del teléfono. */
export function daysSince(day: string, now = new Date()) {
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
    return Math.round((today - utc(day)) / 86_400_000)
}

const mexicoDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mazatlan' })

/** Con la hora de México: el servidor y el teléfono deben escribir lo mismo. */
export const daysInMexico = (day: string) =>
    Math.round((utc(mexicoDay.format(new Date())) - utc(day)) / 86_400_000)

export function daysAgo(day: string, now = new Date()) {
    const days = daysSince(day, now)
    if (days <= 0) return 'hoy'
    return days === 1 ? 'ayer' : longAgo(days)
}

/** «hace 6 700 días» no se entiende: a partir de cuatro meses se cuenta en meses o años. */
export function longAgo(days: number) {
    if (days <= 120) return `hace ${days} días`
    const months = Math.round(days / 30.44)
    return months < 24 ? `hace ${months} meses` : `hace ${Math.floor(days / 365.25)} años`
}

/** «$41.67 por litro». */
export const perUnit = (price: number, content: { amount: number; unit: string }) =>
    `${money(price / content.amount)} por ${content.unit}`

/** Dónde vale un precio: nunca se da por hecho. */
export const placeOf = ({ city, online }: { city?: string; online?: boolean }) =>
    online ? 'Precio en línea' : (city ?? 'Ciudad sin confirmar')

/** Lo que hay que saber de la ciudad de un precio, o '' si es la de la persona. */
export const whereNote = ({ online, city: of }: { online?: boolean; city?: string }, city = '') =>
    online
        ? 'en línea'
        : of && !(city && sameCity(of, city))
          ? of
          : city && !of
            ? 'ciudad sin confirmar'
            : ''

/** «Desde $20.00 en Ley», o null si no hay precio. Si es de otra ciudad que `city`, lo dice. */
export function bestPrice({ best, unit }: Pick<Product, 'best' | 'unit'>, city = '') {
    if (!best) return null
    const note = whereNote(best, city)
    return `Desde ${money(best.price)}${unit ? ' por kilo' : ''} en ${best.store}${best.offer ? ', en oferta' : ''}${note && ` · ${note}`}`
}

/** Los nombres del ticket vienen en mayúsculas; solo cambia cómo se ven. */
export function readable(name: string) {
    // «1/40gr» no cuenta como escrito en minúsculas.
    if (/\p{Ll}/u.test(name.replace(/\d ?\p{L}+/gu, ''))) return name
    return name
        .toLocaleLowerCase('es-MX')
        .replace(/(\d ?)l(?!\p{L})/gu, '$1L')
        .replace(/^\p{Ll}/u, (first) => first.toLocaleUpperCase('es-MX'))
}

/**
 * Para listas: sin las claves de empaque del mayoreo («20/25PZ» → «25pz»). «1/2L» se queda:
 * puede ser medio litro. La página del producto muestra el nombre completo.
 */
export const shortName = (name: string) =>
    readable(
        name
            .replace(/(?<![\d/.])\d+\/(?=(?:1|\d{2,}) ?(?:pz|gr?|kg|ml|lt?)\b)/gi, '')
            .replace(/ EU(?= )/i, ''),
    )
