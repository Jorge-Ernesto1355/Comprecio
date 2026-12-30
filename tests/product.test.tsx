import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProductScreen } from '@/app/productos/[id]/product'

/** Fecha de hace `days` días. */
const ago = (days: number) => {
    const day = new Date()
    day.setDate(day.getDate() - days)
    return new Intl.DateTimeFormat('en-CA').format(day)
}
const entry = (store: string, price: number, days = 1) => ({ store, price, date: ago(days) })

function serve(prices: unknown[], status = () => 200, similar: unknown[] = [], extra = {}) {
    const fetch = vi.fn(async (url: string) => {
        expect(url).toMatch(/\/products\/p1\/prices$/)
        return new Response(
            JSON.stringify({
                data: { id: 'p1', name: 'LECHE ENTERA 1L', prices, similar, ...extra },
            }),
            { status: status() },
        )
    })
    vi.stubGlobal('fetch', fetch)
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
        <QueryClientProvider client={client}>
            <ProductScreen id="p1" />
        </QueryClientProvider>,
    )
    return { fetch, user: userEvent.setup() }
}

const featured = (name: string) => screen.findByRole('region', { name })
const stores = () =>
    within(screen.getByRole('list'))
        .getAllByRole('listitem')
        .map((row) => row.textContent!.replace(/^El más barato/, '').split('$')[0])

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
})

describe('página de producto', () => {
    it('compara por litro y dice la condición de la oferta', async () => {
        serve(
            [{ ...entry('Ley', 18), offer: true, promo: '2x1' }, entry('Soriana', 24)],
            undefined,
            [],
            { content: { amount: 0.6, unit: 'litro' } },
        )
        const best = await featured('El más barato')
        expect(best).toHaveTextContent('$30.00 por litro')
        expect(best).toHaveTextContent('Es precio de oferta: 2x1')
        expect(screen.getByText('$40.00 por litro')).toBeInTheDocument()
    })
    it('aclara cuando hay un precio más bajo pero viejo', async () => {
        serve([entry('Ley', 18, 94), entry('Soriana', 24)])
        expect(await featured('El más barato')).toHaveTextContent('Hay uno más bajo')
    })
    it('una condición desconocida no deja sin precios', async () => {
        serve([{ ...entry('Ley', 18), offer: true, promo: 'nueva' }])
        expect(await featured('Precio')).toHaveTextContent(/Es precio de oferta(?!:)/)
    })

    // Como llega del servidor: de barato a caro.
    const list = [
        entry('Ley', 20, 5),
        entry('Ávila', 22, 2),
        entry('Soriana', 22, 9),
        entry('Coppel', 25.5, 1),
    ]

    it('dice en cuántas tiendas está, cuál es la más barata y cuánto se ahorra', async () => {
        serve(list)
        const card = await featured('El más barato')
        expect(card).toHaveTextContent('Ley')
        expect(card).toHaveTextContent('$20.00')
        expect(card).toHaveTextContent('Ahorras $5.50 contra la tienda más cara')
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Leche entera 1L')
        expect(screen.getByText('Lo encontramos en 4 tiendas')).toBeInTheDocument()
        expect(screen.getByText('$5.50 más')).toBeInTheDocument()
        expect(screen.getAllByText('$2.00 más')).toHaveLength(2)
        expect(document.title).toBe('Leche entera 1L · Comprecio')
        for (const link of screen.getAllByRole('link', { name: 'Volver al inicio' }))
            expect(link).toHaveAttribute('href', '/')
    })

    it('ordena de tres maneras, y en empates respeta como llegaron', async () => {
        const { user } = serve(list)
        await featured('El más barato')
        expect(screen.getByRole('radio', { name: 'Menor precio' })).toBeChecked()
        expect(stores()).toEqual(['Ley', 'Ávila', 'Soriana', 'Coppel'])
        await user.click(screen.getByRole('radio', { name: 'Mayor precio' }))
        expect(stores()).toEqual(['Coppel', 'Ávila', 'Soriana', 'Ley'])
        expect(screen.getByText('Ordenado por mayor precio')).toBeInTheDocument()
        await user.click(screen.getByRole('radio', { name: 'Más reciente' }))
        expect(stores()).toEqual(['Coppel', 'Ávila', 'Ley', 'Soriana'])
        await user.keyboard('{ArrowRight}')
        expect(screen.getByRole('radio', { name: 'Menor precio' })).toBeChecked()
    })

    it('un precio de más de 60 días no gana y se avisa en su renglón', async () => {
        serve([entry('Vieja', 10, 61), entry('Ley', 20, 60), entry('Ávila', 24, 3)])
        const card = await featured('El más barato')
        expect(card).toHaveTextContent('Ley')
        expect(card).toHaveTextContent('Ahorras $4.00')
        expect(card).not.toHaveTextContent('Puede haber cambiado')
        expect(
            screen.getByText('Precio de hace 61 días. Puede haber cambiado.'),
        ).toBeInTheDocument()
        expect(screen.getByText('$10.00 menos')).toBeInTheDocument()
    })

    it('si todos son viejos lo dice y compara entre ellos', async () => {
        serve([entry('Ley', 20, 90), entry('Ávila', 23, 200)])
        const card = await featured('El más barato que conocemos')
        expect(card).toHaveTextContent('Ahorras $3.00')
        expect(card).toHaveTextContent('Precio de hace 90 días. Puede haber cambiado.')
    })

    it.each([
        [['Ley', 'Ávila'], 'Cuesta lo mismo en Ley y Ávila'],
        [['Ley', 'Ávila', 'Soriana'], 'Cuesta lo mismo en 3 tiendas'],
    ])('en un empate no nombra a una sola: %s', async (names, phrase) => {
        serve(names.map((name) => entry(name, 20)))
        const card = await featured('El más barato')
        expect(card).toHaveTextContent(phrase)
        expect(card).not.toHaveTextContent('Ahorras')
    })

    it('con una sola tienda no hay orden ni ahorro e invita a escanear', async () => {
        serve([entry('Ley', 20)])
        await featured('Precio')
        expect(screen.queryByText('Puede ser el mismo producto')).not.toBeInTheDocument()
        expect(screen.getByText('Lo encontramos en 1 tienda')).toBeInTheDocument()
        expect(screen.getByText(/Solo tenemos el precio de una tienda\./)).toBeInTheDocument()
        expect(screen.queryByRole('radio')).not.toBeInTheDocument()
        expect(screen.queryByText('El más barato')).not.toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Escanear ticket' })).toHaveAttribute(
            'href',
            '/tickets/escanear',
        )
    })

    it('sugiere los parecidos con su enlace, sin meter sus precios en la comparación', async () => {
        serve([entry('Ley', 20), entry('Ávila', 22)], () => 200, [
            { id: 'p 2', name: 'LALA ENTERA 1L', ...entry('Coppel', 5, 90) },
        ])
        const card = await featured('El más barato')
        expect(card).toHaveTextContent('Ahorras $2.00')
        expect(screen.getByText('Lo encontramos en 2 tiendas')).toBeInTheDocument()
        const others = screen.getByRole('region', { name: 'Puede ser el mismo producto' })
        expect(others).toHaveTextContent(
            'En otras tiendas se llama distinto. Revisa que sea igual.',
        )
        const link = within(others).getByRole('link')
        expect(link).toHaveAttribute('href', '/productos/p%202')
        expect(link).toHaveTextContent('Lala entera 1L')
        expect(link).toHaveTextContent('Coppel')
        expect(link).toHaveTextContent('$5.00')
        expect(link).toHaveTextContent('Precio de hace 90 días. Puede haber cambiado.')
    })

    it('sin tiendas lo dice y ofrece escanear', async () => {
        serve([])
        expect(await screen.findByText(/Todavía no hay precios/)).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Escanear ticket' })).toBeInTheDocument()
    })

    it('si el producto no existe lo dice, sin reintentar solo', async () => {
        const { fetch } = serve([], () => 404)
        expect(await screen.findByRole('alert')).toHaveTextContent('No encontramos este producto.')
        expect(screen.queryByText(/intento automático/)).not.toBeInTheDocument()
        expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Buscar otro'])
        expect(fetch).toHaveBeenCalledTimes(1)
    })

    it('si fallan los precios se pueden volver a pedir', async () => {
        let status = 500
        const { user } = serve([], () => status)
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'No pudimos conectar con Comprecio',
        )
        expect(await screen.findByText(/Nuevo intento automático/)).toBeInTheDocument()
        status = 200
        await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }))
        expect(await screen.findByText(/Todavía no hay precios/)).toBeInTheDocument()
    })
})
