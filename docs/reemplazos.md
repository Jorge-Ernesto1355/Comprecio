# Reemplazos de la interfaz

30 de diciembre de 2026, rama `feature/componentes`. Cambió cómo se ve; base, permisos, inicio de
sesión, cálculos, escaneo, rutas, logo y colores siguen igual. Las librerías están en
[componentes.md](componentes.md).

Capturas a 390×844: [consultar](capturas/componentes-consultar.png),
[cuenta y tickets](capturas/componentes-cuenta.png) y [lo nuevo](capturas/componentes-nuevo.png).

## Reemplazado

| Página o componente        | Antes                                    | Ahora                                         | Librería         | Resultado                            | Commit para revertir |
| -------------------------- | ---------------------------------------- | --------------------------------------------- | ---------------- | ------------------------------------ | -------------------- |
| Botones, campos y tarjetas | Clases sueltas repetidas en dos archivos | Una sola base en `app/_ui`                    | coss ui          | Un solo estilo                       | `bed6329`            |
| Mi cuenta                  | Formularios propios                      | Field, Button, Card y Alert                   | coss ui          | Mismas funciones                     | `bcb560f`            |
| Buscador, ciudad y panel   | Campo y lista propios                    | Control, Select y Button                      | coss ui          | Mismas funciones                     | `b2225f6`            |
| Categorías                 | Tarjetas propias                         | Card, Empty y Skeleton                        | coss ui          | Mismas funciones                     | `ab91eca`            |
| Mi lista                   | Tarjetas y botones propios               | Card, Button, Badge y Empty                   | coss ui          | Mismas funciones                     | `15f4c84`            |
| Tiendas cerca              | Igual                                    | Card, Button y Alert                          | coss ui          | Mismas funciones                     | `68f5e10`            |
| Producto y reporte         | Igual                                    | Card, Button, Badge y Alert                   | coss ui          | Mismas funciones                     | `236af80`            |
| Escanear y corregir        | Igual                                    | Card, Button, Field, Checkbox y Progress      | coss ui          | La lectura no se tocó                | `20c936d`            |
| Mis tickets y recuperar    | Igual                                    | Card, Button, Badge y Alert                   | coss ui          | Mismas funciones                     | `f62c06b`            |
| Inicio y menú              | Igual                                    | Card, Button y Skeleton                       | coss ui          | Mismas funciones                     | `19e751c`            |
| Moderación                 | Igual                                    | Card, Button, Field y Badge                   | coss ui          | Mismos permisos                      | `a04327f`            |
| Pantallas de falla y carga | Igual                                    | Card, Button y Skeleton                       | coss ui          | Mismas funciones                     | `448b27e`            |
| Estilos viejos             | Convivían con los nuevos                 | Borrados                                      | —                | Un solo estilo                       | `6357091`            |
| Historial de precios       | Dibujo propio                            | LineChart con fecha, tienda y precio al tocar | bklit            | Corta los huecos y muestra el dato   | `eaadc23`            |
| Gasto por mes              | No había                                 | BarChart en Mis tickets                       | bklit            | Nuevo                                | `d8a6af4`            |
| Insignias y racha          | No había                                 | MilestoneBadge y StreakBadge en Mi cuenta     | Trophy UI        | Nuevo; necesita la rama del servidor | `779479e`, `d539cfd` |
| Buscar con la voz          | No había                                 | VoiceButton                                   | ElevenLabs UI    | Nuevo; falta probarlo en teléfono    | `1205841`            |
| Página 404                 | La de Next, en inglés                    | En español, con CSSBox                        | Fancy Components | Nuevo                                | `49dcd33`, `83cefdb` |
| Ticket guardado            | Texto                                    | TextHighlighter                               | Fancy Components | Mismo aviso                          | `4f7557d`            |

Cada fila se revierte con `git revert <commit>`. Dos cuidados: para revertir una página de coss ui hay
que revertir primero `6357091`, que borró los estilos viejos, y a veces también `448b27e`; y la base
`bed6329` se revierte al último, después de todas las páginas.

## Conservado

| Qué                                               | Por qué                                                                            |
| ------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Panel que sube desde abajo                        | El de coss pesa 39 KB más y el actual abre el teclado del iPhone en el mismo toque |
| Listas, casillas y desplegables del teléfono      | Son más fáciles de usar y accesibles; llevan el diseño de coss                     |
| Lógica del buscador                               | Funciona con teclado y lector de pantalla; la de coss pesa 52 KB más               |
| Barra de abajo y botón Escanear                   | Son reglas de uso en el celular                                                    |
| Recorte de foto y revisión del ticket             | Ninguna librería tiene algo equivalente                                            |
| Dibujos, iconos de categoría y pantallas de falla | Son parte de la marca                                                              |
| Números que ruedan y palabras que entran          | Ya cumplen; los de Fancy agregarían 55 KB                                          |
| Tabla de precios del historial                    | Es la forma de leer la gráfica sin verla                                           |

## Comprobado

- 563 pruebas de la web y 407 del servidor. `coleccion` no arranca: le falta su carpeta, desde antes.
- 24 pantallas en tres tamaños, en Chromium y WebKit: 144 vistas sin botones chicos, pegados o tapados,
  sin scroll de lado y con 150 de 150 acciones al alcance del pulgar.
- 16 pantallas sin fallas de accesibilidad automáticas (axe).
- Texto al 200 %, acostado, escritorio, teclado, foco y sin internet.
- Un ticket real se leyó hasta la revisión en los dos motores. No se guardó.
- Historial con 365 precios, con un hueco de siete meses y con nombres largos de tienda.
- Revisión de Codex en solo lectura: 3 avisos. Se corrigió uno (tickets casi repetidos sumaban a las
  insignias). La lentitud se midió y no se confirmó. Que dictar reemplace lo escrito es a propósito:
  cada dictado es una búsqueda nueva.
