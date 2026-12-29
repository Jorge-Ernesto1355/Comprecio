import { describe, expect, it } from 'vitest'
import { suggestNames } from '@/src/lib/tickets/suggest'
import expected from './expected.json'

/** Nombre dañado y lo que debe proponerse primero. */
const damaged: [string, string][] = [
    // Letra perdida al inicio.
    ['EPINO', 'PEPINO'],
    ['CHE', 'LECHE'],
    ['RROZ', 'ARROZ'],
    ['ZUCAR', 'AZUCAR'],
    ['LATANO', 'PLATANO'],
    ['GUA', 'AGUA'],
    ['APA', 'PAPA'],
    ['HILE', 'CHILE'],
    ['URRITOS', 'BURRITOS'],
    ['HURRITOS', 'CHURRITOS'],
    ['EBOLLA', 'CEBOLLA'],
    ['ANZANA', 'MANZANA'],
    ['ITOMATE', 'JITOMATE'],
    ['ETERGENTE', 'DETERGENTE'],
    ['HOCOLATE', 'CHOCOLATE'],
    ['OGURT', 'YOGURT'],
    ['ORTILLA', 'TORTILLA'],
    ['AYONESA', 'MAYONESA'],
    // En medio.
    ['PEINO', 'PEPINO'],
    ['LECE', 'LECHE'],
    ['MANZNA', 'MANZANA'],
    ['CEBLLA', 'CEBOLLA'],
    ['ZANAHRIA', 'ZANAHORIA'],
    ['SALCHCHA', 'SALCHICHA'],
    ['FRIJL', 'FRIJOL'],
    // Al final.
    ['PEPIN', 'PEPINO'],
    ['TORTILL', 'TORTILLA'],
    ['AGUACAT', 'AGUACATE'],
    // Letra cambiada o de más.
    ['PEPIMO', 'PEPINO'],
    ['GALLEYA', 'GALLETA'],
    ['REFRESC0', 'REFRESCO'],
    ['JITOMAATE', 'JITOMATE'],
    // Confusiones de lectura.
    ['L1M0N', 'LIMON'],
    ['L3CHE', 'LECHE'],
    ['0REO', 'OREO'],
    ['8IMBO', 'BIMBO'],
    ['PEP1NO', 'PEPINO'],
    ['CEB0LLA', 'CEBOLLA'],
    ['A5PIRINA', 'ASPIRINA'],
    ['JARNON', 'JAMON'],
    ['CARNPBELL', 'CAMPBELL'],
    ['PAPEI', 'PAPEL'],
    // Plural.
    ['ALLETAS', 'GALLETAS'],
]

/** Bien escritos, abreviados o desconocidos: no se toca nada. */
const untouched = [
    ...['PAN', 'SAL', 'TE', 'AJO', 'RES', 'COCA', 'LIMA', 'LIMON', 'PERA', 'PASTA', 'COL', 'UVA'],
    ...['PAPA', 'PAPAS', 'JITOMATES', 'FRIJOLES', 'LIMONES', 'MELON', 'PATE', 'PIPA', 'GEL', 'RON'],
    ...['COCO', 'MANI', 'MORA', 'HABA', 'NATA', 'MASA', 'ROMA', 'ROSA', 'SOSA', 'TAZA', 'VELA'],
    ...['YERBABUENA', 'KIWI 1KG', 'QUESO PANELA 400G', 'LECHE LALA 1L', 'ATUN DOLORES 140G'],
    ...['SHAMP SEDAL 620ML', 'DETERG ARIEL 1KG', 'PAPEL HIG PETALO 4PZ', 'YOG ALPURA 1L'],
    ...['CERV MODELO 355ML', 'GALL MARIAS GAMESA', 'JAB ZOTE 400GR', 'CHOC ABUELITA', 'DESC LALA'],
    ...['SERV PETALO 500', 'MAYO MCCORMICK', 'SALCH FUD PAVO', 'JAM PIERNA FUD', 'REFRESCO PEPSI'],
    // Marcas o códigos que no conoce y no se parecen a nada.
    ...['XKQZ', 'ZUBLIN', 'KWIK', 'VOLKSWAGEN', 'QWERTY', 'BRAXTON', 'FJORD', 'XYZ 12'],
    // Tamaños, cantidades y códigos.
    ...['1L', '40GR', '1/900gr', '20/25PZ', '128.8GR', '7501055300846', 'A12B', '2X1'],
]

describe('sugerencias de nombre', () => {
    it.each(damaged)('%s -> %s', (read, wanted) => {
        expect(suggestNames(read)[0]).toBe(wanted)
    })

    it('no toca lo que está bien ni inventa', () => {
        expect(untouched.filter((name) => suggestNames(name).length)).toEqual([])
    })

    it('en los tickets reales solo propone reparar lo que el papel cortó', () => {
        const names = Object.values(expected).flatMap((t) => t.items.map((i) => i[0] as string))
        const offered = names.flatMap((name) =>
            suggestNames(name).map((other) => `${name} -> ${other}`),
        )
        expect(offered).toEqual([
            'TANA KIUBO RE-MIX EXTREMO 1/38GR -> BOTANA KIUBO RE-MIX EXTREMO 1/38GR',
            'URRITOS DE MAIZ BLANCAS 1/40gr -> BURRITOS DE MAIZ BLANCAS 1/40gr',
            'URRITOS DE MAIZ BLANCAS 1/40gr -> CHURRITOS DE MAIZ BLANCAS 1/40gr',
            'ZUCAR LA YARDITA 1/900gr -> AZUCAR LA YARDITA 1/900gr',
            'LATANO 1/1kg -> PLATANO 1/1kg',
            'RROZ PAISA BOLSA 1/1000gr -> ARROZ PAISA BOLSA 1/1000gr',
            'EPINO 1/1kg -> PEPINO 1/1kg',
            'HILE EN POLVO TAJIN 1/142gr -> CHILE EN POLVO TAJIN 1/142gr',
            'HURRITOS DE MAIZ BLANCAS 1/40gr -> CHURRITOS DE MAIZ BLANCAS 1/40gr',
            'GUA PURIFICADA CIEL 1/1000ml -> AGUA PURIFICADA CIEL 1/1000ml',
            'APA RUSSET 1/1kg -> PAPA RUSSET 1/1kg',
        ])
    })

    it('conserva el resto del nombre', () => {
        expect(suggestNames('EPINO 1KG')).toEqual(['PEPINO 1KG'])
        expect(suggestNames('CHE LALA 1L')).toEqual(['LECHE LALA 1L'])
        expect(suggestNames('Epino  (1/1kg)')).toEqual(['Pepino  (1/1kg)'])
    })

    it('con empate no sugiere', () => {
        // CANELA y PANELA quedan igual de cerca.
        expect(suggestNames('ANELA')).toEqual([])
    })

    it('usa los nombres que la persona ya corrigió en la tienda', () => {
        expect(suggestNames('HOCHATA', ['Horchata Doña Mela'])).toEqual(['HORCHATA'])
        expect(suggestNames('HOCHATA')).toEqual([])
    })

    it('60 nombres distintos se calculan sin que se note', () => {
        const names = Array.from({ length: 60 }, (_, i) => {
            const tail = String.fromCharCode(65 + (i % 26), 65 + Math.floor(i / 26))
            return `EPIN${tail} GALET${tail} MANZN${tail} 1KG`
        })
        const start = performance.now()
        names.forEach((name) => suggestNames(name))
        const ms = performance.now() - start
        console.log(`sugerencias de 60 productos (180 palabras sin caché): ${ms.toFixed(0)} ms`)
        expect(ms).toBeLessThan(1000)
    })
})
