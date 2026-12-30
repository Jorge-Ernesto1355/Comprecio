'use client'

import {
    ArrowRight,
    Bell,
    Camera,
    ChartColumn,
    ChevronRight,
    Ellipsis,
    House,
    LayoutGrid,
    ListChecks,
    MapPin,
    ReceiptText,
    Search,
    UserRound,
    type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRef, useState } from 'react'
import { loadTickets } from '@/src/lib/tickets/storage'
import { Words } from '../_fx/words'
import { CameraTicketArt, ScanArt, ScanMark } from './art'
import { useNavVisibility } from './nav-scroll'
import { SearchSheet } from './search'
import { leaveSheet, openFrom, Sheet } from './sheet'
import { Button } from '../_ui/button'

// Carga completa: el escáner necesita sus propios encabezados para usar varios hilos.
const SCAN = '/tickets/escanear'
const column = 'mx-auto w-full max-w-3xl px-4'
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

export function Header({ notices }: { notices: string[] }) {
    const [open, setOpen] = useState<'menu' | 'bell' | null>(null)
    const close = () => setOpen(null)
    const trigger = `${focus} press relative flex size-[48px] shrink-0 items-center justify-center rounded-full`

    return (
        <header className="border-b border-line">
            <div className={`${column} flex min-h-16 items-center gap-3 py-2`}>
                <button
                    type="button"
                    aria-label="Tu menú"
                    aria-haspopup="dialog"
                    className={`${trigger} bg-line text-muted`}
                    onClick={openFrom(() => setOpen('menu'))}
                >
                    <UserRound aria-hidden className="size-[24px]" />
                </button>
                <p className="min-w-0 flex-1 text-[1.0625rem] font-semibold tracking-tight">
                    Hola • Comprecio
                </p>
                <button
                    type="button"
                    aria-label={notices.length ? `Avisos: ${notices.length}` : 'Avisos'}
                    aria-haspopup="dialog"
                    className={`${trigger} -mr-3`}
                    onClick={openFrom(() => setOpen('bell'))}
                >
                    <Bell aria-hidden className="size-[24px]" />
                    {notices.length > 0 && (
                        <span className="absolute top-[10px] right-[12px] size-[10px] rounded-full border-2 border-surface bg-danger" />
                    )}
                </button>
            </div>
            {open === 'menu' && <MoreSheet label="Tu menú" onClose={close} />}
            {open === 'bell' && (
                <Sheet label="Avisos" onClose={close}>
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
                </Sheet>
            )}
        </header>
    )
}

const places = [
    { href: '/canasta', label: 'Mi lista', Icon: ListChecks },
    { href: '/tiendas', label: 'Tiendas cerca', Icon: MapPin },
    { href: '/categorias', label: 'Categorías', Icon: LayoutGrid },
    { href: '/cuenta', label: 'Mi cuenta', Icon: UserRound },
]

/** Solo se monta al abrirse, ya en el teléfono: por eso puede leer los tickets. */
function MoreSheet({ label, onClose }: { label: string; onClose: () => void }) {
    const count = loadTickets().length
    const path = usePathname()
    const link = (href: string) => ({
        href,
        // Ocupa la parada del panel: «atrás» regresa a la página, no al menú abierto.
        replace: true,
        'data-sound': true,
        'aria-current': path === href ? ('page' as const) : undefined,
        onClick: () => {
            leaveSheet()
            onClose()
        },
    })
    const option = `${focus} press flex min-h-14 min-w-0 items-center gap-[12px] rounded-lg border border-line p-[8px] shadow-xs/5 hover:bg-primary-soft aria-[current]:border-primary aria-[current]:bg-primary-soft`
    const icon =
        'flex size-[40px] shrink-0 items-center justify-center rounded-full bg-primary-soft text-success'
    const text = 'min-w-0 flex-1 text-[min(1rem,8vw)] leading-tight font-semibold'
    return (
        <Sheet label={label} onClose={onClose}>
            <div className="stagger grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-2">
                <Link {...link('/tickets')} data-first className={`${option} col-span-full`}>
                    <span aria-hidden className={icon}>
                        <ReceiptText className="draw size-[24px]" />
                    </span>
                    <span className={text}>
                        Mis tickets
                        <span className="block text-[min(0.9375rem,7vw)] font-normal text-muted">
                            {count === 0
                                ? 'Aún no tienes'
                                : `${count} ${count === 1 ? 'guardado' : 'guardados'}`}
                        </span>
                    </span>
                    <ChevronRight aria-hidden className="size-[20px] shrink-0 text-muted" />
                </Link>
                {places.map(({ href, label: name, Icon }) => (
                    <Link key={href} {...link(href)} className={option}>
                        <span aria-hidden className={icon}>
                            <Icon className="draw size-[24px]" />
                        </span>
                        <span className={text}>{name}</span>
                    </Link>
                ))}
            </div>
        </Sheet>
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
            <Button
                size="lg"
                className="mt-3 w-full focus-visible:outline-white"
                render={<a href={SCAN} data-sound />}
            >
                <span
                    aria-hidden
                    className="flex size-[36px] shrink-0 items-center justify-center rounded-full bg-white/20"
                >
                    <Camera className="size-[20px]" />
                </span>
                <span className="min-w-0 flex-1 text-center leading-snug">Escanear ticket</span>
                <ArrowRight aria-hidden className="size-[22px] shrink-0" />
            </Button>
            <p className="mt-2 text-center text-[0.9375rem] leading-snug text-[#cbd5e1]">
                Toma una foto o elige una que ya tengas
            </p>
        </section>
    )
}

/** Los saltos de la app van suaves, salvo que la persona pida menos movimiento. */
const behavior = (): ScrollBehavior =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

/** En qué parte de la barra está cada pantalla. */
const sectionOf = (path: string) =>
    path === '/' ? 'home' : /^\/(productos|categorias)/.test(path) ? 'search' : 'more'

export function BottomNav() {
    const nav = useRef<HTMLElement>(null)
    const { show, hold } = useNavVisibility(nav)
    const [open, setOpen] = useState<'search' | 'more' | null>(null)
    const close = () => setOpen(null)
    const path = usePathname() ?? '/'
    const here = sectionOf(path)
    // El tope en vw evita que con letra muy grande las partes se encimen.
    const label = 'max-w-full text-[min(0.875rem,3.7vw)] leading-tight'
    const item = `${focus} press nav-hide flex min-h-14 min-w-0 flex-col items-center justify-end gap-[6px] rounded-2xl text-center`
    const part = (section: string) => ({
        className: `${item} ${here === section ? 'font-semibold text-success' : 'text-muted'}`,
        'aria-current':
            here !== section ? undefined : path === '/' ? ('page' as const) : ('true' as const),
    })
    const face = (section: string, Icon: LucideIcon, text: string) => (
        <>
            <span
                className={`flex h-[32px] w-[48px] max-w-full items-center justify-center rounded-full ${here === section ? 'bg-primary-soft' : ''}`}
            >
                <Icon aria-hidden className="draw size-[24px]" />
            </span>
            <span className={label}>{text}</span>
        </>
    )
    const atHome = path === '/'
    return (
        <>
            <nav
                ref={nav}
                aria-label="Principal"
                onFocus={(event) => event.target.matches(':focus-visible') && show()}
                className="floating-nav pointer-events-none fixed inset-x-0 z-10 mx-auto grid w-[calc(100%-16px)] max-w-[28rem] grid-cols-5 items-end gap-[8px] p-[8px] *:pointer-events-auto"
            >
                <span
                    aria-hidden
                    className="nav-hide absolute inset-0 -z-10 rounded-[28px] border border-line bg-surface shadow-lift"
                />
                {atHome ? (
                    <button
                        type="button"
                        {...part('home')}
                        onClick={() => window.scrollTo({ top: 0, behavior: behavior() })}
                    >
                        {face('home', House, 'Inicio')}
                    </button>
                ) : (
                    <Link href="/" {...part('home')}>
                        {face('home', House, 'Inicio')}
                    </Link>
                )}
                <button
                    type="button"
                    aria-haspopup="dialog"
                    {...part('search')}
                    onClick={openFrom(() => setOpen('search'))}
                >
                    {face('search', Search, 'Buscar')}
                </button>
                {/* El botón redondo sobresale de la barra; todo el conjunto es un solo enlace. */}
                <a
                    href={SCAN}
                    data-sound
                    aria-label="Escanear ticket"
                    className={`${focus} nav-scan group -mt-[30px] flex min-w-0 flex-col items-center justify-end gap-[6px] rounded-2xl text-center font-semibold text-success`}
                >
                    <span className="press press-solid flex size-[60px] shrink-0 items-center justify-center rounded-full bg-primary text-white ring-4 ring-white drop-shadow-[0_8px_10px_rgb(4_120_87/0.35)] group-hover:bg-primary-deep group-active:scale-95">
                        <ScanMark className="draw size-[30px]" />
                    </span>
                    <span className={`${label} nav-hide`}>Escanear</span>
                </a>
                {atHome ? (
                    <button
                        type="button"
                        aria-label="Mis gastos"
                        {...part('month')}
                        onClick={() => {
                            // El salto a los gastos no debe esconder la barra.
                            hold()
                            const month = document.getElementById('mes')
                            month?.focus({ preventScroll: true })
                            month?.scrollIntoView?.({ block: 'start', behavior: behavior() })
                        }}
                    >
                        {face('month', ChartColumn, 'Gastos')}
                    </button>
                ) : (
                    <Link href="/#mes" aria-label="Mis gastos" {...part('month')}>
                        {face('month', ChartColumn, 'Gastos')}
                    </Link>
                )}
                <button
                    type="button"
                    aria-haspopup="dialog"
                    {...part('more')}
                    onClick={openFrom(() => setOpen('more'))}
                >
                    {face('more', Ellipsis, 'Más')}
                </button>
            </nav>
            {open === 'search' && <SearchSheet onClose={close} />}
            {open === 'more' && <MoreSheet label="Más" onClose={close} />}
        </>
    )
}
