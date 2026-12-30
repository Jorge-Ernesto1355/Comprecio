/** Qué tienda es, con varias señales: nombre, razón social y RFC. Ante la duda, se pregunta. */
import { distance } from '../learning'
import { PROFILES } from './index'
import type { StoreProfile } from './profile'

export interface Identity {
    profile: StoreProfile | null
    /** Las que podrían ser, cuando las señales no alcanzan o se contradicen. */
    maybe: string[]
}

/** En la fecha del RFC, una O, I o L es un número mal leído. */
const RFC = /(?<![A-Z&Ñ])([A-Z&Ñ]{3})[ -]?([\dOIL]{6})[ -]?([A-Z0-9]{3})(?![A-Z0-9])/g

/** Los RFC de empresa del encabezado; los de persona (4 letras) nunca se leen. */
export const companyRfcs = (lines: string[]) =>
    lines.flatMap((line) =>
        [...line.matchAll(RFC)].map(
            ([, name, date, end]) => name + date.replace(/O/g, '0').replace(/[IL]/g, '1') + end,
        ),
    )

/** `lines` en mayúsculas y sin acentos. */
export function identify(lines: string[], profiles = PROFILES): Identity {
    const rfcs = companyRfcs(lines)
    // Una letra mal leída en el RFC no lo vuelve otro.
    const hasRfc = ({ company }: StoreProfile) =>
        !!company?.rfc && rfcs.some((rfc) => distance(rfc, company.rfc!) <= 1)
    const named = lines.flatMap((line) => profiles.filter(({ brand }) => brand.test(line)))
    const byCompany = profiles.filter(
        (one) => hasRfc(one) || lines.some((line) => one.company?.name?.test(line)),
    )

    const [first] = named
    if (first) {
        // El nombre dice una y el RFC es de otra empresa: no se adivina.
        const others = byCompany.filter((one) => one.company!.rfc !== first.company?.rfc)
        if (first.company?.rfc && others.length && !hasRfc(first))
            return { profile: null, maybe: [first, ...others].map(({ name }) => name) }
        return { profile: first, maybe: [] }
    }
    const single = byCompany.find(({ company }) => company!.single)
    if (single) return { profile: single, maybe: [] }
    return { profile: null, maybe: byCompany.map(({ name }) => name) }
}
