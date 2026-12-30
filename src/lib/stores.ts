/** Sucursales cercanas. La distancia se calcula en el teléfono: su ubicación no se envía. */
import * as z from 'zod/mini'

const point = z.tuple([z.number(), z.number()])
const file = z.object({ date: z.string(), stores: z.record(z.string(), z.array(point)) })
export type StoreFile = z.infer<typeof file>
type Point = z.infer<typeof point>

/** Más lejos que esto ya no es cerca. */
const MAX_KM = 30

export async function loadStores(signal?: AbortSignal): Promise<StoreFile> {
    const response = await fetch('/tiendas.json', { signal })
    if (!response.ok) throw new Error('No se pudieron cargar las tiendas')
    return file.parse(await response.json())
}

/** Kilómetros en línea recta. */
export function distance([lat1, lon1]: Point, [lat2, lon2]: Point) {
    const rad = Math.PI / 180
    const h =
        Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
        Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2
    return 12_742 * Math.asin(Math.sqrt(h))
}

/** La sucursal más cercana de cada cadena, de cerca a lejos. */
export function nearest({ stores }: StoreFile, here: Point) {
    return Object.entries(stores)
        .flatMap(([store, points]) => {
            const [best] = points
                .map((at) => ({ store, at, km: distance(here, at) }))
                .sort((a, b) => a.km - b.km)
            return best && best.km <= MAX_KM ? [best] : []
        })
        .sort((a, b) => a.km - b.km)
}

export const readableDistance = (km: number) =>
    km < 0.95 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km.toFixed(1)} km`

/** Abre el mapa con la ruta; solo lleva a dónde va, no desde dónde. */
export const directions = ([lat, lon]: Point) =>
    `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`

/** Falla con el código del navegador: 1 es que no se dio permiso. */
export const whereAmI = () =>
    new Promise<Point>((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error('Sin ubicación'))
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => resolve([coords.latitude, coords.longitude]),
            reject,
            { timeout: 15_000, maximumAge: 300_000 },
        )
    })
