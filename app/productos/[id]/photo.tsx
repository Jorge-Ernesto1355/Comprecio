'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera } from 'lucide-react'
import { useRef, useState } from 'react'
import { canKeepPhotos, deletePhoto, loadPhoto, savePhoto, shrink } from '@/src/lib/product-photo'
import { card } from '../../_home/ui'
import { useObjectUrl } from '../../tickets/escanear/ui'

const link =
    'min-h-12 px-2 font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary'

/** La imagen del producto: la foto que tomó la persona o, si no hay, el dibujo. */
export function ProductPhoto({ id, children }: { id: string; children: React.ReactNode }) {
    const client = useQueryClient()
    const input = useRef<HTMLInputElement>(null)
    const [error, setError] = useState('')
    const [removed, setRemoved] = useState<Blob | null>(null)
    const photo = useQuery({
        queryKey: ['photo', id],
        queryFn: () => loadPhoto(id),
        // Está en el teléfono: no necesita internet.
        networkMode: 'always',
        retry: false,
    }).data

    async function change(work: () => Promise<unknown>) {
        try {
            await work()
            setError('')
            await client.invalidateQueries({ queryKey: ['photo', id] })
        } catch (cause) {
            console.error(cause)
            setError('No pudimos guardar esa foto. Prueba con otra.')
        }
    }

    return (
        <>
            <span
                className={`${card} flex size-24 items-center justify-center overflow-hidden rounded-full text-success`}
            >
                {photo ? <Picture photo={photo} /> : children}
            </span>
            {/* `undefined` es que todavía no se sabe si hay foto: se aparta el lugar del botón. */}
            {photo === undefined && <div className="min-h-12" />}
            {photo !== undefined && canKeepPhotos() && (
                <div className="flex flex-wrap items-center justify-center gap-x-3 text-[0.9375rem]">
                    <input
                        ref={input}
                        type="file"
                        accept="image/*"
                        aria-label="Foto del producto"
                        className="sr-only"
                        tabIndex={-1}
                        onChange={(event) => {
                            const file = event.target.files?.[0]
                            // Para poder elegir otra vez la misma.
                            event.target.value = ''
                            if (!file) return
                            setRemoved(null)
                            void change(async () => savePhoto(id, await shrink(file)))
                        }}
                    />
                    <button type="button" className={link} onClick={() => input.current?.click()}>
                        <Camera aria-hidden className="mr-1.5 inline size-5 align-text-bottom" />
                        {photo ? 'Cambiar foto' : 'Poner foto'}
                    </button>
                    {photo && (
                        <button
                            type="button"
                            className={link}
                            onClick={() => {
                                setRemoved(photo)
                                void change(() => deletePhoto(id))
                            }}
                        >
                            Quitar foto
                        </button>
                    )}
                    {!photo && removed && (
                        <button
                            type="button"
                            className={link}
                            onClick={() => void change(() => savePhoto(id, removed))}
                        >
                            Deshacer
                        </button>
                    )}
                    <p className="w-full text-muted">
                        {photo ? 'Solo tú la ves, en este teléfono.' : ''}
                    </p>
                </div>
            )}
            {error && (
                <p role="alert" className="font-medium text-danger">
                    {error}
                </p>
            )}
        </>
    )
}

function Picture({ photo }: { photo: Blob }) {
    const show = useObjectUrl(photo)
    // eslint-disable-next-line @next/next/no-img-element -- es un archivo del teléfono
    return <img ref={show} alt="Tu foto del producto" className="size-full object-cover" />
}
