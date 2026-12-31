# Componentes de otras librerías

30 de diciembre de 2026, rama `feature/componentes`. Todo es código copiado y adaptado, con licencia
MIT, sin cuentas, llaves ni funciones de pago.

## Qué se usa

| Componente                                               | Librería         | Enlace                                               | Licencia | Dónde se usa                                     | Qué se adaptó                                                                                             |
| -------------------------------------------------------- | ---------------- | ---------------------------------------------------- | -------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Button (`app/_ui/button.tsx`)                            | coss ui          | [button](https://coss.com/ui/docs/components/button) | MIT      | Toda la app                                      | Colores de Comprecio, 48 px de alto o más, sin `tailwind-merge`                                           |
| Card (`card.tsx`)                                        | coss ui          | [card](https://coss.com/ui/docs/components/card)     | MIT      | Toda la app                                      | Cinco tonos; puede ser enlace o renglón                                                                   |
| Input, Select, Checkbox (`field.tsx`)                    | coss ui          | [input](https://coss.com/ui/docs/components/input)   | MIT      | Cuenta, buscador, ciudad, historial y corrección | Por dentro son los controles del teléfono                                                                 |
| Alert, Badge, Empty, Skeleton, Progress                  | coss ui          | [componentes](https://coss.com/ui)                   | MIT      | Avisos, etiquetas, vacíos, carga y lectura       | Textos y colores; la carga late en vez de moverse de lado                                                 |
| LineChart (`app/_ui/bklit`, `charts.tsx`)                | bklit            | [bklit.com](https://bklit.com)                       | MIT      | Producto: «Cómo ha cambiado el precio»           | Eje desde $0, huecos de más de 62 días cortados, fecha, tienda y precio al tocar, la página sigue bajando |
| BarChart (igual)                                         | bklit            | [bklit.com](https://bklit.com)                       | MIT      | Mis tickets: «Tu gasto por mes»                  | Aparece con 3 meses o más con gasto; toca un mes para ver la cifra                                        |
| MilestoneBadge, StreakBadge (`milestone.tsx`)            | Trophy UI        | [ui.trophy.so](https://ui.trophy.so)                 | MIT      | Mi cuenta: «Tus insignias»                       | El anillo marca lo que falta; racha por semanas; lo pendiente va en gris legible, no transparente         |
| VoiceButton y ondas de LiveWaveform (`voice-button.tsx`) | ElevenLabs UI    | [ui.elevenlabs.io](https://ui.elevenlabs.io)         | MIT      | Buscador, en el inicio y en el panel             | Ondas con CSS: las originales abren el micrófono otra vez solo para dibujar                               |
| CSSBox (`css-box.tsx`)                                   | Fancy Components | [fancycomponents.dev](https://fancycomponents.dev)   | MIT      | Página 404                                       | Sin `motion`; una vuelta y se gira con el dedo                                                            |
| TextHighlighter (clase `highlight`)                      | Fancy Components | [fancycomponents.dev](https://fancycomponents.dev)   | MIT      | «Ticket guardado»                                | Solo CSS                                                                                                  |

### Hecho aquí: carrusel con profundidad

`app/_ui/depth-carousel.tsx`, en «Lo que más compras» del inicio. Se buscó en las cinco librerías:

- Fancy Components: `box-carousel` es un cubo y `simple-carousel` es plano.
- ElevenLabs UI: su `carousel` es plano y pide otra dependencia.
- bklit, Trophy UI y coss ui no tienen uno.

Fuera de ellas, [React Bits](https://reactbits.dev/components/depth-carousel) y
[Motion Brew](https://motion-brew.com/components/depth-carousel) tienen uno con ese nombre, pero es
para fotos, no para tarjetas con precio y enlace. No se copió código de ninguno. El de aquí no agrega
dependencias, no avanza solo y sin animaciones cambia de golpe.

`ui.elevenlabs.io` rechazó la visita automática (error 429). Se leyó su código oficial en
`github.com/elevenlabs/ui`, no la página.

Dependencias nuevas: `@base-ui/react`, `class-variance-authority`, `motion`, `d3-array`, `d3-scale`
y `d3-shape`. Las últimas cuatro solo se descargan con las gráficas.

### Filtros en píldora: se reutilizó `Button`

En «Los más escaneados» del inicio. No hay grupo de píldoras en `app/_ui`; `Button` con `aria-pressed`,
redondo y en una fila que se desliza (desde `md`, en varias filas), hace lo necesario. De las librerías, coss ui tiene `Toggle Group`,
que no hace falta copiar para elegir un filtro. bklit, Trophy UI, ElevenLabs UI y Fancy Components no
tienen uno.

## Oportunidades

El peso es comprimido, sin contar React.

| Pantalla        | Problema de la persona             | Componente             | Peso                 | Decisión y motivo                                                                 |
| --------------- | ---------------------------------- | ---------------------- | -------------------- | --------------------------------------------------------------------------------- |
| Producto        | No se ve si el precio sube o baja  | bklit LineChart        | 110 KB, al acercarse | Sí. Con 1 o 2 precios queda la frase                                              |
| Mis tickets     | No se ve en qué meses se gastó más | bklit BarChart         | Los mismos 110 KB    | Sí, desde 3 meses                                                                 |
| Producto        | Comparar tiendas                   | bklit BarChart         | 105 KB               | No: la lista ordenada ya lo dice, con fecha y ciudad                              |
| Mi cuenta       | No se nota que ayudar sirve        | Trophy MilestoneBadge  | Menos de 3 KB        | Sí, calculado en el servidor                                                      |
| Buscador        | Escribir cuesta trabajo            | ElevenLabs VoiceButton | Menos de 2 KB        | Sí, con el dictado del navegador                                                  |
| Mi lista        | Dictar toda la lista               | —                      | —                    | No: separar productos y cantidades de una frase falla seguido y mete cosas de más |
| 404             | Salía en inglés                    | Fancy CSSBox           | Menos de 1 KB        | Sí                                                                                |
| Ticket guardado | Confirmar sin estorbar             | Fancy TextHighlighter  | Solo CSS             | Sí                                                                                |

## Descartado

| Qué                                                   | Por qué                                                                                  |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| coss Dialog y Drawer (25 y 39 KB)                     | El panel actual ya abre el teclado del iPhone en el mismo toque y se cierra con «atrás»  |
| coss Select, Autocomplete y Number Field (14 a 55 KB) | La lista nativa del teléfono es más fácil de usar con el pulgar; el buscador ya funciona |
| coss Toast (26 KB)                                    | Un aviso que se va solo no da tiempo de leer                                             |
| Studio de bklit                                       | Es de paga                                                                               |
| Tablas de posiciones y puntos de Trophy               | Premian cantidad, no aportes correctos                                                   |
| Números animados de Fancy                             | Ya hay `RollingNumber`                                                                   |
| Física, textos que siguen el cursor y similares       | Pesan, distraen o no sirven en un teléfono                                               |

## Voz: quién entiende lo que se dice

Se usa el dictado del navegador (`es-MX`). No cuesta y no pide llave, pero **el audio lo procesa el
navegador: Chrome lo manda a Google y Safari a Apple**. La pantalla lo dice mientras escucha. Donde no
existe, como en Firefox, el botón no aparece y se escribe como siempre.

Si hiciera falta más precisión, estas son las opciones de pago. Son precios de lista en dólares por
minuto tomados de comparadores de terceros, no de las páginas oficiales; hay que confirmarlos.

| Servicio                      | Archivo completo | En vivo           |
| ----------------------------- | ---------------- | ----------------- |
| Dictado del navegador         | Gratis           | Gratis            |
| ElevenLabs Scribe v2          | 0.0037           | 0.0065            |
| Deepgram Nova-3 (multilingüe) | 0.0052           | 0.0092            |
| OpenAI gpt-transcribe         | 0.0045           | 0.017             |
| Google Speech-to-Text V2      | 0.016            | Sin dato separado |

Una búsqueda de 5 segundos costaría menos de 0.002 dólares. No encontramos medidas de precisión con
español de México. Fuentes: [Audo](https://audo.ai/guides/speech-to-text-api-pricing),
[Transcription Index](https://transcriptionindex.com/transcription-apis/) y
[Sully](https://www.sully.ai/blog/speech-to-text-api-pricing).

## Insignias

Las calcula el servidor en `GET /api/v1/achievements`, una ruta nueva de solo lectura en la rama
`feature/insignias` de ComprecioBackend. No cambia rutas ni la base. **Mientras esa rama no se una, la
sección no aparece.**

- Cuenta un ticket si trae tienda y la suma de sus renglones da el total impreso. Uno repetido cuenta
  una vez y lo que oculta moderación deja de contar.
- La racha usa la hora del servidor, no la fecha del ticket. Se enseña desde 2 semanas y perderla no
  se reclama.
- No se guarda nada: si se borra un ticket, una insignia puede volver a quedar pendiente.
- Con 5,000 tickets y 100,000 renglones contesta en unos 65 ms.

## Peso y velocidad

Compilado con `npm run build`, en Chromium, con 4G lenta y procesador 4 veces más lento. Mediana de 3
visitas con datos ficticios.

| Página    | LCP antes | LCP ahora | JavaScript antes | JavaScript ahora |
| --------- | --------- | --------- | ---------------- | ---------------- |
| Inicio    | 0.7 s     | 1.9 s     | 209 KB           | 218 KB           |
| Categoría | 2.1 s     | 1.1 s     | 199 KB           | 205 KB           |
| Producto  | 2.0 s     | 0.8 s     | 209 KB           | 215 KB           |
| Tiendas   | 0.7 s     | 0.8 s     | 199 KB           | 204 KB           |
| Escanear  | 0.7 s     | 0.8 s     | 212 KB           | 224 KB           |
| Tickets   | 2.1 s     | 2.1 s     | 204 KB           | 219 KB           |
| Mi lista  | 0.7 s     | 0.8 s     | 201 KB           | 207 KB           |
| Mi cuenta | 1.8 s     | 1.9 s     | 227 KB           | 235 KB           |

Todas quedan bajo 2.5 s. No es la misma forma de medir que en `rendimiento.md`, así que no se comparan
entre sí. Las mejoras de Categoría y Producto pueden venir de páginas ya guardadas en el servidor de
antes, no de los componentes. En el inicio con tickets, el resumen del mes mueve la pantalla al llegar
(CLS 0.18; antes 0.15; la meta es 0.1): ya pasaba y queda pendiente.

## Qué probar en un teléfono de verdad

1. Dictar «leche Lala», «huevo San Juan 18 piezas» y «Suavitel» en iPhone y Android, también con ruido
   de tienda. Aquí solo se probó con un reconocedor falso.
2. Negar el permiso del micrófono y ver que se puede seguir escribiendo.
3. Dictar con la app agregada a la pantalla de inicio del iPhone.
4. La caja de la página 404 en Safari: el WebKit de pruebas no dibuja 3D.
5. Tocar puntos de la gráfica con el pulgar y bajar la página empezando sobre ella.
6. Escanear y guardar un ticket completo.
