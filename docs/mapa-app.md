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
deshechas a mano. `Account` junta varios teléfonos y guarda el permiso. `PriceReport` son los reportes y
`ModerationAction` lo que hizo cada moderador, para poder deshacerlo. El dinero es `Decimal`. No hay triggers ni RLS: solo la API entra a la base.

## Rutas de la API

`POST/GET /tickets`, `DELETE /tickets/:clientId`, `GET /home`, `GET /home/month`,
`GET /products/popular | search | categories | categories/:slug | :id/prices`. `popular` alimenta «Los más
escaneados» del inicio: 60 días, con `category` o `near=1&city=`.
`GET /tickets/:clientId/review` (ahorro contra el promedio de la ciudad, qué estaba más barato y qué subió) y `GET /usual` (lo comprado seguido).
`POST /tickets/check`, `/account` (crear, entrar, salir, recuperar, borrar), `POST /reports` y
`/moderation` (reportes, acciones, deshacer, cuentas). Las de tickets, inicio, cuenta y reportes piden el
token del teléfono. Las de moderación piden además el permiso. Las de productos son públicas.

## Funciones

| Función                                                 | Estado                                                     |
| ------------------------------------------------------- | ---------------------------------------------------------- |
| Revisa tu súper: resultado al guardar y lista propuesta | Completa. No probada en un teléfono real.                  |
| Escanear, revisar, corregir y guardar                   | Completa. No probada en un teléfono real.                  |
| Guardar sin internet y sincronizar                      | Completa                                                   |
| Búsqueda, categorías, ficha, comparación, historial     | Completa                                                   |
| Precio por litro, kilo o pieza                          | Completa cuando el nombre dice el tamaño                   |
| Ofertas con su condición                                | Completa. Condiciones que no conoce salen como "En oferta" |
| Tiendas cercanas                                        | Completa. Datos de OpenStreetMap: pueden faltar tiendas    |
| Recuperar tickets en otro teléfono                      | Completa, con enlace privado                               |
| Deshacer una unión                                      | A medias: por comando (`products:separar`), sin pantalla   |
| Dos tickets en una foto                                 | Completa lado a lado. Uno encima del otro: avisa           |
| Tickets de más de 200 renglones                         | Completa hasta 1,000 renglones                             |
| Foto del producto                                       | A medias: solo se ve en el teléfono que la puso            |
| Ticket largo en varias fotos                            | Completa. Las fotos deben repetir unos renglones           |
| Aviso de precios cambiados de lugar                     | A medias: hay que conocer el precio de uno de los dos      |
| Cuenta, perfil y recuperar con código                   | Completa. Es opcional y no pide correo                     |
| Permisos USER, MODERATOR y ADMIN                        | Completa                                                   |
| Reportar un precio y moderación                         | Completa. Todo se puede deshacer                           |
| Precios por ciudad y en línea aparte                    | Completa                                                   |
| Mi lista: total en cada tienda                          | Completa. Se guarda solo en el teléfono                    |
| Ticket a medias y foto sin señal                        | Completa                                                   |
| Aviso de foto movida u oscura                           | Completa. Ajustada con 6 fotos                             |
| Aviso de cadena que cambió su ticket                    | Completa. Necesita 20 tickets por cadena                   |
| Código de barras                                        | Faltante                                                   |
| Funciones simuladas                                     | Ninguna encontrada                                         |
