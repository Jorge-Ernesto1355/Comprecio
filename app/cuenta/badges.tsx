'use client'

import { useQuery } from '@tanstack/react-query'
import { Award, BadgeCheck, MapPin, ReceiptText, Users, type LucideIcon } from 'lucide-react'
import { getAchievements } from '@/src/lib/account'
import { heading } from '../_home/ui'
import { MilestoneBadge, StreakBadge } from '../_ui/milestone'

const BADGES: Record<string, { name: string; icon: LucideIcon }> = {
    'primer-ticket': { name: 'Tu primer ticket', icon: ReceiptText },
    'cinco-tickets': { name: '5 tickets que cuadran', icon: BadgeCheck },
    'veinticinco-tickets': { name: '25 tickets que cuadran', icon: Award },
    'precios-confirmados': { name: '5 precios confirmados por otros', icon: Users },
    'ayuda-a-tu-ciudad': { name: '25 productos para tu ciudad', icon: MapPin },
}

/** Todo lo calcula el servidor. Si no contesta o todavía no sabe de insignias, no se enseña nada. */
export function Badges() {
    const { data } = useQuery({
        queryKey: ['achievements'],
        queryFn: ({ signal }) => getAchievements(signal),
        retry: false,
    })
    const badges = data?.badges.filter(({ id }) => id in BADGES) ?? []
    if (!badges.some(({ have }) => have > 0)) return null
    return (
        <section aria-labelledby="insignias" className="flex flex-col gap-3">
            <h2 id="insignias" className={heading}>
                Tus insignias
            </h2>
            {/* Con una semana todavía no hay racha, y perderla no se reclama. */}
            {data!.weeks > 1 && <StreakBadge weeks={data!.weeks} />}
            <p className="text-muted">Cuentan los tickets que cuadran con su total impreso.</p>
            <ul className="grid grid-cols-2 gap-3">
                {badges.map(({ id, ...badge }) => (
                    <MilestoneBadge key={id} {...BADGES[id]} {...badge} />
                ))}
            </ul>
        </section>
    )
}
