/**
 * Cómo escriben las tiendas el mismo producto. Son reglas propias del generador, sin mirar las de
 * la app: si las compartieran, el examen se aprobaría solo.
 */
import type { Azar } from './azar'
import { PRODUCTOS, type Producto } from './catalogo'

const CORTAS: Record<string, string[]> = {
    REFRESCO: ['REF', 'REFR'],
    LECHE: ['LCHE', 'LEC'],
    ENTERA: ['ENT'],
    DESLACTOSADA: ['DESLAC', 'DESL'],
    SEMIDESCREMADA: ['SEMI', 'SEMIDES'],
    DETERGENTE: ['DET', 'DETERG'],
    LIQUIDO: ['LIQ'],
    POLVO: ['PVO', 'POLV'],
    JABON: ['JAB', 'JBN'],
    GALLETAS: ['GALL', 'GTAS'],
    SHAMPOO: ['SH', 'SHAMP'],
    ACONDICIONADOR: ['ACOND'],
    SUAVIZANTE: ['SUAV'],
    CHOCOLATE: ['CHOC'],
    MANTEQUILLA: ['MANT', 'MANTEQ'],
    SERVILLETAS: ['SERV'],
    PAPEL: ['PAP'],
    HIGIENICO: ['HIG'],
    YOGURT: ['YOG'],
    NATURAL: ['NAT'],
    FRESA: ['FSA', 'FRE'],
    MANZANA: ['MZNA', 'MANZ'],
    NARANJA: ['NAR', 'NJA'],
    ACEITE: ['ACEI', 'ACTE'],
    VEGETAL: ['VEG'],
    AZUCAR: ['AZUC', 'AZ'],
    SOLUBLE: ['SOL'],
    DESODORANTE: ['DESOD'],
    LIMPIADOR: ['LIMP'],
    CERVEZA: ['CERV', 'CZA'],
    MAYONESA: ['MAYO', 'MAY'],
    SALCHICHA: ['SALCH'],
    BLANCO: ['BCO', 'BLCO'],
    HARINA: ['HNA', 'HAR'],
    FRIJOL: ['FRIJ'],
    FRIJOLES: ['FRIJ'],
    REFRITOS: ['REF'],
    DENTAL: ['DENT'],
    PURE: ['PUR'],
    TOMATE: ['TOM'],
    CONGELADA: ['CONG'],
    CONGELADAS: ['CONG'],
}

export const mayus = (texto: string) =>
    texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase()

/** "1 L" como lo escribe cada caja: 1L, 1LT, 1000ML. */
function tamaño(tam: string, azar: Azar) {
    const partes = tam.match(/^(?:(\d+)x)?([\d.]+) (\w+)$/)
    if (!partes) return mayus(tam)
    const [, paquete, n, u] = partes
    const valor = Number(n)
    const formas: Record<string, string[]> = {
        ml: [`${n}ML`, `${n} ML`, ...(valor >= 1000 ? [`${valor / 1000}L`] : [])],
        l: [`${n}L`, `${n}LT`, `${n} LT`, `${n} L`, ...(valor < 4 ? [`${valor * 1000}ML`] : [])],
        g: [`${n}G`, `${n}GR`, `${n} GR`, `${n} G`],
        kg: [`${n}KG`, `${n} KG`, ...(valor < 2 ? [`${valor * 1000}G`] : [])],
        pz: [`${n}PZ`, `${n} PZ`, `${n}PZA`, `C/${n}`],
        mg: [`${n}MG`],
        m: [`${n}M`],
    }
    const forma = azar.elige(formas[u.toLowerCase()] ?? [mayus(`${n}${u}`)])
    if (!paquete) return forma
    return azar.elige([
        `${paquete}X${n}${mayus(u)}`,
        `${paquete}PK ${forma}`,
        `${paquete}/${forma}`,
    ])
}

const junta = (...partes: string[]) => partes.filter(Boolean).join(' ').replace(/\s+/g, ' ')

const corta = (texto: string, azar: Azar) =>
    mayus(texto)
        .split(' ')
        .map((p) => (CORTAS[p] ? azar.elige(CORTAS[p]) : p))
        .filter((p) => !['DE', 'EN', 'PARA'].includes(p))
        .join(' ')

function dedazo(texto: string, azar: Azar) {
    const letras = [...texto].map((l, i) => [l, i] as const).filter(([l]) => /[A-Z]/.test(l))
    const [, en] = azar.elige(letras.slice(1))
    return azar.numero() < 0.5
        ? texto.slice(0, en) + texto.slice(en + 1)
        : texto.slice(0, en) + texto[en] + texto.slice(en)
}

/**
 * igual: trae todo lo que identifica al producto. corto: abreviado. pobre: le falta o le sobra algo
 * y lo seguro es no unirlo solo.
 */
export type Clase = 'igual' | 'corto' | 'pobre'
export interface Nombre {
    texto: string
    clase: Clase
}

/** Marcas que venden varias clases de producto: sin el tipo, el nombre no dice cuál es. */
const tiposPorMarca = new Map<string, Set<string>>()
for (const { marca, tipo } of PRODUCTOS)
    tiposPorMarca.set(marca, (tiposPorMarca.get(marca) ?? new Set()).add(tipo))

export function nombresDe(p: Producto, azar: Azar): Nombre[] {
    const [tipo, marca, variedad] = [p.tipo, p.marca, p.variedad].map(mayus)
    const tam = () => tamaño(p.tam, azar)
    if (p.granel)
        return [
            { texto: tipo, clase: 'igual' },
            { texto: `${tipo} KG`, clase: 'igual' },
            { texto: p.tipo, clase: 'igual' },
            { texto: corta(p.tipo, azar), clase: 'corto' },
            { texto: dedazo(tipo, azar), clase: 'pobre' },
        ]
    const solo = tiposPorMarca.get(p.marca)!.size === 1
    return [
        { texto: junta(tipo, marca, variedad, tam()), clase: 'igual' },
        { texto: junta(marca, tipo, variedad, tam()), clase: 'igual' },
        { texto: `${corta(junta(p.tipo, p.marca, p.variedad), azar)} ${tam()}`, clase: 'corto' },
        solo
            ? { texto: junta(marca, variedad, tam()), clase: 'igual' }
            : { texto: junta(p.tipo, p.marca, p.variedad, tam()), clase: 'igual' },
        azar.numero() < 0.5
            ? { texto: `${dedazo(junta(tipo, marca, variedad), azar)} ${tam()}`, clase: 'pobre' }
            : { texto: junta(tipo, marca, variedad), clase: 'pobre' },
    ]
}
