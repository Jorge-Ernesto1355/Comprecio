/** Avisa de una fecha que casi seguro se leyó o se tecleó mal. */
import { daysSince, longDate } from '../../_home/format'

const YEAR = 365

export function findOddDate(date: string | null, now = new Date()): string | null {
    if (!date) return null
    const days = daysSince(date, now)
    const written = `${longDate(date)} de ${date.slice(0, 4)}`
    if (days < 0) return `La fecha del ticket (${written}) todavía no llega.`
    return days > YEAR ? `La fecha del ticket (${written}) es de hace más de un año.` : null
}
