/** Separa los tickets que salen juntos en una foto, lado a lado o uno abajo del otro. */
import { UNNAMED } from './learning'
import { parseBoxes, secondTicketAt, type TextBox } from './parse'

const middle = ({ box }: TextBox) => box.y + box.height / 2

/** Productos con nombre y total propios: una columna de importes sola no los tiene. */
function isComplete(boxes: TextBox[]) {
    const { items, total } = parseBoxes(boxes).ticket
    const named = items.filter((item) => item.name !== UNNAMED).length
    return total !== null && named > 0 && named >= items.length / 2
}

/**
 * Corta por un hueco que ningún texto cruza. Un ticket también tiene huecos entre sus columnas:
 * solo se corta si cada lado es un ticket completo; ante la duda, se queda como uno.
 */
function splitColumns(boxes: TextBox[]): TextBox[][] | null {
    const sorted = boxes.toSorted((a, b) => a.box.x - b.box.x)
    const gaps: { at: number; width: number }[] = []
    let right = -Infinity
    sorted.forEach(({ box }, at) => {
        if (at > 0 && box.x > right) gaps.push({ at, width: box.x - right })
        right = Math.max(right, box.x + box.width)
    })
    for (const { at } of gaps.sort((a, b) => b.width - a.width)) {
        const parts = [sorted.slice(0, at), sorted.slice(at)]
        if (parts.every(isComplete)) return parts
    }
    return null
}

function splitStack(boxes: TextBox[]): TextBox[][] | null {
    const y = secondTicketAt(boxes)
    if (y === null) return null
    const parts = [boxes.filter((b) => middle(b) < y), boxes.filter((b) => middle(b) >= y)]
    return parts.every(isComplete) ? parts : null
}

export function splitTickets(boxes: TextBox[]): TextBox[][] {
    const parts = splitColumns(boxes) ?? splitStack(boxes)
    return parts ? parts.flatMap(splitTickets) : [boxes]
}
