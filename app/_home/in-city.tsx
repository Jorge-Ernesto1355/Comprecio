'use client'

import { ServedCity } from '@/src/lib/city'

/** Dice a las pantallas con qué ciudad las escribió el servidor. */
export function InCity({ city, children }: { city: string; children: React.ReactNode }) {
    return <ServedCity value={city}>{children}</ServedCity>
}
