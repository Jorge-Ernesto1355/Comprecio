/** Limpieza de la foto sobre píxeles en gris; corre igual en el navegador y en Node. */

export interface Gray {
    data: Uint8Array
    width: number
    height: number
}

export const MAX_SIDE = 2000

/** Tamaño de trabajo: las fotos chicas se amplían (hasta 2x) para que la letra se lea. */
export function workingSize(width: number, height: number) {
    const scale = Math.min(MAX_SIDE / Math.max(width, height), 2)
    return {
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale)),
    }
}

export function fromRgba(
    rgba: Uint8Array | Uint8ClampedArray,
    width: number,
    height: number,
): Gray {
    const data = new Uint8Array(width * height)
    for (let i = 0; i < data.length; i++) {
        const at = i * 4
        // Las zonas transparentes cuentan como papel blanco.
        const alpha = rgba[at + 3] / 255
        const luma = 0.299 * rgba[at] + 0.587 * rgba[at + 1] + 0.114 * rgba[at + 2]
        data[i] = Math.round(luma * alpha + 255 * (1 - alpha))
    }
    return { data, width, height }
}

export function toRgba({ data }: Gray) {
    const rgba = new Uint8ClampedArray(data.length * 4)
    for (let i = 0; i < data.length; i++) {
        rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = data[i]
        rgba[i * 4 + 3] = 255
    }
    return rgba
}

function percentiles(data: Uint8Array) {
    const histogram = new Array<number>(256).fill(0)
    for (const value of data) histogram[value]++
    const at = (share: number) => {
        let seen = 0
        return histogram.findIndex((count) => (seen += count) >= data.length * share)
    }
    return { low: at(0.02), high: at(0.98) }
}

/** Más oscura que esto, ni subiendo el contraste se lee. */
const DARK = 55
/**
 * Qué tan marcados están los bordes de la letra, contra el contraste de la foto. En las 6 fotos
 * reales da de 0.28 a 0.64; movidas a propósito dejan de leerse por debajo de 0.04.
 */
const BLURRY = 0.04

/** Lo que haría perder el tiempo leyendo. Solo detiene lo que de verdad no se lee. */
export function photoProblem({ data, width, height }: Gray): 'dark' | 'blurry' | null {
    const { low, high } = percentiles(data)
    if (high < DARK) return 'dark'
    const steps = new Array<number>(256).fill(0)
    let all = 0
    for (let y = 0; y < height; y += 2) {
        for (let x = 1; x < width; x++) {
            const at = y * width + x
            steps[Math.abs(data[at] - data[at - 1])]++
            all++
        }
    }
    let seen = 0
    const edge = steps.findIndex((count) => (seen += count) >= all * 0.99)
    return edge / Math.max(high - low, 1) < BLURRY ? 'blurry' : null
}

/** Solo sube el contraste cuando la foto está oscura o deslavada; una buena no se toca. */
export function enhance(image: Gray): Gray {
    const { low, high } = percentiles(image.data)
    if ((high >= 180 && high - low >= 120) || high - low < 8) return image
    const scale = 235 / (high - low)
    const data = image.data.map((v) => Math.min(255, Math.max(0, Math.round((v - low) * scale))))
    return { ...image, data }
}

export function rotate(image: Gray, degrees: number): Gray {
    const { data, width, height } = image
    const turn = ((degrees % 360) + 360) % 360
    if (turn === 0) return image
    if (turn % 90 === 0) {
        const swapped = turn !== 180
        const w = swapped ? height : width
        const h = swapped ? width : height
        const out = new Uint8Array(w * h)
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const [sx, sy] =
                    turn === 90
                        ? [y, height - 1 - x]
                        : turn === 180
                          ? [width - 1 - x, height - 1 - y]
                          : [width - 1 - y, x]
                out[y * w + x] = data[sy * width + sx]
            }
        }
        return { data: out, width: w, height: h }
    }
    // Inclinación de pocos grados: el lienzo crece para no perder las orillas.
    const angle = (degrees * Math.PI) / 180
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const w = Math.ceil(width * Math.abs(cos) + height * Math.abs(sin))
    const h = Math.ceil(width * Math.abs(sin) + height * Math.abs(cos))
    const out = new Uint8Array(w * h).fill(percentiles(data).high)
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const sx = (x - w / 2) * cos - (y - h / 2) * sin + width / 2
            const sy = (x - w / 2) * sin + (y - h / 2) * cos + height / 2
            const x0 = Math.floor(sx)
            const y0 = Math.floor(sy)
            if (x0 < 0 || y0 < 0 || x0 >= width - 1 || y0 >= height - 1) continue
            const fx = sx - x0
            const fy = sy - y0
            const at = y0 * width + x0
            out[y * w + x] =
                (data[at] * (1 - fx) + data[at + 1] * fx) * (1 - fy) +
                (data[at + width] * (1 - fx) + data[at + width + 1] * fx) * fy
        }
    }
    return { data: out, width: w, height: h }
}

/** Lleva un punto de `rotate(image, degrees)` de regreso a `image`. */
export function unrotate(
    [x, y]: [number, number],
    degrees: number,
    { width, height }: Pick<Gray, 'width' | 'height'>,
): [number, number] {
    const turn = ((degrees % 360) + 360) % 360
    if (turn === 0) return [x, y]
    if (turn === 90) return [y, height - x]
    if (turn === 180) return [width - x, height - y]
    if (turn === 270) return [width - y, x]
    const angle = (degrees * Math.PI) / 180
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    const w = Math.ceil(width * Math.abs(cos) + height * Math.abs(sin))
    const h = Math.ceil(width * Math.abs(sin) + height * Math.abs(cos))
    return [
        (x - w / 2) * cos - (y - h / 2) * sin + width / 2,
        (x - w / 2) * sin + (y - h / 2) * cos + height / 2,
    ]
}

/** Puntos de tinta (más oscuros que lo que los rodea) de una copia chica. */
function inkPoints({ data, width, height }: Gray) {
    const step = Math.max(1, Math.round(Math.max(width, height) / 700))
    const w = Math.floor(width / step)
    const h = Math.floor(height / step)
    const small = new Float64Array(w * h)
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) small[y * w + x] = data[y * step * width + x * step]
    const integral = new Float64Array((w + 1) * (h + 1))
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
            integral[(y + 1) * (w + 1) + x + 1] =
                small[y * w + x] +
                integral[y * (w + 1) + x + 1] +
                integral[(y + 1) * (w + 1) + x] -
                integral[y * (w + 1) + x]
    const xs: number[] = []
    const ys: number[] = []
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const [x0, x1] = [Math.max(0, x - 7), Math.min(w, x + 8)]
            const [y0, y1] = [Math.max(0, y - 7), Math.min(h, y + 8)]
            const mean =
                (integral[y1 * (w + 1) + x1] -
                    integral[y0 * (w + 1) + x1] -
                    integral[y1 * (w + 1) + x0] +
                    integral[y0 * (w + 1) + x0]) /
                ((x1 - x0) * (y1 - y0))
            if (small[y * w + x] < mean * 0.82 - 4) {
                xs.push(x)
                ys.push(y)
            }
        }
    }
    return { xs, ys }
}

/** Qué tan marcados quedan los renglones al mirar la tinta con esa inclinación. */
function sharpness(along: number[], across: number[], degrees: number) {
    const slope = Math.tan((degrees * Math.PI) / 180)
    const rows = new Float64Array(2048)
    for (let i = 0; i < along.length; i++) {
        const row = Math.round(across[i] - along[i] * slope) + 512
        if (row >= 0 && row < rows.length) rows[row]++
    }
    let score = 0
    for (let i = 1; i < rows.length; i++) score += (rows[i] - rows[i - 1]) ** 2
    return score
}

/** Inclinación de los renglones en grados (positiva: bajan hacia la derecha). */
export function findSkew(image: Gray) {
    const { xs, ys } = inkPoints(image)
    let best = { angle: 0, score: sharpness(xs, ys, 0) }
    const tryAngle = (angle: number) => {
        const score = sharpness(xs, ys, angle)
        if (score > best.score) best = { angle, score }
    }
    for (let angle = -20; angle <= 20; angle++) tryAngle(angle)
    const coarse = best.angle
    for (let step = -3; step <= 3; step++) tryAngle(coarse + step / 4)
    return best.angle
}
