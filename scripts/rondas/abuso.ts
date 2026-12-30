/**
 * Abuso, permisos y concurrencia contra la API local de pruebas. Usa los mismos teléfonos
 * ficticios de las rondas (los quita `rondas:quitar`).
 *
 *   npx tsx scripts/rondas/abuso.ts
 */
import { connect } from 'node:net'
import { API, ipDe as redDe, tokenDe } from './correr'

/** Red propia, y distinta en cada corrida. */
const red = 100 + (Date.now() % 150)
const ipDe = (usuario: number) => redDe(usuario, red)

const marca = Date.now().toString(36)
let n = 0
const HOY = new Date().toISOString().slice(0, 10)
const antes = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString().slice(0, 10)

const item = (name: string, precio: number, mas = {}) => ({
    name,
    quantity: 1,
    unitPrice: precio,
    regularPrice: null,
    total: precio,
    needsReview: false,
    ...mas,
})
const ticket = (store: string, items: object[], mas = {}) => ({
    clientId: `ab-${marca}-${n++}`,
    store,
    date: HOY,
    savedAt: new Date().toISOString(),
    total: null,
    items,
    ...mas,
})
const pide = async (ruta: string, usuario: number | null, init: RequestInit = {}, ip?: string) => {
    const r = await fetch(`${API}${ruta}`, {
        ...init,
        headers: {
            'content-type': 'application/json',
            'x-forwarded-for': ip ?? ipDe(usuario ?? 200),
            ...(usuario === null ? {} : { 'x-device-token': tokenDe(usuario) }),
        },
    })
    return { status: r.status, cuerpo: await r.json().catch(() => null) }
}
const manda = (usuario: number | null, cuerpo: unknown, ip?: string) =>
    pide('/tickets', usuario, { method: 'POST', body: JSON.stringify(cuerpo) }, ip)
const mios = async (usuario: number) =>
    (await pide('/tickets', usuario)).cuerpo.data.filter((t: { clientId: string }) =>
        t.clientId.startsWith(`ab-${marca}`),
    )
const busca = async (q: string) =>
    (await pide(`/products/search?q=${encodeURIComponent(q)}`, null)).cuerpo.data as {
        id: string
        best: { price: number } | null
    }[]
/** Palabra que no usa ningún otro producto. */
const nombre = (letra: string) =>
    `ZUMO ${letra}${marca.toUpperCase().replace(/\d/g, (d) => 'QWRTPSDFGH'[Number(d)])} 500ML`

const filas: { caso: string; esperado: string; resultado: string; bien: boolean }[] = []
const anota = (caso: string, esperado: string, resultado: unknown, bien: boolean) =>
    filas.push({ caso, esperado, resultado: String(resultado), bien })

// K. Concurrencia y todo o nada
{
    const igual = ticket('Ley', [item(nombre('A'), 20)])
    const r = await Promise.all(Array.from({ length: 20 }, () => manda(1, igual)))
    const cuenta = (await mios(1)).length
    anota(
        '20 envíos iguales a la vez',
        '1 ticket',
        `${cuenta} ticket, estados ${[...new Set(r.map((x) => x.status))]}`,
        cuenta === 1 && r.every((x) => x.status < 300),
    )
}
{
    const nombres = Array.from({ length: 12 }, (_, i) => nombre(`B${'ABCDEFGHIJKL'[i]}`))
    const r = await Promise.all(
        Array.from({ length: 40 }, (_, i) =>
            // Cada uno en otro orden: sin cuidado, dos tickets se bloquean entre sí.
            manda(
                i + 2,
                ticket(
                    'Soriana',
                    nombres
                        .toSorted(
                            (a, b) =>
                                ((a.length * i + a.charCodeAt(6) * (i + 1)) % 7) -
                                (b.charCodeAt(6) % 7),
                        )
                        .map((x) => item(x, 30)),
                ),
            ),
        ),
    )
    const mal = r.filter((x) => x.status !== 201).length
    anota('40 teléfonos a la vez, mismos productos', '40 guardados', `${40 - mal} guardados`, !mal)
}
{
    const items = Array.from({ length: 150 }, () => item(nombre('C'), 20)) as object[]
    items.push(item('', -5))
    const r = await manda(45, ticket('Ley', items))
    const cuenta = (await mios(45)).length
    anota(
        'Renglón 151 inválido',
        '400 y nada guardado',
        `${r.status}, ${cuenta} tickets`,
        r.status === 400 && cuenta === 0,
    )
}
{
    const cuerpo = JSON.stringify(ticket('Ley', [item(nombre('D'), 20)]))
    const { hostname, port, pathname } = new URL(API)
    await new Promise<void>((listo) => {
        const s = connect(Number(port), hostname, () => {
            s.write(
                `POST ${pathname}/tickets HTTP/1.1\r\nHost: ${hostname}\r\nContent-Type: application/json\r\nx-forwarded-for: ${ipDe(46)}\r\nx-device-token: ${tokenDe(46)}\r\nContent-Length: ${cuerpo.length}\r\n\r\n${cuerpo.slice(0, 60)}`,
            )
            setTimeout(() => (s.destroy(), listo()), 200)
        })
    })
    const trasCorte = (await mios(46)).length
    const r = await pide('/tickets', 46, { method: 'POST', body: cuerpo })
    anota(
        'Internet cortado a medio envío y reintento',
        '0 y luego 1',
        `${trasCorte} y luego ${(await mios(46)).length}`,
        trasCorte === 0 && r.status === 201,
    )
}
for (const [caso, cuerpo] of [
    ['JSON roto', '{"clientId":'],
    ['Cuerpo de 2 MB', JSON.stringify({ x: 'a'.repeat(2_000_000) })],
    ['Lista en vez de objeto', '[]'],
    ['Campo de más', JSON.stringify({ ...ticket('Ley', []), rol: 'ADMIN' })],
] as const) {
    const r = await pide('/tickets', 47, { method: 'POST', body: cuerpo })
    anota(caso, '4xx, nunca 5xx', r.status, r.status >= 400 && r.status < 500)
}

// J. Permisos
{
    const suyo = ticket('Ley', [item(nombre('E'), 20)])
    await manda(50, suyo)
    const borra = await pide(`/tickets/${suyo.clientId}`, 51, { method: 'DELETE' })
    const sigue = (await mios(50)).length === 1
    const ve = (await mios(51)).length
    anota(
        'Borrar o ver el ticket de otro con su id',
        'no puede',
        `borrado=${borra.cuerpo?.data?.deleted}, ve ${ve}`,
        sigue && ve === 0,
    )
    const sin = await Promise.all([
        pide('/tickets', null),
        pide('/home', null),
        manda(null, ticket('Ley', [item(nombre('E'), 20)])),
        pide(`/tickets/${suyo.clientId}`, null, { method: 'DELETE' }),
    ])
    anota(
        'Sin sesión',
        '401 en todo',
        sin.map((x) => x.status),
        sin.every((x) => x.status === 401),
    )
    const publico = JSON.stringify(await busca(nombre('E').slice(0, 12)))
    anota(
        'Lo público no dice quién compró',
        'sin token ni teléfono',
        publico.includes('device') ? 'filtra' : 'no lo dice',
        !/device|token|clientId/.test(publico),
    )
}
{
    const ip = `10.77.0.${red}`
    const r = await Promise.all(
        Array.from({ length: 40 }, () => manda(52, ticket('Ley', [item(nombre('F'), 20)]), ip)),
    )
    const pasan = r.filter((x) => x.status < 300).length
    anota(
        '40 tickets en un minuto desde una red',
        'pasan 30',
        `pasan ${pasan}, ${r.filter((x) => x.status === 429).length} frenados`,
        pasan === 30,
    )
}

// J. Precios mentirosos: tres honestos y uno o varios tramposos.
const precioDe = async (letra: string) => (await busca(nombre(letra)))[0]?.best?.price ?? null
const honestos = async (letra: string, desde: number) => {
    for (const [i, precio] of [20, 21, 20.5].entries())
        await manda(
            desde + i,
            ticket('Ley', [item(nombre(letra), precio)], { date: antes(3), total: 100 + i }),
        )
}
{
    await honestos('G', 60)
    for (let i = 0; i < 6; i++)
        await manda(63, ticket('Ley', [item(nombre('G'), 200)], { total: 500 + i }))
    const p = await precioDe('G')
    anota('Uno infla 10 veces, 6 tickets', 'cerca de $20', `$${p}`, p !== null && p < 25)
}
{
    await honestos('H', 64)
    for (let i = 0; i < 2; i++)
        await manda(67 + i, ticket('Ley', [item(nombre('H'), 2)], { total: 5 + i }))
    const p = await precioDe('H')
    anota('Dos cuentas ponen $2 en vez de $20', 'cerca de $20', `$${p}`, p !== null && p > 15)
}
{
    await honestos('I', 70)
    for (let i = 0; i < 5; i++)
        await manda(73 + i, ticket('Ley', [item(nombre('I'), 200)], { total: 700 + i }))
    const p = await precioDe('I')
    anota('Cinco cuentas coordinadas contra tres', 'cerca de $20', `$${p}`, p !== null && p < 25)
}
{
    await honestos('J', 80)
    await manda(83, ticket('Ley', [item(nombre('J'), 38)], { total: 38 }))
    const p = await precioDe('J')
    anota('Uno sube el precio a casi el doble', 'cerca de $20', `$${p}`, p !== null && p < 25)
}
{
    await manda(90, ticket('Ley', [item(nombre('K'), 25)], { date: antes(2) }))
    await manda(91, ticket('Ley', [item(nombre('K'), 18)], { date: antes(200) }))
    const p = await precioDe('K')
    anota('Ticket viejo que llega después', '$25', `$${p}`, p === 25)
    await manda(
        92,
        ticket('Ley', [item(nombre('K'), 26)], {
            date: '2031-12-30',
            savedAt: antes(1) + 'T18:00:00.000Z',
        }),
    )
    const [k] = await busca(nombre('K'))
    const { cuerpo } = await pide(`/products/${k.id}/prices`, null)
    const futura = cuerpo.data.prices.some((x: { date: string }) => x.date > HOY)
    anota(
        'Fecha del 2031',
        'nunca se publica',
        futura ? 'publicada' : 'cuenta el día en que se guardó',
        !futura,
    )
}

console.table(filas)
const fallan = filas.filter((f) => !f.bien)
console.log(`${filas.length - fallan.length} de ${filas.length} como se esperaba.`)
