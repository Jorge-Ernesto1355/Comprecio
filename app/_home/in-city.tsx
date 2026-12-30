'use client'

import type { CityList } from '@/src/lib/api'
import { ServedCities, ServedCity } from '@/src/lib/city'

/** Dice a las pantallas con qué ciudad las escribió el servidor y cuáles se pueden elegir. */
export function InCity({
    city = '',
    cities,
    children,
}: {
    city?: string
    cities?: CityList
    children: React.ReactNode
}) {
    return (
        <ServedCity value={city}>
            <ServedCities value={cities}>{children}</ServedCities>
        </ServedCity>
    )
}
