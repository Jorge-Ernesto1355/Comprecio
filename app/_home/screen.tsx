'use client'

import type { UseQueryResult } from '@tanstack/react-query'
import Link from 'next/link'
import { ServiceError } from '../_error/service-error'
import { BackHeader, headerTitle } from './back-header'
import { SLOW, useFailed, useSlow } from './ui'
import { Button } from '../_ui/button'
import { Skeleton } from '../_ui/skeleton'

/** El marco de una pantalla interior. */
export function Screen({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <>
            <BackHeader>
                <h1 className={headerTitle}>{title}</h1>
            </BackHeader>
            <main className="flex flex-1 flex-col bg-[#f8faf9] text-base leading-normal break-words">
                <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-5 pt-5">
                    {children}
                </div>
            </main>
        </>
    )
}

/** Lo que se ve mientras una consulta carga o si falla. */
export function Waiting({ query }: { query: UseQueryResult }) {
    const failed = useFailed(query)
    const slow = useSlow(!query.data && !failed)
    if (failed)
        return (
            <ServiceError
                scene="server"
                title="No pudimos conectar con Comprecio"
                onRetry={() => query.refetch({ cancelRefetch: false })}
                autoRetry
                busy={query.isFetching}
                secondary={
                    <Button variant="link" render={<Link href="/" />}>
                        Volver al inicio
                    </Button>
                }
            >
                <p>Revisa tu conexión.</p>
            </ServiceError>
        )
    return (
        <div role="status" className="flex flex-col gap-3">
            <span className={slow ? '' : 'sr-only'}>{slow ? SLOW : 'Cargando…'}</span>
            {[0, 1, 2, 3].map((row) => (
                <Skeleton key={row} className="h-16 w-full" />
            ))}
        </div>
    )
}
