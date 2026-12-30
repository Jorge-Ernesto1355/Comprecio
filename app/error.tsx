'use client'

import { ServiceError } from './_error/service-error'
import { Button } from './_ui/button'

export default function ErrorScreen({ retry }: { retry: () => void }) {
    return (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center p-4 text-base leading-normal md:max-w-3xl">
            <ServiceError
                scene="unexpected"
                title="Algo salió mal"
                onRetry={retry}
                secondary={
                    // Carga completa: limpia lo que haya quedado roto.
                    // eslint-disable-next-line @next/next/no-html-link-for-pages
                    <Button variant="link" render={<a href="/" />}>
                        Volver al inicio
                    </Button>
                }
            >
                <p>Tus tickets siguen guardados en este teléfono.</p>
            </ServiceError>
        </main>
    )
}
