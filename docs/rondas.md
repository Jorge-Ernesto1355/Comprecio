# Rondas

Cada ronda: 40 tiendas, 200 usuarios ficticios, 1,000 productos, 5,000 o más variantes de nombre,
2,000 tickets y unos 20,000 renglones. Semilla fija y distinta por ronda. 60 fotos por ronda.
El OCR es local y no cuesta.

## Metas, medidas en el 20 % apartado

"Antes" es la app como estaba, medida con los datos de la ronda 1. Lo demás es el código final con las
tres rondas cargadas (5,782 tickets), medido otra vez después del anexo de México.

| Meta                                           | Antes     | Ronda 1     | Ronda 2     | Ronda 3     | ¿Cumple? |
| ---------------------------------------------- | --------- | ----------- | ----------- | ----------- | -------- |
| 0 caídas y 0 guardados parciales               | 0 y 0     | 0 y 0       | 0 y 0       | 0 y 0       | Sí       |
| 0 renglones de total, IVA o pago como producto | 11        | 0           | 0           | 0           | Sí       |
| 98 % de uniones correctas                      | 84.63 %   | 99.08 %     | 99.28 %     | 99.23 %     | Sí       |
| Renglones que dejó sin unir                    | 50.35 %   | 52.22 %     | 54.32 %     | 56.12 %     | Sin meta |
| 97 % de precios correctos, texto legible       | 100 %     | 100 %       | 100 %       | 100 %       | Sí       |
| Precios correctos contando también lo ilegible | no medido | 100 %       | 100 %       | 99.91 %     | Sin meta |
| 99 % de tickets que no cuadran, detectados     | 100 %     | **90.91 %** | **90.24 %** | **85.19 %** | **No**   |
| 0 tickets idénticos contados dos veces         | 0         | 0           | 0           | 0           | Sí       |
| Búsqueda local, p95 menor a 500 ms             | 4 ms      | 9 ms        | 10 ms       | 9 ms        | Sí       |
| Tienda correcta                                | 79.16 %   | 100 %       | 100 %       | 100 %       | Sin meta |
| Fecha correcta                                 | 95.83 %   | 97.55 %     | 99.49 %     | 99.51 %     | Sin meta |

**La meta que no se cumple.** Los casos sin aviso son de dos tipos: precios impresos como "$ 19 00", que la app
lee bien, y tickets con redondeo o bolsa. Antes del anexo esos no cuadraban y la app avisaba. Ahora anota el
cargo impreso, la suma cuadra y no hay nada que avisar, así que este porcentaje bajó (antes 100, 92.68 y 96.30 %).
Tickets con un número malo y sin aviso: 0 en las tres rondas. Para contarlo ajusté el medidor: un cargo que está
impreso en el papel y que la app no publica ya no cuenta como error.

**Cómo leer estos números.** Solo cuentan renglones que la app publicó: entre 78 % y 83 % de todos. Los
demás esperan la revisión de la persona. En los datos simulados nadie corrige a mano.

**Más de la mitad sin unir** es a propósito: los tickets cortan el nombre ("PASTA DENT COLGATE TOTAL 1")
y sin el tamaño no es seguro. Se ofrecen como "Puede ser el mismo producto".

## Otras rutas, con las tres rondas cargadas (p95)

Mis tickets 9 ms, ficha 13 ms, búsqueda con falta 23 ms, inicio 77 ms, populares 112 ms, categorías
123 ms y una categoría 150 ms.

## Causas raíz y arreglos

**Ronda 1. Que nada falso se guarde**

- Recargas, comisiones, RFC y teléfonos se publicaban como productos: ahora se filtran.
- Se unían nombres sin tamaño: ahora, con duda, no se unen.
- Un pago de servicio cerraba la lista antes de tiempo.
- Moneda extranjera se guardaba como pesos: ahora se rechaza.
- Tiendas mexicanas, razones sociales y fechas cortas o con mes en letras.

**Ronda 2. Precisión**

- Precio por litro, kilo o pieza, sin comparar unidades distintas.
- La condición de la oferta (2x1, 3x2, socio, mayoreo…) se guarda aparte.
- Impuesto sumado al final: avisa y no compara esos precios.
- Si la suma no cuadra, señala el renglón y ofrece el valor que la hace cuadrar.
- Una unión equivocada se puede deshacer.
- Bodega Aurrera salía como Walmart, porque comparten razón social.

**Ronda 3. Abuso y pantallas**

- Un solo teléfono podía cambiar el precio de todos a casi el doble: ahora espera confirmación.
- La búsqueda perdona dos letras volteadas ("lehce").
- La ficha explica cuando hay un precio más bajo pero viejo.

**Después de las rondas**

- Precios cambiados de lugar: se comparan con lo que otros pagan. Precios malos publicados en las tres
  rondas: de 21 a 11. Con dos importes cambiados a propósito en tickets limpios detecta entre 65 % y 71 %,
  con 1 falsa alarma en 32,662 pares de renglones.
- Cinco cuentas de acuerdo ya no cambian el precio.
- Dos tickets lado a lado: 234 de 235 renglones leídos (antes 2 de 101, con otra forma de contar).
- Un ticket en dos fotos: 138 de 138 renglones, sin repetir.
- Tickets de hasta 1,000 renglones, cuentas, permisos, reportes y moderación.

## Pendientes

1. Precios cambiados de lugar cuando nadie ha comprado ninguno de los dos productos.
2. Seis cuentas de acuerdo, repartidas en tres días, todavía le ganan a tres honestas. También si son las primeras en subir un producto. Un administrador puede ignorarlas.
3. Dos tickets uno encima del otro en la misma foto: avisa, pero no siempre los separa.
4. Un ticket con impuesto aparte en varias fotos queda por revisar.
5. Deshacer uniones no tiene pantalla.
6. Escaneo sin probar en un teléfono real ni HEIC en iPhone.
7. Al quitar datos de prueba pueden quedar unos pocos productos vacíos, sin precio (41 en la prueba).

## Comandos

La base debe ser local. La API de pruebas corre en el puerto 4100 con `COMPRECIO_ENV=development` y
`DATABASE_URL` apuntando a `comprecio_rondas_test`.

En la web, con la ronda 1, 2 o 3:

```sh
npm run rondas -- 1 normales   # solo tickets limpios
npm run rondas -- 1 sucios     # solo los que traen problemas
npm run rondas -- 1            # todos
RONDAS_DB=postgresql://localhost:5440/comprecio_rondas_test npm run rondas:medir -- 1
npm run rondas:fotos -- 1      # guarda las lecturas y no las repite
npm run rondas:abuso
```

Para medir, carga la ronda completa: los tickets repetidos se reconocen junto a su original, y al cargar
solo los sucios ese original falta.

En el backend, con `DATABASE_URL` en la misma base:

```sh
npm run products:regroup               # después de cargar
npm run rondas:quitar                  # solo cuenta
npm run rondas:quitar -- --aplicar     # quita solo los datos de las rondas
```
