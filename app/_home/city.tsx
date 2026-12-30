'use client'

import { useQuery } from '@tanstack/react-query'
import { MapPin } from 'lucide-react'
import { useContext } from 'react'
import { getCities } from '@/src/lib/api'
import { sameCity, saveCity, ServedCities, useCity } from '@/src/lib/city'
import { Control, Select } from '../_ui/field'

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
        <label>
            <Control className="flex-wrap gap-x-2 pl-3">
                <MapPin aria-hidden className="size-5 shrink-0 text-primary-deep" />
                <span className="shrink-0 text-[0.9375rem] text-muted">Precios de</span>
                <Select
                    value={chosen}
                    onChange={(event) => saveCity(event.target.value)}
                    className="basis-32 pl-0!"
                >
                    <option value="">Todas las ciudades</option>
                    {options.map((one) => (
                        <option key={one} value={one}>
                            {one}
                        </option>
                    ))}
                </Select>
            </Control>
        </label>
    )
}
