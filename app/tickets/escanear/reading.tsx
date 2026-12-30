'use client'

import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Progress } from '@/src/lib/tickets/ocr.worker'
import { ActionBar } from '../../_home/ui'
import { secondary, useObjectUrl, useThumbnail } from './ui'

const MODEL_MB = 31
const STEPS = ['Abrir la foto', 'Preparar el lector', 'Leer el ticket', 'Comprobar']
const AT: Record<Progress['stage'], number> = {
    open: 0,
    prepare: 1,
    download: 1,
    read: 2,
    check: 3,
}

/** La foto y lo que de verdad está pasando: sin porcentajes que no salgan de bytes reales. */
export function Reading({
    file,
    progress,
    onCancel,
}: {
    file: File
    progress: Progress
    onCancel: () => void
}) {
    const small = useThumbnail(file)
    const show = useObjectUrl(small)
    const heading = useRef<HTMLHeadingElement>(null)
    const [broken, setBroken] = useState(false)
    const [slowFor, setSlowFor] = useState<string | null>(null)
    useEffect(() => heading.current?.focus(), [])

    const { stage } = progress
    const megas = progress.stage === 'download' ? progress.megas : 0
    // En la descarga cuenta el tiempo sin avanzar; al leer, el tiempo total.
    const clock =
        stage === 'download'
            ? `mb-${megas}`
            : stage === 'read' || stage === 'check'
              ? 'read'
              : stage
    useEffect(() => {
        const timer = setTimeout(() => setSlowFor(clock), stage === 'download' ? 8000 : 9000)
        return () => clearTimeout(timer)
    }, [clock, stage])

    const at = AT[stage]
    const label = stage === 'download' ? 'Descargar el lector (solo la primera vez)' : STEPS[at]

    return (
        <div className="flex flex-1 flex-col gap-4">
            <h2
                ref={heading}
                tabIndex={-1}
                className="font-display text-xl font-semibold outline-none"
            >
                Leyendo tu ticket
            </h2>
            <div className="relative h-[34svh] overflow-hidden rounded-2xl border border-edge bg-surface">
                {small && !broken && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        ref={show}
                        alt="La foto que elegiste"
                        onError={() => setBroken(true)}
                        className="land h-full w-full object-contain"
                    />
                )}
                {!broken && (
                    <p className="pop-late absolute right-2 bottom-2 flex items-center gap-1.5 rounded-full bg-success px-3 py-1 text-sm font-semibold text-white shadow-md">
                        <Check aria-hidden className="size-4" />
                        Foto agregada
                    </p>
                )}
                <div aria-hidden className="scan-line absolute inset-0 motion-reduce:hidden">
                    <div className="h-1 w-full bg-primary" />
                </div>
            </div>

            <p role="status" className="sr-only">
                {label}
            </p>
            <ol className="flex flex-col gap-1">
                {STEPS.map((step, index) => (
                    <li
                        key={step}
                        aria-current={index === at ? 'step' : undefined}
                        className={`flex min-h-7 items-center gap-3 ${index === at ? 'font-semibold' : 'text-muted'}`}
                    >
                        <span
                            aria-hidden
                            className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${
                                index < at
                                    ? 'border-primary bg-primary text-white'
                                    : index === at
                                      ? 'border-primary'
                                      : 'border-line'
                            }`}
                        >
                            {index < at && <Check className="pop size-3.5" />}
                            {index === at && (
                                <span className="pulse size-2 rounded-full bg-primary" />
                            )}
                        </span>
                        <span key={String(index === at)} className={index === at ? 'enter' : ''}>
                            {index === at ? label : step}
                        </span>
                        {index < at && <span className="sr-only"> (listo)</span>}
                    </li>
                ))}
            </ol>

            {/* Alto fijo: los botones no brincan entre una etapa y otra. */}
            <div className="flex min-h-24 flex-col gap-2 text-sm">
                {stage === 'download' && (
                    <>
                        <p>
                            {Math.min(megas, MODEL_MB)} MB de {MODEL_MB}. Las siguientes veces ya no
                            se descarga.
                        </p>
                        <progress
                            className="sr-only"
                            max={MODEL_MB}
                            value={megas}
                            aria-label={label}
                        />
                        <div aria-hidden className="h-2 overflow-hidden rounded-full bg-line">
                            <div
                                className="h-full origin-left bg-primary transition-transform duration-300 motion-reduce:transition-none"
                                style={{ transform: `scaleX(${Math.min(megas / MODEL_MB, 1)})` }}
                            />
                        </div>
                    </>
                )}
                {slowFor === clock && (
                    <p role="status" className="enter">
                        {stage === 'download'
                            ? 'La descarga va lenta o se detuvo. Revisa tu conexión; puedes esperar o cancelar.'
                            : 'Está tardando más de lo normal. Pasa con tickets largos y en teléfonos modestos. Sigue trabajando; puedes esperar o cancelar.'}
                    </p>
                )}
            </div>
            <ActionBar>
                <button type="button" className={secondary} onClick={onCancel}>
                    Cancelar
                </button>
            </ActionBar>
        </div>
    )
}
