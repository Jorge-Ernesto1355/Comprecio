# Mapa de Comprecio

Solo tiendas de México y pesos mexicanos.

## El camino de un precio

| Paso             | Qué pasa                                                                                                          | Dónde está                                        |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| 1. Foto          | Se elige o se toma. Se rechaza lo que no es imagen, lo dañado y lo de más de 30 MB. La foto no sale del teléfono. | `src/lib/tickets/client.ts`, `image.ts`           |
| 2. Lectura (OCR) | Un modelo gratuito lee la foto dentro del teléfono. No hay IA de pago ni llamadas a otro servicio.                | `ocr.worker.ts`, `model.ts`                       |
| 3. Renglones     | Separa tienda, fecha, productos, descuentos, impuestos, total y pagos. Quita cargos y datos personales.           | `parse.ts`, `header.ts`                           |
| 4. Revisión      | Marca dudas: suma que no cuadra, importe raro, dos tickets, impuesto aparte. La persona corrige antes de guardar. | `draft.ts`, `problems.ts`, `app/tickets/escanear` |
| 5. Guardar       | Queda en el teléfono y se manda a la API. Sin internet, espera y se manda después.                                | `storage.ts`, `sync.ts`                           |
| 6. API           | Valida con Zod y guarda el ticket completo o nada. El mismo `clientId` no se duplica.                             | backend `modules/tickets`                         |
| 7. Producto      | Convierte el nombre en una clave (marca, tamaño, variante). Con duda, no lo une.                                  | backend `products/domain/normalize.ts`, `size.ts` |
| 8. Precio        | Toma el más reciente de cada tienda, sin los que la mayoría desmiente. Marca oferta y antigüedad.                 | backend `latestPrices.ts`                         |
| 9. Pantalla      | Más barato, precio por litro, kilo o pieza, historial y productos parecidos.                                      | `app/productos/[id]`                              |

## Base de datos

`Device` (teléfono anónimo) → `Ticket` → `TicketItem` → `Product`. `ProductSplit` guarda las uniones
deshechas a mano. El dinero es `Decimal`. No hay triggers ni RLS: solo la API entra a la base.

## Rutas de la API

`POST/GET /tickets`, `DELETE /tickets/:clientId`, `GET /home`, `GET /home/month`,
`GET /products/popular | search | categories | categories/:slug | :id/prices`.
Las de tickets e inicio piden el token del teléfono. Las de productos son públicas.

## Funciones

| Función                                             | Estado                                                     |
| --------------------------------------------------- | ---------------------------------------------------------- |
| Escanear, revisar, corregir y guardar               | Completa. No probada en un teléfono real.                  |
| Guardar sin internet y sincronizar                  | Completa                                                   |
| Búsqueda, categorías, ficha, comparación, historial | Completa                                                   |
| Precio por litro, kilo o pieza                      | Completa cuando el nombre dice el tamaño                   |
| Ofertas con su condición                            | Completa. Condiciones que no conoce salen como "En oferta" |
| Tiendas cercanas                                    | Completa. Datos de OpenStreetMap: pueden faltar tiendas    |
| Recuperar tickets en otro teléfono                  | Completa, con enlace privado                               |
| Deshacer una unión                                  | A medias: por comando (`products:separar`), sin pantalla   |
| Dos tickets en una foto                             | A medias: avisa; si están lado a lado no los lee           |
| Tickets de más de 200 renglones                     | A medias: quedan en el teléfono, la API no los acepta      |
| Foto del producto                                   | A medias: solo se ve en el teléfono que la puso            |
| Ticket largo en varias fotos                        | Faltante                                                   |
| Código de barras                                    | Faltante                                                   |
| Cuentas, roles, perfil y moderación                 | Faltante: la app usa un teléfono anónimo                   |
| Funciones simuladas                                 | Ninguna encontrada                                         |
