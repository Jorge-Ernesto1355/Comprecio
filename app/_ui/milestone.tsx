import { Flame, type LucideIcon } from 'lucide-react'
import { Card } from './card'

const SIZE = 72
const STROKE = 4
const RADIUS = (SIZE - STROKE) / 2
const LENGTH = 2 * Math.PI * RADIUS

/**
 * Adaptado de Trophy UI (MIT), https://ui.trophy.so (MilestoneBadge). El anillo marca lo que falta
 * y lo pendiente va en gris con buen contraste, no transparente.
 */
export function MilestoneBadge({
    icon: Icon,
    name,
    have,
    need,
    earned,
}: {
    icon: LucideIcon
    name: string
    have: number
    need: number
    earned: boolean
}) {
    return (
        <Card
            render={<li />}
            tone={earned ? 'accent' : 'soft'}
            className="flex flex-col items-center gap-2 p-3 text-center"
        >
            <span aria-hidden className="relative flex size-18 items-center justify-center">
                <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 -rotate-90">
                    <circle
                        cx={SIZE / 2}
                        cy={SIZE / 2}
                        r={RADIUS}
                        fill="none"
                        strokeWidth={STROKE}
                        className="stroke-line"
                    />
                    {have > 0 && (
                        <circle
                            cx={SIZE / 2}
                            cy={SIZE / 2}
                            r={RADIUS}
                            fill="none"
                            strokeWidth={STROKE}
                            strokeLinecap="round"
                            strokeDasharray={LENGTH}
                            strokeDashoffset={LENGTH * (1 - have / need)}
                            className="stroke-primary"
                        />
                    )}
                </svg>
                <span
                    className={`flex size-14 items-center justify-center rounded-full ${earned ? 'bg-primary text-white' : 'bg-surface text-muted'}`}
                >
                    <Icon className="size-7" />
                </span>
            </span>
            <span className="leading-tight font-semibold">{name}</span>
            <span
                className={`text-[0.9375rem] ${earned ? 'font-semibold text-success' : 'text-muted'}`}
            >
                {earned ? 'Ganada' : `${have} de ${need}`}
            </span>
        </Card>
    )
}

/** Adaptado de Trophy UI (MIT), https://ui.trophy.so (StreakBadge), en un renglón y por semanas. */
export function StreakBadge({ weeks }: { weeks: number }) {
    return (
        <p className="flex items-center gap-2 font-semibold">
            <Flame aria-hidden className="size-6 shrink-0 text-primary" />
            {weeks} semanas seguidas ayudando
        </p>
    )
}
