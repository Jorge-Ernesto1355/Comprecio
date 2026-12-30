'use client'

import { useMutation } from '@tanstack/react-query'
import { MapPin, Navigation } from 'lucide-react'
import { directions, loadStores, nearest, readableDistance, whereAmI } from '@/src/lib/stores'
import { Screen } from '../_home/screen'
import { heading } from '../_home/ui'
import { Button } from '../_ui/button'
import { Card } from '../_ui/card'
import { Alert } from '../_ui/alert'
import { Empty } from '../_ui/empty'

const small = 'text-[0.9375rem]'

/** El navegador responde 1 cuando la persona no dio permiso. */
const denied = (error: unknown) => (error as { code?: number } | null)?.code === 1

export function StoresScreen() {
    const search = useMutation({
        mutationFn: async () => {
            const [here, file] = await Promise.all([whereAmI(), loadStores()])
            return nearest(file, here)
        },
        // Sin permiso o sin conexión no sirve repetir solo.
        retry: false,
        networkMode: 'always',
    })
    const found = search.data

    return (
        <Screen title="Tiendas cerca">
            {!found && (
                <Empty
                    className="mt-auto"
                    icon={<MapPin />}
                    title={<h2 className={heading}>Encuentra el súper más cercano</h2>}
                >
                    <p className="text-muted">
                        Tu ubicación se usa solo en este teléfono. No la guardamos ni la enviamos.
                    </p>
                    {search.isError && (
                        <Alert variant="error">
                            {denied(search.error)
                                ? 'No diste permiso para ver tu ubicación. Actívalo en los ajustes de tu navegador e intenta otra vez.'
                                : 'No pudimos encontrar tu ubicación o cargar las tiendas. Intenta otra vez.'}
                        </Alert>
                    )}
                    <Button
                        disabled={search.isPending}
                        onClick={() => search.mutate()}
                        className="w-full"
                    >
                        {search.isPending ? 'Buscando…' : 'Usar mi ubicación'}
                    </Button>
                </Empty>
            )}
            {found?.length === 0 && (
                <Alert>No conocemos tiendas a menos de 30 km de donde estás.</Alert>
            )}
            {!!found?.length && (
                <>
                    <div role="status">
                        <h2 className={heading}>La más cercana de cada tienda</h2>
                        <p className={`${small} mt-1 text-muted`}>Distancia en línea recta</p>
                    </div>
                    <ul className="stagger flex flex-col gap-2">
                        {found.map(({ store, at, km }) => (
                            <Card
                                key={store}
                                className="flex flex-wrap items-center justify-between gap-3 p-4"
                                render={<li />}
                            >
                                <span className="min-w-0 leading-snug">
                                    <span className="block text-lg font-semibold">{store}</span>{' '}
                                    <span className="block text-muted">
                                        a {readableDistance(km)}
                                    </span>
                                </span>
                                <Button
                                    variant="outline"
                                    render={
                                        <a
                                            href={directions(at)}
                                            target="_blank"
                                            rel="noreferrer"
                                            aria-label={`Cómo llegar a ${store}`}
                                        />
                                    }
                                >
                                    <Navigation aria-hidden className="size-5 shrink-0" />
                                    Cómo llegar
                                </Button>
                            </Card>
                        ))}
                    </ul>
                </>
            )}
            <p className={`${small} leading-snug text-muted`}>
                Pueden faltar tiendas o haber alguna que ya cerró. Datos de{' '}
                <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4"
                >
                    © colaboradores de OpenStreetMap
                </a>
                .
            </p>
        </Screen>
    )
}
