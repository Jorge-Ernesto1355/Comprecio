/** Todo ticket de la colección se sigue leyendo bien: cada fallo corregido se queda aquí. */
import { describe, expect, it } from 'vitest'
import { currentModel, FIELDS, grade, load, SETS } from '@/scripts/coleccion'
import { parseBoxes } from '@/src/lib/tickets/parse'

const cases = SETS.flatMap((set) => load(set).map((one) => ({ set, ...one })))

describe('colección de referencia', () => {
    it.each(cases.filter(({ set }) => set === 'ajuste'))('$id se lee completo', (one) => {
        const score = grade(one)
        for (const field of FIELDS) {
            const { right, of } = score[field]
            // El margen cortado o la letra gastada pueden estropear un nombre; un número, nunca.
            expect(right, field).toBeGreaterThanOrEqual(field === 'producto' ? of * 0.8 : of)
        }
        expect(parseBoxes(one.boxes).ticket.totalMatches).toBe(true)
    })
    it.each(cases)('$id no trae datos personales', ({ boxes }) => {
        const text = boxes.map((box) => box.text).join('\n')
        expect(text).not.toMatch(/CAJER|CLIENTE|ATEND|SOCIO|HTTP|@|\b\d{10}\b/i)
        expect(text).not.toMatch(/^\W*\d{4,7} ?- ?[A-Z]{5,}/im)
        expect(text).not.toMatch(/\b[A-Z&]{4}\d{6}/)
    })
    it('si cambia el lector, primero se vuelve a correr la colección', () => {
        // ¿Falla? Vuelve a leer las fotos con la versión nueva (npm run cadenas:agregar),
        // compara con npm run cadenas:medir y solo entonces actualiza la versión.
        for (const { id, model } of cases) expect(model, id).toBe(currentModel())
    })
})
