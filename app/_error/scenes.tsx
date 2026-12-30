/** Dibujos de las pantallas de falla. El movimiento vive en globals.css (prefijo `se-`). */
import { useId } from 'react'

export type Scene = 'server' | 'unexpected'

// Los mismos tonos del tema (globals.css), en el dibujo.
const PRIMARY = '#047857'
const NIGHT = '#101729'
const INK = '#0f172a'
const SOFT = '#ebfaf3'
const LINE = '#e2e8f0'
const DASH = '#a9b5c6'
const AMBER = '#f5a524'

const Floor = () => <ellipse cx="180" cy="188" rx="100" ry="6" fill={LINE} />

/** Etiqueta ámbar con un punto que late. */
function StatusPill({ x, y, label }: { x: number; y: number; label: string }) {
    return (
        <g>
            <rect
                x={x}
                y={y}
                width={30 + label.length * 6.1}
                height="24"
                rx="12"
                fill="#fff3e8"
                stroke="#f3d2b0"
                strokeWidth="1.5"
            />
            <circle cx={x + 13} cy={y + 12} r="3.5" fill="#c46a11" className="se-blink" />
            <text x={x + 23} y={y + 16} fontSize="10.5" fontWeight="700" fill="#9a520b">
                {label}
            </text>
        </g>
    )
}

/** La impresora intenta sacar el ticket, se atora y lo regresa. */
function ServerScene() {
    const clip = useId()
    const teeth = Array.from({ length: 12 }, () => 'l4 -6 l4 6').join(' ')
    return (
        <>
            <defs>
                <clipPath id={clip}>
                    <rect x="0" y="0" width="360" height="116" />
                </clipPath>
            </defs>
            <Floor />
            <g clipPath={`url(#${clip})`}>
                <g className="se-ticket">
                    <path
                        d={`M132 140 V40 ${teeth} V140 Z`}
                        fill="white"
                        stroke={DASH}
                        strokeWidth="2"
                        strokeLinejoin="round"
                    />
                    <rect x="146" y="54" width="44" height="7" rx="3.5" fill={INK} opacity=".75" />
                    <rect x="146" y="70" width="68" height="6" rx="3" fill={LINE} />
                    <rect x="146" y="83" width="52" height="6" rx="3" fill={LINE} />
                    <rect x="146" y="96" width="60" height="6" rx="3" fill={LINE} />
                    <path d="M146 110h68" stroke={DASH} strokeWidth="2" strokeDasharray="3 4" />
                </g>
            </g>
            <g className="se-fb se-printer">
                <rect x="96" y="112" width="168" height="66" rx="18" fill={NIGHT} />
                <rect x="118" y="110" width="124" height="10" rx="5" fill={PRIMARY} />
                <rect x="116" y="140" width="64" height="8" rx="4" fill="white" opacity=".22" />
                <rect x="116" y="154" width="40" height="8" rx="4" fill="white" opacity=".14" />
                <circle cx="238" cy="150" r="6" fill={AMBER} className="se-blink" />
            </g>
            <StatusPill x={252} y={30} label="Sin conexión" />
        </>
    )
}

const teeth = (step: string) => Array.from({ length: 9 }, () => step).join(' ')
const CUT = 'L213 111 L200 98 L188 112 L175 99 L162 111 L148 98 L135 108'

/** Los dos pedazos del ticket: contorno, renglones y hacia dónde se separa cada uno. */
const halves = [
    {
        d: `M135 32 ${teeth('l5 -5 l5 5')} V100 ${CUT} Z`,
        lines: [
            [150, 44, 50, INK],
            [150, 62, 60, LINE],
            [150, 76, 44, LINE],
        ],
        center: '180 68',
        dx: -9,
        dy: -12,
        rotate: -7,
    },
    {
        d: `M135 108 L148 98 L162 111 L175 99 L188 112 L200 98 L213 111 L225 100 V172 ${teeth('l-5 5 l-5 -5')} Z`,
        lines: [
            [150, 124, 56, LINE],
            [150, 138, 40, LINE],
            [150, 154, 60, PRIMARY],
        ],
        center: '180 140',
        dx: 9,
        dy: 10,
        rotate: 6,
    },
]

/** El ticket se parte en dos, saltan chispas y se vuelve a unir. */
function UnexpectedScene() {
    return (
        <>
            <Floor />
            <circle
                cx="180"
                cy="102"
                r="70"
                fill={SOFT}
                stroke={PRIMARY}
                strokeWidth="2"
                className="se-fb se-mend"
            />
            {halves.map((half) => (
                <g
                    key={half.center}
                    className="se-shard"
                    // Quieto queda separado y torcido: se lee «roto» sin moverse.
                    transform={`translate(${half.dx * 0.6} ${half.dy * 0.6}) rotate(${half.rotate * 0.6} ${half.center})`}
                    style={
                        {
                            '--dx': `${half.dx}px`,
                            '--dy': `${half.dy}px`,
                            '--rot': `${half.rotate}deg`,
                        } as React.CSSProperties
                    }
                >
                    <path
                        d={half.d}
                        fill="white"
                        stroke={DASH}
                        strokeWidth="2.5"
                        strokeLinejoin="round"
                    />
                    {half.lines.map(([x, y, width, fill]) => (
                        <rect
                            key={y}
                            x={x}
                            y={y}
                            width={width}
                            height="6"
                            rx="3"
                            fill={`${fill}`}
                        />
                    ))}
                </g>
            ))}
            <path
                d="M122 104h-14 M124 94l-11 -8 M124 114l-11 8 M238 104h14 M236 94l11 -8 M236 114l11 8"
                stroke={AMBER}
                strokeWidth="3"
                strokeLinecap="round"
                className="se-fb se-crack-spark"
            />
            <StatusPill x={232} y={8} label="Error inesperado" />
        </>
    )
}

export function ErrorScene({ scene, retrying }: { scene: Scene; retrying: boolean }) {
    return (
        <svg
            viewBox="0 0 360 200"
            fill="none"
            aria-hidden="true"
            data-scene={scene}
            className={`se-scene h-auto w-full max-w-[21rem] overflow-visible ${retrying ? 'se-retrying' : ''}`}
        >
            {scene === 'server' ? <ServerScene /> : <UnexpectedScene />}
        </svg>
    )
}
