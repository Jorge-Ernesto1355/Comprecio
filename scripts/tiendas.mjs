/**
 * Actualiza `public/tiendas.json` con las sucursales de OpenStreetMap (licencia ODbL: la pantalla
 * debe decir de dónde salen). Uso: `node scripts/tiendas.mjs`
 */
import { writeFileSync } from 'node:fs'

// Los nombres son los que usa el servidor al comparar precios.
const CHAINS = [
    ['Walmart', /^wal-?mart/i],
    ['Bodega Aurrera', /^(mi )?(bodega )?aurr?er/i],
    ['Soriana', /^soriana/i],
    ['Ley', /^(casa |super )?ley( |$)/i],
    ['Chedraui', /^(selecto )?chedraui/i],
    ['Merza', /^merza/i],
    ['Kiosko', /^kiosko/i],
    ['Oxxo', /^oxxo( |$)/i],
    ['7-Eleven', /^7-eleven/i],
    ['Tiendas 3B', /^tiendas 3b/i],
    ["Sam's Club", /^sam'?s/i],
    ['Costco', /^costco/i],
    ['H-E-B', /^h-?e-?b$/i],
    ['La Comer', /^(la comer|fresko|city market)/i],
    ['Alsuper', /^alsuper/i],
    ['Calimax', /^calimax/i],
    ['Farmacia Guadalajara', /^farmacias? guadalajara/i],
]
const NAMES =
    "Walmart|Aurrer|Mi Bodega|Soriana|Casa Ley|Super Ley|Ley|Chedraui|Merza|Kiosko|Oxxo|OXXO|7-Eleven|Tiendas 3B|Sam's|Costco|H-E-B|HEB|La Comer|Fresko|City Market|Alsuper|Calimax|Farmacia"

const query = `[out:csv(::lat,::lon,"brand","name";false;"|")][timeout:90];
area["ISO3166-1"="MX"][admin_level=2]->.mx;
(
  nwr["shop"~"^(supermarket|convenience|wholesale|department_store|grocery)$"]["brand"](area.mx);
  nwr["shop"~"^(supermarket|convenience|wholesale|department_store|grocery)$"]["name"~"^(Bodega |${NAMES})"][!"brand"](area.mx);
  nwr["amenity"="pharmacy"]["brand"~"Guadalajara"](area.mx);
);
out center;`

const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'user-agent': 'price-compare-dev/1.0' },
    body: new URLSearchParams({ data: query }),
})
if (!response.ok) throw new Error(`OpenStreetMap respondió ${response.status}`)

const stores = Object.fromEntries(CHAINS.map(([name]) => [name, []]))
for (const line of (await response.text()).trim().split('\n')) {
    const [lat, lon, brand, name] = line.split('|')
    const chain = CHAINS.find(([, pattern]) => pattern.test(brand || name))?.[0]
    if (!chain || !Number(lat) || !Number(lon)) continue
    // Cuatro decimales son unos 11 metros.
    const point = [Number(lat), Number(lon)].map((value) => Math.round(value * 1e4) / 1e4)
    // Muchas están dos veces, como punto y como edificio.
    const twin = stores[chain].some(
        ([a, b]) => Math.abs(a - point[0]) < 0.0006 && Math.abs(b - point[1]) < 0.0006,
    )
    if (!twin) stores[chain].push(point)
}
for (const list of Object.values(stores)) list.sort((a, b) => a[0] - b[0] || a[1] - b[1])
const total = Object.values(stores).flat().length
// Overpass a veces corta la respuesta: mejor conservar el archivo anterior.
if (total < 5000) throw new Error(`Solo llegaron ${total} tiendas; no se cambió nada`)

const date = new Date().toISOString().slice(0, 10)
writeFileSync(
    new URL('../public/tiendas.json', import.meta.url),
    JSON.stringify({ date, stores }) + '\n',
)
console.log(
    total,
    Object.entries(stores)
        .map(([name, list]) => `${name} ${list.length}`)
        .join(', '),
)
