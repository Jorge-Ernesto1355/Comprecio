# Rendimiento

30 de diciembre de 2026. Rama `mision/rendimiento` en la web y en la API, sin publicar.

## Cómo se midió

Build de producción (`next build` y `next start`), Lighthouse 12 móvil, 3 corridas por página y se anota la mediana. Una sola computadora no imita bien una red real, así que hay tres modos:

- **Red frenada**: el navegador carga de verdad con red 4G lenta y procesador 4 veces más lento. Es lo más parecido a lo que ve una persona.
- **Con distancia**: el modo normal de Lighthouse, con 80 ms agregados a cada petición de la web, como un servidor lejano. Se usa para comparar con la meta.
- **Local**: el modo normal sin distancia. Todo llega en unos 40 ms y Lighthouse le carga al LCP todo el JavaScript de la página. Es el más severo y varía hasta 500 ms de una corrida a otra.

La web original se midió con la API ya mejorada en «con distancia», por lo que ahí la diferencia es solo de la web.

## Resultados (móvil)

Todas las cifras de tiempo son milisegundos.

| Página | Métrica | Antes | Después | Meta |
| --- | --- | --- | --- | --- |
| Inicio | LCP, red frenada | 1528 | 1527 | 2500 |
| | LCP, con distancia | 2328 | 2330 | 2500 |
| | LCP, local | 3398 | **2790** | 2500 |
| | CLS (el peor) | 0.058 | 0.001 | 0.1 |
| | TBT (el peor) | 12 | 24 | 200 |
| | Peso total / JavaScript | 354 / 278 KB | 295 / 219 KB | |
| Categoría | LCP, red frenada | 4247 | 1507 | 2500 |
| | LCP, con distancia | 3538 | 2333 | 2500 |
| | LCP, local | 3549 | **2638** | 2500 |
| | CLS (el peor) | 0.070 | 0 | 0.1 |
| | TBT (el peor) | 39 | 30 | 200 |
| | Peso total / JavaScript | 354 / 267 KB | 291 / 208 KB | |
| Detalle | LCP, red frenada | 4364 | 1517 | 2500 |
| | LCP, con distancia | 3727 | 2329 | 2500 |
| | LCP, local | 3607 | **2780** | 2500 |
| | CLS (el peor) | 0.082 | 0 | 0.1 |
| | TBT (el peor) | 35 | 26 | 200 |
| | Peso total / JavaScript | 351 / 279 KB | 291 / 218 KB | |
| Tiendas cercanas | LCP, red frenada | 1537 | 1535 | 2500 |
| | LCP, con distancia | 2185 | 2332 | 2500 |
| | LCP, local | 2934 | **2627** | 2500 |
| | CLS | 0 | 0 | 0.1 |
| | TBT (el peor) | 28 | 23 | 200 |
| | Peso total / JavaScript | 333 / 268 KB | 273 / 209 KB | |
| Escaneo | LCP, red frenada | 1777 | 1542 | 2500 |
| | LCP, con distancia | 3419 | 2326 | 2500 |
| | LCP, local | 3552 | **2777** | 2500 |
| | CLS | 0 | 0 | 0.1 |
| | TBT (el peor) | 39 | 22 | 200 |
| | Peso total / JavaScript | 368 / 301 KB | 289 / 222 KB | |
| Búsqueda | De la última tecla a los resultados | 371 | 368 | |

En negritas, lo que no llega a la meta en ese modo. Las imágenes pesan 0 KB por red en todas las páginas y la fuente 48 KB.

La búsqueda no es una página: es la lista que se abre en el inicio. Se midió con red de 150 ms y procesador 4 veces más lento. Quedó igual; 200 ms son la espera a que la persona deje de escribir.

Elemento LCP: en el inicio, «Compara precios, escanea tickets…»; en la categoría, su título; en el detalle, «Son precios de varios lugares…»; en tiendas, «Pueden faltar tiendas…»; en el escaneo, «Al guardar solo compartimos…». Siempre es texto.

### API

Tiempo local de respuesta, con 26 000 productos y 62 000 renglones.

| Ruta | Antes | Después |
| --- | --- | --- |
| Más escaneados | 105 ms | 30 ms |
| Lista de categorías | 116 ms | 11 ms |
| Una categoría | 194 ms (60 productos) | 34 ms (20 productos) |

## Qué cambió

Un commit por tipo de mejora.

- **Código sin uso**: fuera `sileo` y `motion`, 45 KB que nadie usaba.
- **Datos desde el servidor**: ficha, categoría y lista de categorías llegan con los precios ya escritos. El servidor guarda la respuesta 60 s y el teléfono la confirma al abrir, así que un cambio de precio se ve en esa misma visita. Si la API falla o tarda más de 1.5 s, la página pide los datos desde el teléfono, como antes.
- **Ciudad**: se copia a una cookie para que la primera pantalla ya sea la correcta. Se borra al salir de la cuenta.
- **Saltos de la página**: el selector de ciudad y el botón de la foto ya tienen su lugar desde el principio.
- **Escáner**: la revisión del ticket se baja después de la pantalla. El lector y sus modelos ya se bajaban solo al leer.
- **Validación**: `zod/mini` en lugar de `zod`, con las mismas reglas: 16 KB menos por página.
- **Fotos**: solo hay fotos del teléfono. La del producto se guarda en WebP a 288 px (se ve a 96). La del ticket se muestra con una miniatura WebP de 800 px; al ampliar y en los recortes se usa la original, y el lector también lee la original. Safari no crea WebP y recibe JPEG.
- **Listas**: categorías y «Mis tickets» de 20 en 20. Las categorías se paginan con cursor desde la base. Al volver de una ficha siguen la posición, los productos cargados, la ciudad y la búsqueda.
- **Escaneo**: el texto aparece sin esperar su animación la primera vez.
- **Caché**: archivos con hash, un año e `immutable`. Páginas públicas, 60 s y siempre preguntan antes de reusar. Productos en la API, `no-cache` con ETag. Todo lo personal, `no-store`.
- **Compresión**: gzip en la web, y gzip o Brotli en la API para respuestas de más de 1 KB.

Ya cumplía y no se tocó: Inter variable, una sola familia, subconjunto latin y `swap`. Se revisaron a la vista á, é, í, ó, ú, ü, ñ, ¿, ¡ y $.

## Qué se revirtió o corrigió

- Importar `zod` por partes (`import * as z`): no bajó ni 1 KB. Revertido.
- Next puso un año de `stale-while-revalidate` al inicio, y Chrome podía abrir una página vieja después de publicar. Se detectó en el recorrido y se corrigió.

## Qué no se cumplió

- **LCP de 2.5 s en el modo local**: quedó entre 2.63 y 2.79 s. React y Next pesan unos 132 KB comprimidos y no se pueden quitar. En los otros dos modos sí se cumple.
- **Tiendas cercanas, con distancia**: subió de 2185 a 2332 ms aunque pesa 60 KB menos. No encontré la causa; sigue dentro de la meta.
- **Inicio**: casi no cambió en los dos modos que ya cumplían.
- **INP**: necesita visitas reales; no hay dato.
- **PageSpeed Insights**: necesita una dirección pública; no se ha corrido.

## Qué se comprobó

- Web: tipos, lint, 564 pruebas y build. API: tipos, lint, formato y 403 pruebas.
- Recorrido en un Chrome real, a 390 px y con datos ficticios: crear cuenta, salir, iniciar sesión, buscar, ver una ficha y regresar, leer una foto, guardar el ticket y recuperarlo.
- Capturas antes y después de 10 pantallas a 390 y 1280 px: 0.00 % de puntos distintos. Se tomaron sin animaciones y al inicio de cada página.
- Sin errores de consola, imágenes rotas ni archivos 404 en ese recorrido.
- No se probó en un teléfono físico ni en Safari.

## Antes de publicar

1. Aplicar en la API la migración `20261230230000_product_category`. Solo agrega una columna y un índice.
2. Correr enseguida `npm run products:regroup`. Hasta entonces, todos los productos que ya existen salen en «Otros».
3. Publicar primero la API y después la web.
4. Si el hosting o un CDN pone su propio caché, comprobar que respete `no-store` y `private`.
