/** Cajas de ejemplo: cada renglón es una lista de [x, texto]. */
import type { TextBox } from '@/src/lib/tickets/parse'

export type Line = [x: number, text: string][]

export function ticketBoxes(lines: Line[], { slope = 0, confidence = 0.98 } = {}): TextBox[] {
    return lines.flatMap((line, row) =>
        line.map(([x, text]) => ({
            text,
            confidence,
            box: { x, y: 100 + row * 60 + slope * x, width: text.length * 18, height: 40 },
        })),
    )
}

export const oneLine: Line[] = [
    [[100, 'ABARROTES LA ESQUINA']],
    [[100, 'RFC XXX010101AB1']],
    [
        [100, 'CANT. DESCRIPCION'],
        [800, 'PRECIO'],
        [1100, 'IMPORTE'],
    ],
    [
        [100, '2'],
        [200, 'LECHE ENTERA 1L'],
        [800, '25.50'],
        [1100, '51.00'],
    ],
    [
        [100, '0.455'],
        [200, 'JITOMATE'],
        [600, '39.90 OFERTA 30.00'],
        [1100, '13.65'],
    ],
    [
        [700, 'TOTAL'],
        [1100, '64.65'],
    ],
    [
        [700, 'EFECTIVO'],
        [1100, '100.00'],
    ],
    [
        [100, 'USTED AHORRA'],
        [1100, '4.50'],
    ],
    [[100, '05/03/2026 10:00']],
]

export const twoLines: Line[] = [
    [[100, 'CANTIDAD PRECIO IMPORTE']],
    [[100, 'MP192-VASO DESECHABLE 25PZ']],
    [
        [100, '12'],
        [200, 'PAQ'],
        [500, '41.60'],
        [800, '48.26'],
        [1100, '579.07'],
    ],
    [[100, 'AZUCAR ESTANDAR 1/900gr']],
    [
        [100, '24'],
        [300, '6'],
        [800, '$19.55'],
        [1100, '$117.30'],
    ],
    [
        [700, 'TOTAL:'],
        [1100, '$696.37'],
    ],
]
