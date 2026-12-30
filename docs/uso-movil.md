# Uso en el teléfono con una mano

Medido el 30 de diciembre de 2026 con 24 pantallas en 360×640, 390×844 y 430×932, en Chromium y
WebKit (el motor de Safari): 144 vistas, con datos ficticios. Se repite con la app compilada y el
backend local encendido:

    npm run movil -- http://localhost:3000 <carpeta para las capturas>

## Resultado

| Meta                                                       | Antes    | Después   |
| ---------------------------------------------------------- | -------- | --------- |
| Acciones frecuentes a la vista y en la mitad de abajo      | 42 / 150 | 150 / 150 |
| Botones de menos de 44×44                                  | 0        | 0         |
| Botones a menos de 8 px de otro (sumando todas las vistas) | 70       | 0         |
| Contenido tapado                                           | 0        | 0         |
| Scroll horizontal                                          | 0        | 0         |

Capturas, antes y después, a 390×844: [consultar](capturas/movil-consultar.png) y
[tickets](capturas/movil-tickets.png).

## Qué cambió

| Pantalla                   | Problema                                             | Arreglo                                                      | Antes                  | Después            |
| -------------------------- | ---------------------------------------------------- | ------------------------------------------------------------ | ---------------------- | ------------------ |
| Todas                      | La barra de abajo solo estaba en el inicio           | Barra única en todas: Inicio, Buscar, Escanear, Gastos y Más | 2 toques para escanear | 1 toque            |
| Menú y avisos              | Se abrían arriba, con opciones pegadas               | Panel desde abajo; «atrás», Escape, tocar fuera o Cerrar     | 0 px entre opciones    | 8 px               |
| Buscar                     | Campo arriba y resultados pegados                    | Panel con el campo junto al teclado, recientes y Borrar      | 0 px entre resultados  | 8 px               |
| Producto                   | «Agregar a mi lista» quedaba lejos del pulgar        | Barra fija con «Buscar otro» y «Agregar a mi lista»          | Lejos en 390 y 430     | Siempre abajo      |
| Mi lista                   | «Quitar» a 4 px de «+» y sin vuelta atrás            | «Quitar» del otro lado, con Deshacer                         | 4 px                   | Lados opuestos     |
| Escanear                   | «Subir una foto» no se veía a 360×640                | Tomar foto y Subir una foto fijas abajo                      | Había que bajar        | Siempre a la vista |
| Corregir                   | «Guardar» no se veía a 360×640                       | Total y Guardar fijos; «atrás» pregunta si hay cambios       | Había que bajar        | Siempre a la vista |
| Tiendas, Cuenta, Recuperar | La acción principal quedaba arriba                   | La tarjeta baja al pulgar                                    | Lejos                  | Mitad de abajo     |
| Cuenta                     | El error salía lejos del campo                       | Error junto a su campo; no se pierde lo escrito              | —                      | —                  |
| Producto, foto             | Quitar la foto no se podía deshacer                  | Deshacer                                                     | —                      | —                  |
| Selector de ciudad         | Con letra al 200 % no se leía la ciudad              | Pasa a otro renglón                                          | Cortada                | Completa           |
| Inicio                     | Con letra al 200 % «Lo más escaneado» se salía 32 px | La columna respeta el ancho                                  | 422 px en 390          | Cabe               |

## Toques por tarea

Contados siguiendo los botones, sin incluir lo que se escribe.

| Tarea                                 | Antes | Después |
| ------------------------------------- | ----- | ------- |
| Escanear, desde una pantalla interior | 2     | 1       |
| Buscar y abrir, desde el inicio       | 2     | 2       |
| Buscar y abrir, desde otra pantalla   | 3     | 2       |
| Tiendas cerca, desde el inicio        | 1     | 1       |
| Abrir Mi cuenta, desde el inicio      | 2     | 2       |
| Guardar un ticket sin dudas           | 1     | 1       |

## También se comprobó

En los dos motores:

- Texto al 200 %, teléfono acostado y computadora (1280×800) en 10 pantallas: sin problemas.
- «Atrás» cierra el panel sin salir de la página, los enlaces del panel no se deshacen y el foco
  vuelve al botón que lo abrió.
- «Atrás» en Corregir: sin cambios sale; con cambios pregunta y conserva lo escrito.
- Con el teclado abierto, el campo de Buscar queda a la vista (**teclado imitado**, no real).
- Un escaneo completo con una foto real, hasta la revisión, sin guardar nada.
- Sin internet, la pantalla de escanear ya abierta sigue a la vista.

Accesibilidad con axe en 14 pantallas, solo en Chromium: sin fallas, incluido el contraste.

## Lo que se dejó como estaba

- **Cámara:** se usa la del teléfono, que ya trae disparador abajo, linterna y enfoque. Por eso no
  hay permiso de cámara que negar, y «Subir una foto» siempre está.
- **Teléfono, SMS y correo:** la app no los pide.
- **Cantidad en Corregir:** acepta decimales porque puede ser kilos. En la lista son − y +.
- **Producto, Escanear y Corregir:** llevan su propia barra en lugar de la de navegación, para no
  encimar dos. Desde Producto, escanear sigue siendo de 2 toques (Volver y Escanear).
- **Orden y ciudad:** siguen a la vista; meterlos en un panel sumaría toques.
- **«Volver al inicio» en Corregir:** sale sin preguntar, igual que antes.

## Falta probar en un teléfono de verdad

1. iPhone: tocar Buscar y ver que el teclado se abre solo y no tapa el campo.
2. Cuenta y Corregir: escribir en el último campo y ver que el teclado no lo tapa.
3. El gesto de «atrás» en iPhone y en Android con un panel abierto y a media corrección.
4. Un iPhone con muesca, parado y acostado: nada debajo de la muesca ni de la raya de abajo.
5. Tomar foto con linterna y elegir una de la galería.
6. VoiceOver o TalkBack: abrir Más, recorrerlo y cerrarlo.
7. Usarla con la mano derecha y con la izquierda.
