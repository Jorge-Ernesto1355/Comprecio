/** Azar con semilla fija (mulberry32): la misma semilla da siempre los mismos datos. */
export function crearAzar(semilla: number) {
    let estado = semilla
    const numero = () => {
        estado = (estado + 0x6d2b79f5) | 0
        let t = Math.imul(estado ^ (estado >>> 15), 1 | estado)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    return {
        numero,
        entero: (min: number, max: number) => min + Math.floor(numero() * (max - min + 1)),
        elige: <T>(lista: readonly T[]) => lista[Math.floor(numero() * lista.length)],
    }
}
export type Azar = ReturnType<typeof crearAzar>
