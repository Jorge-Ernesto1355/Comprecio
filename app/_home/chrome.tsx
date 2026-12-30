'use client'

import {
    ArrowRight,
    Bell,
    Camera,
    ChartColumn,
    ChevronDown,
    ChevronRight,
    House,
    ReceiptText,
    UserRound,
} from 'lucide-react'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { loadTickets } from '@/src/lib/tickets/storage'
import { Words } from '../_fx/words'
import { CameraTicketArt, ScanArt, ScanMark } from './art'
import { useNavVisibility } from './nav-scroll'
import { Popover } from './popover'
import { main, outline } from './ui'

// Carga completa: el escáner necesita sus propios encabezados para usar varios hilos.
const SCAN = '/tickets/escanear'
const column = 'mx-auto w-full max-w-3xl px-4'
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

export function Header({ notices }: { notices: string[] }) {
    // Uno solo: nunca quedan los dos abiertos.
    const [open, setOpen] = useState<'menu' | 'bell' | null>(null)
    const user = useRef<HTMLButtonElement>(null)
    const bell = useRef<HTMLButtonElement>(null)
    const close = () => setOpen(null)
    const toggle = (panel: 'menu' | 'bell') => setOpen(open === panel ? null : panel)
    // Encima del fondo que cierra, para pasar de un panel al otro con un toque.
    const trigger = `${focus} press relative z-30 flex size-[48px] shrink-0 items-center justify-center rounded-full`

    return (
        <header className="border-b border-line">
            <div className={`${column} relative flex min-h-16 items-center gap-3 py-2`}>
                <button
                    ref={user}
                    type="button"
                    aria-label="Tu menú"
                    aria-expanded={open === 'menu'}
                    className={`${trigger} bg-line text-muted`}
                    onClick={() => toggle('menu')}
                >
                    <UserRound aria-hidden className="size-[24px]" />
                    <span
                        aria-hidden
                        className="absolute -right-0.5 -bottom-0.5 flex size-[20px] items-center justify-center rounded-full border border-line bg-surface"
                    >
                        <ChevronDown
                            className={`size-[14px] motion-safe:transition-transform ${open === 'menu' ? 'rotate-180' : ''}`}
                        />
                    </span>
                </button>
                <p className="min-w-0 flex-1 text-[1.0625rem] font-semibold tracking-tight">
                    Hola • Comprecio
                </p>
                <button
                    ref={bell}
                    type="button"
                    aria-label={notices.length ? `Avisos: ${notices.length}` : 'Avisos'}
                    aria-expanded={open === 'bell'}
                    className={`${trigger} -mr-3`}
                    onClick={() => toggle('bell')}
                >
                    <Bell aria-hidden className="size-[24px]" />
                    {notices.length > 0 && (
                        <span className="absolute top-[10px] right-[12px] size-[10px] rounded-full border-2 border-surface bg-danger" />
                    )}
                </button>
                <Popover
                    open={open === 'menu'}
                    onClose={close}
                    trigger={user}
                    label="Tu menú"
                    className="left-4 w-80 max-w-[calc(100%-2rem)] origin-top-left p-2"
                >
                    <MenuOptions onChoose={close} />
                </Popover>
                <Popover
                    open={open === 'bell'}
                    onClose={close}
                    trigger={bell}
                    label="Avisos"
                    className="right-4 left-4 origin-top-right p-4 sm:left-auto sm:w-96"
                >
                    {notices.length ? (
                        <ul className="divide-y divide-line">
                            {notices.map((notice) => (
                                <li key={notice} className="py-2">
                                    {notice}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p>No tienes avisos</p>
                    )}
                    <button
                        type="button"
                        className={`${outline} mt-3 w-full`}
                        onClick={() => {
                            close()
                            bell.current?.focus()
                        }}
                    >
                        Cerrar
                    </button>
                </Popover>
            </div>
        </header>
    )
}

/** Solo se monta al abrir el menú, ya en el teléfono: por eso puede leer los tickets. */
function MenuOptions({ onChoose }: { onChoose: () => void }) {
    const count = loadTickets().length
    const row = `${focus} press flex min-h-14 items-center gap-[12px] rounded-xl p-[8px] hover:bg-primary-soft`
    return (
        <div className="stagger">
            <Link href="/tickets" data-sound onClick={onChoose} className={row}>
                <span
                    aria-hidden
                    className="flex size-[44px] shrink-0 items-center justify-center rounded-full bg-primary-soft text-success"
                >
                    <ReceiptText className="draw size-[24px]" />
                </span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="block text-[min(1rem,8vw)] font-semibold">Mis tickets</span>
                    <span className="block text-[min(0.9375rem,7vw)] text-muted">
                        {count === 0
                            ? 'Aún no tienes'
                            : `${count} ${count === 1 ? 'guardado' : 'guardados'}`}
                    </span>
                </span>
                <ChevronRight aria-hidden className="size-[20px] shrink-0 text-muted" />
            </Link>
            <Link href="/cuenta" data-sound onClick={onChoose} className={row}>
                <span
                    aria-hidden
                    className="flex size-[44px] shrink-0 items-center justify-center rounded-full bg-primary-soft text-success"
                >
                    <UserRound className="draw size-[24px]" />
                </span>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="block text-[min(1rem,8vw)] font-semibold">Mi cuenta</span>
                    <span className="block text-[min(0.9375rem,7vw)] text-muted">
                        Para usar varios teléfonos
                    </span>
                </span>
                <ChevronRight aria-hidden className="size-[20px] shrink-0 text-muted" />
            </Link>
        </div>
    )
}

export function Banner() {
    return (
        <section
            aria-labelledby="subir"
            className="rounded-2xl bg-night bg-[radial-gradient(circle_at_100%_0%,#146461,transparent_65%)] p-4 text-white shadow-lift sm:px-6"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1 basis-40">
                    <CameraTicketArt className="h-9 w-auto" />
                    <h2 id="subir" className="mt-2 text-[1.0625rem] leading-snug font-semibold">
                        <Words text="Sube tu ticket de compra" />
                    </h2>
                    <p className="text-[0.9375rem] leading-snug text-balance text-[#cbd5e1]">
                        Comparamos los precios por ti
                    </p>
                </div>
                <ScanArt className="mx-auto h-auto w-[min(5.5rem,22vw)] shrink-0" />
            </div>
            {/* Medidas en px: con letra muy grande el texto pasa de renglón sin salirse. */}
            <a
                href={SCAN}
                data-sound
                className={`${main} mt-3 min-h-14 w-full gap-[10px] px-[10px] text-[1.125rem] focus-visible:outline-white`}
            >
                <span
                    aria-hidden
                    className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-white/20"
                >
                    <Camera className="size-[20px]" />
                </span>
                <span className="min-w-0 flex-1 text-center leading-snug">Escanear ticket</span>
                <ArrowRight aria-hidden className="size-[22px] shrink-0" />
            </a>
            <p className="mt-2 text-center text-[0.9375rem] leading-snug text-[#cbd5e1]">
                Toma una foto o elige una que ya tengas
            </p>
        </section>
    )
}

/** Los saltos de la app van suaves, salvo que la persona pida menos movimiento. */
const behavior = (): ScrollBehavior =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

export function BottomNav() {
    const nav = useRef<HTMLElement>(null)
    const { show, hold } = useNavVisibility(nav)
    // El tope en vw evita que con letra muy grande los tres se encimen.
    const label = 'max-w-full text-[min(0.9375rem,5vw)] leading-tight'
    const item = `${focus} press flex min-h-14 min-w-0 flex-col items-center justify-end gap-[6px] rounded-2xl text-center`
    const spot = 'flex h-[32px] w-[56px] max-w-full items-center justify-center rounded-full'
    return (
        <nav
            ref={nav}
            aria-label="Principal"
            onFocus={(event) => event.target.matches(':focus-visible') && show()}
            className="floating-nav fixed inset-x-0 z-10 mx-auto grid w-[calc(100%-32px)] max-w-[26rem] grid-cols-3 items-end gap-[8px] rounded-[28px] border border-line bg-surface px-[8px] py-[8px] shadow-lift"
        >
            <button
                type="button"
                aria-current="page"
                className={`${item} font-semibold text-success`}
                onClick={() => window.scrollTo({ top: 0, behavior: behavior() })}
            >
                <span className={`${spot} bg-primary-soft`}>
                    <House aria-hidden className="draw size-[24px] fill-[#bfead6]" />
                </span>
                <span className={label}>Inicio</span>
            </button>
            {/* El botón redondo sobresale de la barra; todo el conjunto es un solo enlace. */}
            <a
                href={SCAN}
                data-sound
                className={`${focus} group -mt-[30px] flex min-w-0 flex-col items-center justify-end gap-[6px] rounded-2xl text-center font-semibold text-success`}
            >
                <span className="press press-solid flex size-[64px] shrink-0 items-center justify-center rounded-full bg-primary text-white ring-4 ring-white drop-shadow-[0_8px_10px_rgb(4_120_87/0.35)] group-hover:bg-primary-deep group-active:scale-95">
                    <ScanMark className="draw size-[30px]" />
                </span>
                <span className={label}>Escanear ticket</span>
            </a>
            <button
                type="button"
                className={`${item} text-muted`}
                onClick={() => {
                    // El salto a los gastos no debe esconder la barra.
                    hold()
                    const month = document.getElementById('mes')
                    month?.focus({ preventScroll: true })
                    month?.scrollIntoView?.({ block: 'start', behavior: behavior() })
                }}
            >
                <span className={spot}>
                    <ChartColumn aria-hidden className="draw size-[24px]" />
                </span>
                <span className={label}>Mis gastos</span>
            </button>
        </nav>
    )
}
