'use client'

import { secondaryLink, ServiceError } from './_error/service-error'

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
                    <a href="/" className={secondaryLink}>
                        Volver al inicio
                    </a>
                }
            >
                <p>Tus tickets siguen guardados en este teléfono.</p>
            </ServiceError>
        </main>
    )
}
