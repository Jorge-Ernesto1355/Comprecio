'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { LayoutGrid, ListChecks, MapPin } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react'
import { getHome } from '@/src/lib/api'
import { syncTickets, ticketStatus } from '@/src/lib/tickets/sync'
import { ServiceError } from '../_error/service-error'
import { Words } from '../_fx/words'
import { Banner, Header } from './chrome'
import { CityPicker } from './city'
import { ProductSearch, type SearchHandle } from './search'
import { CheapestIn, HowItWorks, Month, MostBought, Popular } from './summary'
import { SLOW, useFailed, useSlow } from './ui'
import { Button } from '../_ui/button'
import { Skeleton } from '../_ui/skeleton'

function subscribe(change: () => void) {
    window.addEventListener('online', change)
    window.addEventListener('offline', change)
    return () => {
        window.removeEventListener('online', change)
        window.removeEventListener('offline', change)
    }
}

export function HomeScreen() {
    const client = useQueryClient()
    const home = useQuery({
        queryKey: ['home'],
        queryFn: ({ signal }) => getHome(signal),
        refetchOnMount: 'always',
        // La app abierta de un día para otro se pone al corriente, también de mes.
        refetchOnWindowFocus: true,
    })
    const local = useQuery({ queryKey: ['local'], queryFn: ticketStatus, staleTime: 0 })
    const online = useSyncExternalStore(
        subscribe,
        () => navigator.onLine,
        () => true,
    )
    const search = useRef<SearchHandle>(null)

    const sync = useCallback(
        () =>
            syncTickets().then((uploaded) => {
                void client.invalidateQueries(uploaded ? undefined : { queryKey: ['local'] })
            }),
        [client],
    )

    // Lo pendiente se sube al abrir y al volver la conexión.
    useEffect(() => {
        const reconnect = () => {
            void client.invalidateQueries()
            void sync()
        }
        void sync()
        window.addEventListener('online', reconnect)
        return () => window.removeEventListener('online', reconnect)
    }, [client, sync])

    const data = home.data
    const tickets = local.data
    // El aviso no desaparece mientras se reintenta.
    const failed = useFailed(home)
    const loading = !data && !failed
    const slow = useSlow(loading)
    const notices = [
        data && home.isError && 'No pudimos actualizar. Ves la última información que teníamos.',
        !!tickets?.pending &&
            `${
                tickets.pending === 1
                    ? 'Tienes 1 ticket que todavía no se suma.'
                    : `Tienes ${tickets.pending} tickets que todavía no se suman.`
            } Lo intentaremos otra vez cuando haya conexión.`,
        !!tickets?.rejected &&
            (tickets.rejected === 1
                ? 'No pudimos sumar 1 ticket. Sigue guardado en tu teléfono.'
                : `No pudimos sumar ${tickets.rejected} tickets. Siguen guardados en tu teléfono.`),
    ].filter((notice): notice is string => !!notice)
    const first = tickets?.total === 0
    // Los pasos se quedan hasta que haya algún ticket, en el teléfono o en el servidor.
    const hasTickets =
        !!tickets?.total || !!data?.firstMonth || !!data?.month.tickets || !!data?.mostBought.length

    // Al recuperarse también se sube lo que quedó pendiente.
    async function recover() {
        const result = await home.refetch({ cancelRefetch: false })
        if (result.data) void sync()
    }

    if (failed)
        return (
            <>
                <Header notices={notices} />
                <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-5 text-base leading-normal break-words">
                    <ServiceError
                        scene="server"
                        title={online ? 'No pudimos conectar con Comprecio' : 'No tienes internet'}
                        onRetry={recover}
                        autoRetry
                        busy={home.isFetching}
                        secondary={
                            <Button
                                variant="link"
                                render={<a href="/tickets/escanear" data-sound />}
                            >
                                Escanear ticket
                            </Button>
                        }
                    >
                        {!online && <p>Revisa tu wifi o tus datos.</p>}
                        <p>Tus tickets siguen guardados en este teléfono.</p>
                    </ServiceError>
                </main>
            </>
        )

    return (
        <>
            <Header notices={notices} />
            <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-7 px-4 pt-5 text-base leading-normal break-words">
                <div className="flex flex-col gap-3">
                    <ProductSearch ref={search} />
                    <CityPicker />
                </div>
                <div>
                    <h1 className="text-[length:clamp(1.625rem,7vw,1.75rem)] leading-tight font-bold tracking-tight text-balance">
                        <Words text="Ahorra en cada ticket del súper" />
                    </h1>
                    <p className="mt-1.5 text-[0.9375rem] leading-snug text-muted">
                        Compara precios, escanea tickets y descubre dónde te conviene comprar
                    </p>
                    {/* Aquí y no arriba: a media pantalla ya los alcanza el pulgar. */}
                    <nav aria-label="Explorar" className="mt-4 flex flex-wrap gap-2">
                        <Button
                            variant="outline"
                            className="flex-auto"
                            render={<Link href="/canasta" />}
                        >
                            <ListChecks aria-hidden className="size-5 shrink-0" />
                            Mi lista
                        </Button>
                        <Button
                            variant="outline"
                            className="flex-auto"
                            render={<Link href="/categorias" />}
                        >
                            <LayoutGrid aria-hidden className="size-5 shrink-0" />
                            Categorías
                        </Button>
                        <Button
                            variant="outline"
                            className="flex-auto"
                            render={<Link href="/tiendas" />}
                        >
                            <MapPin aria-hidden className="size-5 shrink-0" />
                            Tiendas cerca
                        </Button>
                    </nav>
                </div>
                {/* La invitación es solo para quien aún no sube su primer ticket. */}
                {!hasTickets && (tickets ? <Banner /> : <Skeleton className="h-56 w-full" />)}

                {loading && (
                    <p role="status" className={slow ? '-mb-4' : 'sr-only'}>
                        {slow ? SLOW : 'Cargando tu información…'}
                    </p>
                )}
                <Month home={data} first={first} />
                {hasTickets && <Popular />}
                {first && !hasTickets && <HowItWorks />}
                <MostBought
                    items={data?.mostBought}
                    onFind={(term) => search.current?.find(term)}
                />
                <CheapestIn items={data?.cheapestIn} />

                <p className="text-[0.9375rem] leading-snug text-muted">
                    La foto de tu ticket no sale de tu teléfono. Solo compartimos la tienda, su
                    ciudad, la fecha, los productos y sus precios, sin tu nombre.
                </p>
            </main>
        </>
    )
}
