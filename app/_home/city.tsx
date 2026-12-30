'use client'

import { useQuery } from '@tanstack/react-query'
import { MapPin } from 'lucide-react'
import { useContext } from 'react'
import { getCities } from '@/src/lib/api'
import { sameCity, saveCity, ServedCities, useCity } from '@/src/lib/city'

/** De qué ciudad se ven los precios. No aparece mientras no haya ninguna que elegir. */
export function CityPicker() {
    const city = useCity()
    const { data } = useQuery({
        queryKey: ['cities'],
        queryFn: ({ signal }) => getCities(signal),
        initialData: useContext(ServedCities),
        initialDataUpdatedAt: 0,
    })
    const known = data?.map((one) => one.city) ?? []
    // La elegida sigue en la lista aunque todavía no tenga precios.
    const options = city && !known.some((one) => sameCity(one, city)) ? [city, ...known] : known
    if (!options.length) return null
    const chosen = options.find((one) => sameCity(one, city)) ?? ''
    return (
        <label className="flex min-h-12 flex-wrap items-center gap-x-2 rounded-xl border border-edge bg-surface px-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary">
            <MapPin aria-hidden className="size-5 shrink-0 text-primary-deep" />
            <span className="shrink-0 text-[0.9375rem] text-muted">Precios de</span>
            <select
                value={chosen}
                onChange={(event) => saveCity(event.target.value)}
                className="min-h-12 min-w-0 flex-1 basis-32 bg-transparent font-semibold text-ellipsis focus-visible:outline-none"
            >
                <option value="">Todas las ciudades</option>
                {options.map((one) => (
                    <option key={one} value={one}>
                        {one}
                    </option>
                ))}
            </select>
        </label>
    )
}
