import { useId } from 'react'

/** Dibujos del inicio. Todos son decorativos: el texto de al lado dice lo mismo. */

type Props = { className?: string }

export function MilkArt({ className }: Props) {
    const id = useId()
    return (
        <svg aria-hidden viewBox="0 0 64 64" className={className}>
            <defs>
                <linearGradient id={`${id}leche-vidrio`} x1="0" x2="1">
                    <stop offset="0" stopColor="#cbd5e1" />
                    <stop offset=".25" stopColor="#f1f5f9" />
                    <stop offset=".8" stopColor="#e2e8f0" />
                    <stop offset="1" stopColor="#b6c2d1" />
                </linearGradient>
                <linearGradient id={`${id}leche-blanca`} x1="0" x2="1">
                    <stop offset="0" stopColor="#efe9dc" />
                    <stop offset=".35" stopColor="#fffdf8" />
                    <stop offset="1" stopColor="#e4dccb" />
                </linearGradient>
            </defs>
            <ellipse cx="32" cy="58" rx="16" ry="2.5" fill="#0f172a" opacity=".12" />
            <path
                d="M14 8h36l-4 46a4 4 0 0 1-4 3.600H22A4 4 0 0 1 18 54Z"
                fill={`url(#${id}leche-vidrio)`}
            />
            <path
                d="M17.500 20h29l-2.900 32a2.500 2.500 0 0 1-2.500 2.300H22.900a2.500 2.500 0 0 1-2.500-2.300Z"
                fill={`url(#${id}leche-blanca)`}
            />
            <ellipse
                cx="32"
                cy="20"
                rx="14.500"
                ry="3"
                fill="#fffefa"
                stroke="#e0d8c6"
                strokeWidth=".8"
            />
            <ellipse
                cx="32"
                cy="8.500"
                rx="18"
                ry="3.500"
                fill="#f8fafc"
                stroke="#aebccd"
                strokeWidth="1.400"
            />
            <path
                d="M21 25l2 24"
                stroke="#fff"
                strokeWidth="2.500"
                strokeLinecap="round"
                opacity=".9"
            />
        </svg>
    )
}

export function EggArt({ className }: Props) {
    const id = useId()
    return (
        <svg aria-hidden viewBox="0 0 64 64" className={className}>
            <defs>
                <radialGradient id={`${id}huevo`} cx=".38" cy=".32" r=".75">
                    <stop offset="0" stopColor="#fffdf9" />
                    <stop offset=".5" stopColor="#f3e8db" />
                    <stop offset="1" stopColor="#cdb8a2" />
                </radialGradient>
            </defs>
            <ellipse cx="32" cy="57.500" rx="15" ry="2.500" fill="#0f172a" opacity=".14" />
            <path
                d="M32 6c10 0 18.500 17 18.500 30.500C50.500 48.500 42.500 57 32 57s-18.500-8.500-18.500-20.500C13.500 23 22 6 32 6Z"
                fill={`url(#${id}huevo)`}
            />
            <ellipse
                cx="25.500"
                cy="22"
                rx="4"
                ry="7"
                transform="rotate(20 25.500 22)"
                fill="#fff"
                opacity=".75"
            />
        </svg>
    )
}

export function BreadArt({ className }: Props) {
    const id = useId()
    return (
        <svg aria-hidden viewBox="0 0 64 64" className={className}>
            <defs>
                <linearGradient id={`${id}pan-costra`} x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0" stopColor="#d98f3f" />
                    <stop offset="1" stopColor="#a35a1c" />
                </linearGradient>
                <linearGradient id={`${id}pan-miga`} x1="0" x2="1" y1="0" y2="1">
                    <stop offset="0" stopColor="#fbe3b1" />
                    <stop offset="1" stopColor="#f0c581" />
                </linearGradient>
            </defs>
            <ellipse cx="33" cy="57" rx="24" ry="2.500" fill="#0f172a" opacity=".14" />
            <path
                d="M24 9h22c8 0 13 4 13 10 0 4-2 6-4 7v22a5 5 0 0 1-3 4.600L40 57Z"
                fill={`url(#${id}pan-costra)`}
            />
            <path
                d="M18 10h16c8 0 13 4.500 13 10.500 0 4-2 6.500-4.500 7.500v24a5 5 0 0 1-5 5h-23a5 5 0 0 1-5-5V28C7 27 5 24.500 5 20.500 5 14.500 10 10 18 10Z"
                fill="#c47a30"
            />
            <path
                d="M18.500 13.500h15c6 0 10 3 10 7.200 0 3-1.700 4.600-4.500 5.300v25a2.500 2.500 0 0 1-2.500 2.500h-21A2.500 2.500 0 0 1 13 51V26c-2.800-.7-4.500-2.300-4.500-5.300 0-4.200 4-7.200 10-7.200Z"
                fill={`url(#${id}pan-miga)`}
            />
            <g fill="#dba75f" opacity=".7">
                <circle cx="20" cy="24" r="1.300" />
                <circle cx="31" cy="21" r="1" />
                <circle cx="27" cy="34" r="1.400" />
                <circle cx="19" cy="42" r="1" />
                <circle cx="33" cy="45" r="1.300" />
            </g>
        </svg>
    )
}

export function AppleArt({ className }: Props) {
    const id = useId()
    return (
        <svg aria-hidden viewBox="0 0 64 64" className={className}>
            <defs>
                <radialGradient id={`${id}manzana`} cx=".33" cy=".3" r=".85">
                    <stop offset="0" stopColor="#ff7a6b" />
                    <stop offset=".4" stopColor="#e02d2d" />
                    <stop offset="1" stopColor="#8f1218" />
                </radialGradient>
                <linearGradient id={`${id}manzana-hoja`} x1="0" x2="1" y1="1" y2="0">
                    <stop offset="0" stopColor="#3f8f2c" />
                    <stop offset="1" stopColor="#8ccc4f" />
                </linearGradient>
            </defs>
            <ellipse cx="32" cy="58.500" rx="16" ry="2.300" fill="#0f172a" opacity=".14" />
            <path
                d="M32 20c4-4 9-5 13.500-3.500C53 19 57 26 56 35c-1.200 12-9 23-16.500 23-3 0-4.500-1.400-7.500-1.400S27.500 58 24.500 58C17 58 9.200 47 8 35c-1-9 3-16 10.500-18.500C23 15 28 16 32 20Z"
                fill={`url(#${id}manzana)`}
            />
            <path
                d="M24 19.500c3 3 13 3 16 0-3 1-5 1.500-8 1.500s-5-.5-8-1.500Z"
                fill="#7a0f14"
                opacity=".55"
            />
            <path
                d="M32 21c0-5 .5-9 3-13"
                fill="none"
                stroke="#6b3f1d"
                strokeWidth="2.600"
                strokeLinecap="round"
            />
            <path d="M35 14c2-7 9-9.500 16-8-1 7-8 11-16 8Z" fill={`url(#${id}manzana-hoja)`} />
            <ellipse
                cx="19"
                cy="29"
                rx="4"
                ry="7.500"
                transform="rotate(22 19 29)"
                fill="#fff"
                opacity=".45"
            />
        </svg>
    )
}

const shadow = <ellipse cx="32" cy="58" rx="17" ry="2.500" fill="#0f172a" opacity=".13" />

export function SodaArt({ className }: Props) {
    const id = useId()
    return (
        <svg aria-hidden viewBox="0 0 64 64" className={className}>
            <defs>
                <linearGradient id={`${id}refresco`} x1="0" x2="1">
                    <stop offset="0" stopColor="#2a0d06" />
                    <stop offset=".3" stopColor="#6e2c16" />
                    <stop offset="1" stopColor="#1c0703" />
                </linearGradient>
            </defs>
            {shadow}
            <path
                d="M28.500 7h7v4c0 4 8 6.500 8 13v9c0 3-3.500 4-3.500 7.500s3.500 4.500 3.500 8.500v6c0 3-2 3.500-3.500 2l-2.500 1.500-2.500-1.500h-6l-2.500 1.500L24 57c-1.500 1.500-3.500 1-3.500-2v-6c0-4 3.500-5 3.500-8.500s-3.500-4.500-3.500-7.500v-9c0-6.500 8-9 8-13Z"
                fill={`url(#${id}refresco)`}
            />
            <path d="M28.500 7h7v6h-7Z" fill="#cbd5e1" />
            <rect x="26.500" y="2" width="11" height="6" rx="1.500" fill="#dc2626" />
            <path d="M20.500 24h23v10h-23Z" fill="#dc2626" />
            <path
                d="M25 17c-1.500 2-2 4-2 6M23.500 35.500c.5 1.500 2.500 3 2.500 5M23.500 49v5"
                fill="none"
                stroke="#fff"
                strokeWidth="2"
                strokeLinecap="round"
                opacity=".6"
            />
        </svg>
    )
}

export function OilArt({ className }: Props) {
    const id = useId()
    return (
        <svg aria-hidden viewBox="0 0 64 64" className={className}>
            <defs>
                <linearGradient id={`${id}aceite`} x1="0" x2="1">
                    <stop offset="0" stopColor="#f2b50f" />
                    <stop offset=".35" stopColor="#ffe573" />
                    <stop offset="1" stopColor="#dc9a06" />
                </linearGradient>
            </defs>
            {shadow}
            <path
                d="M29 8h6v7c0 4 6 5 6 11v28a4 4 0 0 1-4 4H27a4 4 0 0 1-4-4V26c0-6 6-7 6-11Z"
                fill="#fdf6d8"
                stroke="#b8860b"
                strokeWidth="1"
            />
            <path
                d="M23.500 26c0-3 2-4.500 3.500-6h10c1.500 1.500 3.500 3 3.500 6v28a3.500 3.500 0 0 1-3.500 3.500H27a3.500 3.500 0 0 1-3.500-3.500Z"
                fill={`url(#${id}aceite)`}
                opacity=".92"
            />
            <rect x="28" y="2" width="8" height="7" rx="1.500" fill="#15803d" />
            <rect x="23.500" y="33" width="17" height="13" fill="#fffdf5" />
            <path
                d="M32 35c2.500 3 3.500 4.500 3.500 6a3.500 3.500 0 0 1-7 0c0-1.500 1-3 3.500-6Z"
                fill="#eab308"
            />
            <path
                d="M27 24v6M27 49v5"
                stroke="#fff"
                strokeWidth="2.200"
                strokeLinecap="round"
                opacity=".85"
            />
        </svg>
    )
}

export function DetergentArt({ className }: Props) {
    const id = useId()
    return (
        <svg aria-hidden viewBox="0 0 64 64" className={className}>
            <defs>
                <linearGradient id={`${id}detergente`} x1="0" x2="1">
                    <stop offset="0" stopColor="#1d6fb8" />
                    <stop offset=".35" stopColor="#4ba3e3" />
                    <stop offset="1" stopColor="#155a99" />
                </linearGradient>
            </defs>
            {shadow}
            <path
                d="M17 8h30l-2 6 5 40a3 3 0 0 1-3 3.500H17a3 3 0 0 1-3-3.500l5-40Z"
                fill={`url(#${id}detergente)`}
            />
            <path d="M19 14h26" stroke="#bfe0f7" strokeWidth="2" />
            <circle cx="32" cy="35" r="11" fill="#fff" />
            <circle cx="28.500" cy="36" r="4" fill="#bfe0f7" />
            <circle cx="35.500" cy="32" r="3" fill="#7cc0ee" />
            <circle cx="35" cy="39.500" r="2" fill="#bfe0f7" />
            <path
                d="M20 22l-2.500 26"
                stroke="#fff"
                strokeWidth="2.500"
                strokeLinecap="round"
                opacity=".55"
            />
        </svg>
    )
}

/** Bolsa de arroz, frijol o azúcar. */
export function SackArt({ className }: Props) {
    const id = useId()
    return (
        <svg aria-hidden viewBox="0 0 64 64" className={className}>
            <defs>
                <linearGradient id={`${id}bolsa`} x1="0" x2="1">
                    <stop offset="0" stopColor="#d9b98a" />
                    <stop offset=".35" stopColor="#f5e1bd" />
                    <stop offset="1" stopColor="#c29b66" />
                </linearGradient>
            </defs>
            {shadow}
            <path
                d="M22 7l5 3 5-3 5 3 5-3-3 10c8 7 13 20 13 30 0 7-4 10-10 10H22c-6 0-10-3-10-10 0-10 5-23 13-30Z"
                fill={`url(#${id}bolsa)`}
            />
            <path d="M24 17.500h16" stroke="#047857" strokeWidth="3" strokeLinecap="round" />
            <rect x="21" y="30" width="22" height="17" rx="4" fill="#fffdf5" />
            <g fill="#a06a2c">
                <ellipse cx="28" cy="36" rx="2.800" ry="1.700" transform="rotate(-30 28 36)" />
                <ellipse cx="35" cy="38" rx="2.800" ry="1.700" transform="rotate(35 35 38)" />
                <ellipse cx="30" cy="42" rx="2.800" ry="1.700" transform="rotate(10 30 42)" />
            </g>
        </svg>
    )
}

// Al principio del nombre: el jabón de leche, el huevo Kinder y el molde para pan son otra cosa.
// Palabra completa: «pan» no es «pañal» ni «panela».
const arts = [
    [/^\P{L}*leche(?!\p{L}| (?:condensada|evaporada))/iu, MilkArt],
    [/^\P{L}*huevos?(?!\p{L}| kinder)/iu, EggArt],
    [/^\P{L}*pan(?!\p{L})/iu, BreadArt],
    [/^\P{L}*manzanas?(?!\p{L})/iu, AppleArt],
    [
        /^\P{L}*(?:refresco|coca(?:[ -]?cola)?|pepsi|sprite|fanta|7 ?up|sidral|manzanita)(?!\p{L}| en polvo)/iu,
        SodaArt,
    ],
    // El de bebé, el de motor y los del cuerpo no son de cocina.
    [
        /^\P{L}*aceite(?!\p{L})(?!.*(?:beb[eé]|baby|motor|mennen|johnson|corporal|cuerpo|cabello|masaje|bronce|esencial|almendra|ricino|bacalao|\bauto|\bmoto|\b2t\b))/iu,
        OilArt,
    ],
    // Solo en polvo: el líquido y el de trastes vienen en botella; el de tocador, en barra.
    [
        /^\P{L}*(?:detergente(?!\p{L})(?!.*(?:l[ií]q|traste))|jab[oó]n (?:de |en )?polvo(?!\p{L}))/iu,
        DetergentArt,
    ],
    [
        /^\P{L}*(?:arroz|frijol(?:es)?|az[uú]car)(?!\p{L})(?!.*(?:con leche|inflado|refrit|lata|charro|preparad|listo))/iu,
        SackArt,
    ],
] as const

/** El dibujo del producto, si hay uno para su nombre. */
export const artFor = (name: string) => arts.find(([word]) => word.test(name))?.[1]

/** Cámara con un ticket al frente. */
export function CameraTicketArt({ className }: Props) {
    return (
        <svg aria-hidden viewBox="0 0 56 48" className={className}>
            <defs>
                <linearGradient id="camara" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="#e2e8f0" />
                    <stop offset="1" stopColor="#8593a8" />
                </linearGradient>
            </defs>
            <path
                d="M6 9h8l3-5a3 3 0 0 1 2.600-1.500h12.800A3 3 0 0 1 35 4l3 5h6a5 5 0 0 1 5 5v22a5 5 0 0 1-5 5H6a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5Z"
                fill="url(#camara)"
            />
            <circle cx="25" cy="24" r="11" fill="#101729" />
            <circle cx="25" cy="24" r="6.500" fill="#475569" />
            <circle cx="22.500" cy="21.500" r="2" fill="#cbd5e1" />
            <path
                d="M34 20h20v26l-3.300-2.200-3.400 2.200-3.300-2.200-3.300 2.200-3.400-2.200L34 46Z"
                fill="#fff"
                stroke="#101729"
                strokeWidth="1.500"
            />
            <path
                d="M38 26h12M38 31h12M38 36h7"
                stroke="#64748b"
                strokeWidth="2"
                strokeLinecap="round"
            />
        </svg>
    )
}

/** Un ticket entre las esquinas de una cámara: el botón de escanear. */
export function ScanMark({ className }: Props) {
    return (
        <svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.800"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
        >
            <path d="M2 7V4a2 2 0 0 1 2-2h3M17 2h3a2 2 0 0 1 2 2v3M22 17v3a2 2 0 0 1-2 2h-3M7 22H4a2 2 0 0 1-2-2v-3" />
            <path d="M7.500 6.500h9v11l-1.500-1-1.500 1-1.500-1-1.500 1-1.500-1-1.500 1Z" />
            <path d="M10 10h4M10 13h4" />
        </svg>
    )
}

/** Teléfono enfocando un ticket. */
export function ScanArt({ className }: Props) {
    return (
        <svg aria-hidden viewBox="0 0 126 154" fill="none" className={className}>
            <defs>
                <linearGradient id="telefono" x1="0" x2="1" y1="1" y2="0">
                    <stop offset="0" stopColor="#fff" stopOpacity=".1" />
                    <stop offset="1" stopColor="#fff" stopOpacity=".24" />
                </linearGradient>
            </defs>
            <rect
                x="1"
                y="1"
                width="124"
                height="152"
                rx="16"
                fill="url(#telefono)"
                stroke="#fff"
                strokeOpacity=".4"
                strokeWidth="1.500"
            />
            <path
                d="M18 7h16c3 0 3 6 7 6h44c4 0 4-6 7-6h16a11 11 0 0 1 11 11v118a11 11 0 0 1-11 11H18a11 11 0 0 1-11-11V18A11 11 0 0 1 18 7Z"
                stroke="#fff"
                strokeOpacity=".3"
                strokeWidth="1.200"
            />
            <path
                d="M19 48V36a8 8 0 0 1 8-8h12M87 28h12a8 8 0 0 1 8 8v12M107 106v12a8 8 0 0 1-8 8H87M39 126H27a8 8 0 0 1-8-8v-12"
                stroke="#fff"
                strokeWidth="2.800"
                strokeLinecap="round"
            />
            <path
                d="m36 38 4.500 4 4.500-4 4.500 4 4.500-4 4.500 4 4.500-4 4.500 4 4.500-4 4.500 4 4.500-4 4.500 4 1-1v75l-1-1-4.500 4-4.500-4-4.500 4-4.500-4-4.500 4-4.500-4-4.500 4-4.500-4-4.500 4-4.500-4-4.500 4Z"
                fill="#fff"
                fillOpacity=".12"
                stroke="#fff"
                strokeOpacity=".85"
                strokeWidth="1.800"
                strokeLinejoin="round"
            />
            <g stroke="#fff" strokeOpacity=".85" strokeWidth="3" strokeLinecap="round">
                <path d="M52 54h22M44 66h20M76 66h7M44 75h14M76 75h7M44 84h20M76 84h7M44 93h11M76 93h7" />
                <path d="M70 105h12" strokeWidth="5" />
            </g>
        </svg>
    )
}

/** Un teléfono que enfoca un ticket, con etiqueta de precio y destellos. */
export function PopularArt({ className }: Props) {
    return (
        <svg aria-hidden viewBox="0 0 96 96" className={className}>
            <circle cx="48" cy="48" r="46" fill="#ebfaf3" />
            <rect x="22" y="11" width="42" height="74" rx="9" fill="#065f46" />
            <rect x="26" y="18" width="34" height="60" rx="4" fill="#a7e3c8" />
            <path
                d="M33 27h20v41l-3.300-2.500-3.400 2.500-3.300-2.500-3.300 2.500-3.400-2.500L33 68Z"
                fill="#fff"
            />
            <path
                d="M37 35h12M37 42h12M37 49h8M37 57h12"
                stroke="#475569"
                strokeWidth="2.200"
                strokeLinecap="round"
            />
            <path
                d="M29 29v-7h7M50 22h7v7M57 67v7h-7M36 74h-7v-7"
                fill="none"
                stroke="#047857"
                strokeWidth="2.800"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <g transform="rotate(12 72 36)">
                <path
                    d="M60 36l9-11h16a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H69Z"
                    fill="#047857"
                    stroke="#fff"
                    strokeWidth="2"
                    strokeLinejoin="round"
                />
                <path
                    d="M80.500 31.500c-1-2-7-2-7 1.500s7 2 7 5.500-6 3.500-7 1.500M77 28v16"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="2.200"
                    strokeLinecap="round"
                />
            </g>
            <path
                d="M13 20c1 6 2 7 8 8-6 1-7 2-8 8-1-6-2-7-8-8 6-1 7-2 8-8ZM78 62c.7 4 1.500 5 5.500 5.500-4 .7-4.800 1.500-5.500 5.500-.7-4-1.500-4.800-5.500-5.500 4-.5 4.800-1.500 5.500-5.500Z"
                fill="#f59e0b"
            />
        </svg>
    )
}
