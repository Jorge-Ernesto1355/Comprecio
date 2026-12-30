/**
 * Lo que se sabe del ticket de una cadena. Para agregar una: un archivo en `cadenas/` y
 * `npm run cadenas`. El lector no se toca.
 */
export interface StoreProfile {
    /** Como se guarda y se muestra. */
    name: string
    /** El nombre comercial, en mayúsculas y sin acentos. */
    brand: RegExp
    company?: {
        name?: RegExp
        /** Solo si se confirmó en un ticket o en una fuente oficial (docs/fuentes.md). */
        rfc?: string
        /**
         * La razón social basta para saber qué tienda es. Sin esto solo se pregunta: una empresa
         * puede operar varias marcas, y el RFC nunca dice la sucursal.
         */
        single?: true
    }
    /** Cuántos tickets reales respaldan `layout`. Con 0 está sin verificar: lector genérico. */
    verified: number
    layout?: Layout
}

/** Cómo viene impreso. Solo se escribe viendo tickets reales. */
export interface Layout {
    /** El renglón que abre la lista. */
    header: RegExp
    /** El renglón que la cierra. */
    end: RegExp
    /** Renglones que van entre los productos y no son uno. */
    ignore?: RegExp
    /** El nombre va solo en su renglón, y los números en el de abajo. */
    nameAbove?: true
    /** La cantidad o el peso abre el renglón, o va pegada al precio (antes hay un código). */
    quantity: 'first' | 'beforePrice'
    /** Con tres importes son: precio normal, precio de oferta e importe. */
    offerColumns?: true
    /** Palabras cortadas o abreviadas por esta cadena: se dan por bien leídas. */
    abbreviations?: string
}
