# Anexo: tickets de México

Qué quedó hecho de cada punto y qué no. **Sin verificar** es lo que no pude comprobar con un ticket real.

## N. Perfiles por cadena

Hay 25 perfiles en `src/lib/tickets/stores/cadenas`, uno por archivo.

- **Verificados con tickets reales: 2.** Ley (2 tickets) y Abarrotera Ávila (3).
- **Sin verificar: 23.** Reconocen la cadena, pero leen con el lector genérico.
- La cadena se reconoce por nombre, razón social y RFC. Si la empresa tiene varias marcas, la app pregunta.
- Se prueban los dos lectores y se usa el que cuadra. Si ninguno cuadra, va a revisión.
- Si baja la tasa de tickets que cuadran, sale en Moderación, pestaña "Lecturas": últimos 14 días contra los
  90 anteriores, con 20 tickets o más en cada lado y una caída de 20 puntos.

Para agregar una cadena: crea su archivo en `cadenas` y corre `npm run cadenas`.

## O. Colección de referencia

Está en `tests/tickets/coleccion`. Tiene 6 tickets reales, sin fotos ni datos personales.

| Cadena           | Tickets | Tienda, fecha, producto, cantidad, precio, descuento y total |
| ---------------- | ------- | ------------------------------------------------------------ |
| Abarrotera Ávila | 3       | Todo bien                                                    |
| Ley              | 2       | Todo bien                                                    |
| Sin nombre       | 1       | Todo bien                                                    |

**Ese resultado no mide qué tan bien lee tickets nuevos:** los 6 se usaron para ajustar el lector. La carpeta
`medida` está vacía hasta que haya más tickets.

## P. Documentos que parecen ticket

| Documento                                                                                          | Qué hace la app                          |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Voucher, recarga, pago de servicio, cotización, etiqueta, folleto, devolución, ticket de otro país | Lo rechaza y dice por qué                |
| Restaurante y gasolina                                                                             | Cuenta en tus gastos, no compara precios |
| Factura, pedido en línea, nota a mano y reimpresión                                                | Lo acepta con un aviso                   |

Probado con texto de ejemplo, no con documentos reales.

## Q. Particularidades mexicanas

- **IVA de 8 % en la frontera:** vigente hasta el 31 de diciembre de 2026. La renovación está anunciada, pero no
  la vi publicada. No afecta a la app: usa el impuesto que imprime el ticket.
- Redondeo, donativo, envío, envase y bolsa cuentan en el total y no se comparan como producto.
- Los nombres regionales solo sirven para buscar; no unen productos.
- Dos medicinas con distinta dosis, presentación o piezas nunca se unen ni se sugieren como iguales.

## R. Calidad y vigencia

| Tipo de producto       | Días que su precio se considera reciente (estimado) |
| ---------------------- | --------------------------------------------------- |
| Frutas y verduras      | 10                                                  |
| Carnes                 | 14                                                  |
| Pan, tortilla, lácteos | 30                                                  |
| Lo demás               | 60                                                  |

- Cada precio muestra fecha, ciudad y cuántas personas lo reportaron. Si no se sabe, dice "Ciudad sin confirmar".
- "El más barato" solo compara dentro de una ciudad. Los precios en línea van aparte.
- La app aprende un nombre cuando 3 personas hacen la misma corrección. Se quita en Moderación, pestaña "Nombres".

## S. Mi lista

`/canasta` suma la lista en cada tienda. Una tienda incompleta lo dice y nunca sale como la más barata. Los
sustitutos se muestran aparte y no se suman. La distancia es a la tienda más cercana de esa cadena.

## T. En la tienda

- La foto y las correcciones se guardan en el teléfono hasta 7 días. Se borran al guardar o descartar el ticket.
- Una foto movida u oscura avisa antes de leer, con la opción de leerla igual. El corte sale de las 6 fotos reales,
  desenfocadas a propósito.
- Si la cámara está negada, queda "Subir una foto".
- **Falta:** probar en un celular real, sobre todo de gama baja, y con un lector de pantalla.

## U. Operación

- **Costo por ticket: $0.** La lectura ocurre en el teléfono, así que no hace falta tope de gasto. Hay límite de
  envíos por teléfono y por red.
- La foto del ticket nunca llega al servidor. Al borrar la cuenta se borran las fotos, la lista y la ciudad de ese
  teléfono. En otro teléfono se quedan hasta que alguien las borre ahí.
- `npm run db:respaldo -- <base>` respalda, restaura en una base temporal y compara. No está programado: hay que
  correrlo o agendarlo.
- La API avisa a `ALERT_URL` con 10 errores en 5 minutos. **Falta que pongas esa dirección.**
- En producción la API no arranca con una base local, de pruebas o de seed.
- Si cambia el modelo de lectura, una prueba falla hasta volver a correr la colección.
