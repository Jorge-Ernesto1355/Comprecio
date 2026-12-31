# Estrategia para que la gente escanee sus tickets

30 de diciembre de 2026. Solo análisis: no se programó nada.

Cómo leerlo: **[Dato]** tiene fuente al final. **[Estimado]** es una cuenta mía con datos. **[Suposición]** es
mi criterio, sin prueba. Las calificaciones y los escenarios son suposiciones ordenadas, no mediciones.

## 1. Decisión en 5 líneas

1. **Gana «Revisa tu súper: ve si pagaste de más».** Tres partes: la revisión del ticket atrae, «foto y ya» quita el esfuerzo y la lista que se hace sola trae de regreso.
2. **Por qué:** todos vuelven a hacer el súper, y es la única opción donde cada ticket mejora la siguiente compra sin pagar por él.
3. **Lo primero que falta:** hoy, después de guardar, la app solo dice cuántos productos y el total. No devuelve nada.
4. **Respaldo:** «Te pagamos el súper», un ticket pagado por semana. No depende de tener precios para comparar, pero cuesta dinero y necesita permiso.
5. **Lo que puede tumbarla:** no tener con qué comparar los primeros tickets, o que el lector falle con tickets reales. Con muy pocos usuarios no gana en las cuentas; la sección 6 dice cómo se cubre.

## 2. Contexto

### Qué hace hoy la app

Revisado en el código y en `mapa-app.md`.

| Pregunta                    | Hoy                                                                                                                                                                                                   |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Toques para subir un ticket | 5 si todo sale bien: Escanear, Tomar foto, disparar, aceptar la foto y Guardar. La primera vez, además, pide la ciudad si el ticket no la trae                                                        |
| Primera vez                 | Baja un lector de 31 MB. **[Estimado]** 50 segundos a 5 Mbps, 25 a 10 Mbps y 10 a 25 Mbps                                                                                                             |
| Qué recibe al guardar       | «Ticket guardado en este dispositivo», número de productos y total. Nada más                                                                                                                          |
| Qué tan bien lee            | Sin medir con tickets nuevos. Solo 2 de 25 cadenas están comprobadas con tickets reales (Ley y Ávila)                                                                                                 |
| Costo de leer un ticket     | $0: se lee en el teléfono                                                                                                                                                                             |
| Privacidad                  | La foto no sale del teléfono. Se comparten tienda, ciudad, fecha, productos y precios, sin nombre                                                                                                     |
| Ya existe                   | Comparar tiendas de una ciudad, lista con total por tienda, gasto por mes, aviso de subida en «Lo que más compras», insignias y racha, avisos dentro de la app, moderación y control de precios raros |
| No existe                   | Resultado del ticket, avisos al teléfono, instalarla como app, recibir una foto con «Compartir», compartir la lista                                                                                   |

### Qué pasó con otras apps

| Caso                                       | Qué pasó                                                                                                                                                        | Qué enseña                                                                    |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Gelt México, dinero por ticket             | **[Dato]** Unos 200 mil usuarios cuatro meses después de llegar [1]. Cerró el 2 de diciembre de 2023; solo se podía retirar con $500 o más [2]. No dijo por qué | El dinero atrae rápido. Tener muchos usuarios no garantizó que siguiera       |
| Moneo, México                              | **[Dato]** Da dinero por fotos de tickets y sus clientes son las marcas [3]. No hallé opiniones independientes                                                  | Sigue siendo el rival directo en «dinero por ticket»                          |
| Fetch, Estados Unidos                      | **[Dato]** Más de 13 millones de tickets al día [4]. Paga desde unos 2.5 centavos de dólar por ticket [5]                                                       | Con poco dinero basta si es fácil y siempre da algo. Lo pagan las marcas      |
| Quejas de Fetch, Receipt Hog e Ibotta      | **[Dato]** Tickets legibles rechazados, pago muy bajo y cuentas cerradas al cobrar [5][6]                                                                       | Rechazar un ticket cuesta más que no premiarlo                                |
| Basket, precios puestos por la gente (EUA) | **[Dato]** Desapareció de las tiendas de apps; las quejas hablan de fallas [7]. Un competidor culpa a precios viejos y huecos                                   | Comparar sin datos frescos no se sostiene                                     |
| Menor Preço, Brasil                        | **[Dato]** Usa las facturas del gobierno; más de 1 millón de descargas [8]                                                                                      | La gente sí busca precios cuando los datos ya están ahí                       |
| Nota Fiscal Paulista, Brasil               | **[Dato]** Devolución de impuestos y sorteos: 40 millones pidieron ticket a su nombre y 13 millones abrieron cuenta [9]                                         | Los premios mueven a millones, con dinero público detrás                      |
| Tiramisu, transporte (EUA)                 | **[Dato]** Exigir un aporte para ver la información subió los aportes, pero la gente se fue antes [10]                                                          | No cerrar la app a quien no escanea                                           |
| Open Prices                                | **[Dato]** 363 mil precios y 4,105 personas; en un mes, una sola puso el 73 % [11]                                                                              | Ayudar por ayudar atrae a muy pocos                                           |
| Precios públicos en Israel                 | **[Dato]** Los precios bajaron 4 a 5 %, sobre todo por la prensa; pocos usaron los comparadores [12]                                                            | Comparar por sí solo no crea hábito. Hay que llevar la respuesta a la persona |
| Duolingo, rachas                           | **[Dato]** Sus mejoras a la racha subieron la permanencia entre 2 y 14 %, según el cambio [13]                                                                  | La racha refuerza un hábito; no lo crea                                       |

### México, en cifras

- **[Dato]** Cerca de 100 millones de personas usan teléfono inteligente y 90.6 % de ellas usa mensajería [14].
- **[Dato]** Cada hogar va unas 64 veces al año al súper y 254 a la tiendita [15]. **[Estimado]** Son unos 5 tickets de súper al mes por hogar.
- **[Dato]** La tiendita se lleva 35 % del gasto del hogar [16]. **[Suposición]** La mayoría de esas compras no da ticket: la app no las verá.
- **[Dato]** 85 % espera que los precios sigan subiendo [17].
- **[Dato]** La misma canasta de 24 productos varió $164.50 entre tiendas del país en una semana de abril [18]. Compara ciudades distintas: **no sirve para prometer cuánto se ahorra en una sola**.
- **[Dato]** A los 30 días queda cerca de 2 % de quienes instalan apps de compras o finanzas en América Latina [19].
- **[Dato]** Profeco publica precios por tienda y municipio para descargar, con 4 a 7 semanas de retraso [20].

### Por qué alguien no escanearía

| Razón                | Qué la resuelve en la ganadora                                                 |
| -------------------- | ------------------------------------------------------------------------------ |
| Flojera, tarda mucho | Foto y guardar el celular; sin revisión obligatoria                            |
| Olvido               | Un aviso a la semana, el día en que suele comprar                              |
| Tiró el ticket       | Pedir la foto en la caja o al guardar la despensa. **No se resuelve del todo** |
| Desconfianza         | La foto no sale del teléfono, sin cuenta ni banco                              |
| No ve beneficio      | La revisión, justo después del ticket                                          |
| Falló la lectura     | Usar lo que sí se leyó; nunca borrar la foto                                   |
| Compra sin ticket    | **No se resuelve.** Puede ver precios de otros                                 |

## 3. Las 40 ideas

| #   | Categoría         | Idea y promesa                                                              | Primeros 10 segundos                      | Por qué regresa                  | Barrera que quita             |
| --- | ----------------- | --------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------- | ----------------------------- |
| 1   | Ahorro inmediato  | **¿Pagaste de más?.** Ve qué productos estaban más baratos cerca            | Lista de renglones: bien, caro o sin dato | Cada compra trae otra respuesta  | No ve beneficio               |
| 2   | Ahorro inmediato  | **Revisa tu cobro.** Te avisamos si algo se cobró mal                       | «Tu cuenta cuadra» o el renglón repetido  | Tranquilidad en cada compra      | No ve beneficio               |
| 3   | Ahorro inmediato  | **Etiqueta en el pasillo.** Foto a la etiqueta y sabes si está caro         | Barato, normal o caro                     | Lo usa mientras compra           | Ya compró, ya qué             |
| 4   | Ahorro inmediato  | **Tu lista se hace sola.** Tus compras se vuelven lista, con dónde conviene | Sus productos ya en la lista              | La necesita antes de cada súper  | No ve beneficio               |
| 5   | Gastos y alzas    | **Tu inflación.** Cuánto subió tu súper, no el de la tele                   | Su total, listo para comparar             | Cada mes cambia el número        | No ve beneficio               |
| 6   | Gastos y alzas    | **Te subió.** Te decimos qué producto te subió y cuánto                     | «Guardamos 14 precios para vigilarlos»    | Cada ticket trae novedades suyas | No hay comparación            |
| 7   | Gastos y alzas    | **Presupuesto del súper.** Sabes cuánto te queda este mes                   | Barra de lo gastado                       | Lo mira antes de comprar         | No ve beneficio               |
| 8   | Gastos y alzas    | **Lo que se encogió.** Mismo precio, menos producto: te avisamos            | Aviso si algún producto se achicó         | Curiosidad                       | No ve beneficio               |
| 9   | Dinero y cupones  | **Dinero por ticket.** Te pagamos por cada ticket                           | Saldo que sube                            | Quiere llegar al retiro          | No ve beneficio               |
| 10  | Dinero y cupones  | **Cupones a tu medida.** Descuentos de lo que ya compras                    | Cupón de un producto de su ticket         | Cupones nuevos                   | No ve beneficio               |
| 11  | Dinero y cupones  | **Recarga de saldo.** Junta 20 tickets y gana una recarga                   | «Llevas 1 de 20»                          | La meta está cerca               | No ve beneficio               |
| 12  | Sorteos           | **Un ticket, un boleto.** Participa por una despensa cada mes               | Número de boleto                          | Más boletos                      | Tiró el ticket                |
| 13  | Sorteos           | **Te pagamos el súper.** Cada semana pagamos un ticket completo             | «Tu ticket de $843 ya participa»          | Sorteo cada semana               | Olvido                        |
| 14  | Sorteos           | **Adivina el total.** Atínale al total y gana                               | Juego de una pregunta                     | Reto semanal                     | Flojera                       |
| 15  | Juego             | **Racha semanal.** Una compra por semana y no se rompe                      | «Semana 1»                                | No perder la racha               | Olvido                        |
| 16  | Juego             | **Reto: baja $200.** Gasta $200 menos que el mes pasado                     | Meta con su gasto                         | Ver si lo logra                  | No ve beneficio               |
| 17  | Juego             | **Álbum del súper.** Colecciona productos y tiendas                         | Estampa nueva                             | Completarlo                      | Aburrimiento                  |
| 18  | Comunidad         | **Mapa de tu colonia.** Llena los precios que faltan cerca de ti            | Su tienda se enciende                     | Zonas por llenar                 | No ve beneficio               |
| 19  | Comunidad         | **A cuántos ayudaste.** Tu ticket le sirvió a 14 personas                   | «Gracias, 9 precios nuevos»               | Saber a quién le sirvió          | No ve beneficio               |
| 20  | Comunidad         | **Guardianes de precios.** Cuida los precios de tu ciudad                   | Invitación al grupo                       | Responsabilidad                  | Desconfianza                  |
| 21  | Comunidad         | **Índice de tu ciudad.** Cuánto cuesta el súper en tu ciudad, por su gente  | Su aporte ya cuenta                       | Dato nuevo cada semana           | Desconfianza                  |
| 22  | Familia y roomies | **Cuentas claras.** Divide el ticket por producto con tus roomies           | Quién debe cuánto                         | Cada compra compartida           | Tarda mucho                   |
| 23  | Familia y roomies | **Despensa de dos.** Gasto y lista compartidos en casa                      | Invitar con un enlace                     | La otra persona la usa           | Olvido                        |
| 24  | Familia y roomies | **El súper de mis papás.** Ayuda a tus papás a no pagar de más              | Comparación para compartir                | Ver cómo van                     | Desconfianza                  |
| 25  | Menos esfuerzo    | **Mándalo por WhatsApp.** Manda la foto por WhatsApp y listo                | Respuesta en el chat                      | Ya está en su pantalla           | Flojera                       |
| 26  | Menos esfuerzo    | **Varias fotos de golpe.** Sube los tickets que ya tienes en fotos          | Contador de tickets leídos                | Se pone al día en una vez        | Tarda mucho                   |
| 27  | Menos esfuerzo    | **Foto y ya.** Toma la foto y guarda el celular                             | «Listo, te aviso»                         | Cuesta casi nada                 | Tarda mucho, falló la lectura |
| 28  | Menos esfuerzo    | **Tu pedido en línea.** Reenvía el correo de tu pedido                      | Pedido ordenado                           | Automático                       | Flojera                       |
| 29  | Alianzas          | **QR en la caja.** Escanea el código y tu ticket ya está                    | Ticket sin foto                           | Está en cada compra              | Tiró el ticket                |
| 30  | Alianzas          | **Tickets por la escuela.** Tus tickets se vuelven útiles escolares         | Escuela y avance                          | La meta del grupo                | No ve beneficio               |
| 31  | Alianzas          | **Tu tiendita aparece.** Tu tienda sale con sus precios                     | Ficha de la tienda                        | Clientes que la ven              | No hay ticket                 |
| 32  | Desbloquear       | **Escanea y abre tu ciudad.** Un ticket abre 7 días de precios              | Precios abiertos                          | Se vence                         | No ve beneficio               |
| 33  | Desbloquear       | **Informe del mes.** Con 4 tickets te damos tu informe                      | «Te faltan 3»                             | Completar los 4                  | No ve beneficio               |
| 34  | Desbloquear       | **Vigila un producto.** Aporta y te avisamos cuando baje                    | Elige qué vigilar                         | Llega el aviso                   | No ve beneficio               |
| 35  | Difusión          | **Tu año en el súper.** Tu año en 5 datos                                   | Nada hasta fin de año                     | Una vez al año                   | No ve beneficio               |
| 36  | Difusión          | **Tarjeta para tus estados.** Presume lo que ahorraste                      | Imagen lista                              | Cuando hay algo que presumir     | No ve beneficio               |
| 37  | Difusión          | **Duelo de precios.** ¿Quién pagó menos, tú o tu comadre?                   | Enlace para retar                         | La revancha                      | Aburrimiento                  |
| 38  | Raras             | **Tu carrito en 2016.** Cuánto costaba este mismo súper hace 10 años        | «En 2016: $412»                           | Otro ticket, otro asombro        | No hay comparación            |
| 39  | Raras             | **Queja lista.** Si te cobraron distinto, tu queja ya va escrita            | Botón solo si hay problema                | Casi nunca                       | Desconfianza                  |
| 40  | Raras             | **Se te va a acabar.** Te avisamos antes de que se acabe el café            | «Vigilamos 14 productos»                  | Avisos útiles                    | Olvido                        |

### Calificación

Pesos: interés 25 %, primer escaneo 20 %, seguir escaneando 25 %, poco esfuerzo 15 %, costo 10 % y funciona con
pocos usuarios 5 %. En costo, 10 es lo más barato. La dificultad no resta. Pasan las 10 mejores.

| Lugar  | Idea                         | Interés | 1er escaneo | Seguir | Esfuerzo | Costo | Pocos usuarios | Total    | Por qué                                                                          | Difícil de construir |
| ------ | ---------------------------- | ------- | ----------- | ------ | -------- | ----- | -------------- | -------- | -------------------------------------------------------------------------------- | -------------------- |
| **1**  | 4. Tu lista se hace sola     | 9       | 6           | 9      | 8        | 9     | 5              | **8.05** | Es la razón más clara para volver: siempre hay otra compra                       | Media                |
| **2**  | 27. Foto y ya                | 8       | 6           | 7      | 10       | 10    | 9              | **7.90** | Ataca la queja más repetida de estas apps; sola no da motivo                     | Alta                 |
| **3**  | 1. ¿Pagaste de más?          | 9       | 9           | 6      | 7        | 9     | 5              | **7.75** | Pregunta que casi todos se hacen; pierde fuerza si ya siempre compra en lo mismo | Media                |
| **4**  | 6. Te subió                  | 8       | 5           | 8      | 8        | 10    | 10             | **7.70** | Funciona con una sola persona; flojo en el primer ticket                         | Baja                 |
| **5**  | 13. Te pagamos el súper      | 9       | 9           | 7      | 7        | 5     | 7              | **7.70** | El premio es su propio ticket: fácil de imaginar                                 | Media                |
| **6**  | 2. Revisa tu cobro           | 8       | 7           | 6      | 7        | 10    | 9              | **7.40** | Miedo real, pero los errores de cobro no aparecen en cada ticket                 | Media                |
| **7**  | 25. Mándalo por WhatsApp     | 8       | 7           | 7      | 9        | 5     | 8              | **7.40** | Quita instalar y aprender; la foto deja de quedarse en el teléfono               | Alta                 |
| **8**  | 12. Un ticket, un boleto     | 8       | 8           | 7      | 7        | 5     | 7              | **7.25** | Los premios mueven, pero atraen tickets solo por ganar                           | Media                |
| **9**  | 9. Dinero por ticket         | 9       | 9           | 7      | 6        | 2     | 6              | **7.20** | El mejor gancho y el más caro; Gelt lo hizo y cerró en México                    | Media                |
| **10** | 23. Despensa de dos          | 7       | 5           | 8      | 6        | 10    | 10             | **7.15** | Dos personas se recuerdan entre sí; hay que convencer a ambas                    | Media                |
| 11     | 29. QR en la caja            | 7       | 7           | 7      | 9        | 7     | 3              | **7.10** | Ideal, pero depende de que la tienda quiera que la comparen                      | Muy alta             |
| 12     | 5. Tu inflación              | 7       | 5           | 7      | 7        | 10    | 10             | **7.05** | Interesa mucho, pero tarda meses en decir algo                                   | Baja                 |
| 13     | 22. Cuentas claras           | 5       | 8           | 7      | 6        | 10    | 10             | **7.00** | Motivo fuerte para un grupo chico                                                | Media                |
| 14     | 7. Presupuesto del súper     | 7       | 5           | 7      | 6        | 10    | 10             | **6.90** | Sirve si mete todos sus tickets, y eso cansa                                     | Baja                 |
| 15     | 28. Tu pedido en línea       | 5       | 5           | 8      | 9        | 9     | 8              | **6.90** | Casi sin esfuerzo, para quien compra en línea                                    | Alta                 |
| 16     | 40. Se te va a acabar        | 7       | 4           | 7      | 7        | 10    | 10             | **6.85** | Recuerda solo y con motivo; tarda en aprender                                    | Media                |
| 17     | 26. Varias fotos de golpe    | 6       | 5           | 6      | 9        | 10    | 9              | **6.80** | Ayuda a quien ya guarda fotos                                                    | Media                |
| 18     | 38. Tu carrito en 2016       | 7       | 7           | 4      | 8        | 10    | 9              | **6.80** | Sorprende y se comparte; a la tercera ya no                                      | Alta                 |
| 19     | 11. Recarga de saldo         | 8       | 8           | 6      | 6        | 2     | 7              | **6.55** | Clara para quien usa prepago; cada premio cuesta                                 | Media                |
| 20     | 16. Reto: baja $200          | 6       | 5           | 6      | 6        | 10    | 8              | **6.30** | Bueno para quien ya lleva cuentas                                                | Baja                 |
| 21     | 33. Informe del mes          | 5       | 4           | 7      | 7        | 10    | 9              | **6.30** | La recompensa llega tarde                                                        | Baja                 |
| 22     | 34. Vigila un producto       | 6       | 4           | 7      | 7        | 9     | 4              | **6.20** | Necesita muchos precios frescos                                                  | Media                |
| 23     | 19. A cuántos ayudaste       | 6       | 3           | 7      | 8        | 10    | 2              | **6.15** | Buen motivo para seguir; con pocos usuarios dice cero                            | Baja                 |
| 24     | 24. El súper de mis papás    | 5       | 5           | 6      | 6        | 10    | 8              | **6.05** | Cariño y utilidad; público menor                                                 | Media                |
| 25     | 36. Tarjeta para tus estados | 6       | 4           | 5      | 8        | 10    | 6              | **6.05** | Atrae a otros; no hace escanear a quien ya está                                  | Baja                 |
| 26     | 32. Escanea y abre tu ciudad | 6       | 7           | 5      | 5        | 10    | 2              | **6.00** | Un estudio vio más aportes y abandono más rápido                                 | Baja                 |
| 27     | 35. Tu año en el súper       | 7       | 3           | 4      | 8        | 10    | 9              | **6.00** | Se comparte mucho y dura una semana                                              | Baja                 |
| 28     | 10. Cupones a tu medida      | 7       | 6           | 6      | 5        | 6     | 3              | **5.95** | Sin marcas que paguen no hay cupones                                             | Alta                 |
| 29     | 15. Racha semanal            | 5       | 3           | 6      | 7        | 10    | 10             | **5.90** | Refuerza un hábito; no lo crea. Ya existe                                        | Baja                 |
| 30     | 21. Índice de tu ciudad      | 6       | 4           | 5      | 8        | 9     | 4              | **5.85** | Sirve para salir en noticias más que para escanear                               | Media                |
| 31     | 30. Tickets por la escuela   | 6       | 7           | 5      | 6        | 4     | 4              | **5.65** | Mueve familias por temporadas; alguien paga los útiles                           | Media                |
| 32     | 37. Duelo de precios         | 5       | 5           | 4      | 7        | 10    | 7              | **5.65** | Gracioso un par de veces                                                         | Baja                 |
| 33     | 14. Adivina el total         | 6       | 5           | 5      | 6        | 5     | 7              | **5.50** | Evita el azar, pero se siente ajeno al ahorro                                    | Media                |
| 34     | 8. Lo que se encogió         | 6       | 4           | 4      | 7        | 9     | 4              | **5.45** | Da coraje y se comparte, pero pasa pocas veces                                   | Alta                 |
| 35     | 18. Mapa de tu colonia       | 5       | 4           | 5      | 7        | 9     | 4              | **5.45** | Gusta a quien ya quiere ayudar                                                   | Media                |
| 36     | 31. Tu tiendita aparece      | 5       | 5           | 5      | 6        | 8     | 5              | **5.45** | Cubre lo que no da ticket; aporta el dueño, no el comprador                      | Media                |
| 37     | 39. Queja lista              | 6       | 4           | 3      | 7        | 9     | 9              | **5.45** | Vale mucho una vez al año                                                        | Media                |
| 38     | 3. Etiqueta en el pasillo    | 6       | 4           | 5      | 5        | 9     | 4              | **5.40** | Útil, pero no produce tickets                                                    | Alta                 |
| 39     | 17. Álbum del súper          | 4       | 4           | 5      | 7        | 9     | 8              | **5.40** | Interesa a pocos adultos                                                         | Media                |
| 40     | 20. Guardianes de precios    | 3       | 3           | 6      | 5        | 9     | 6              | **4.80** | Pocas personas harían mucho; frágil                                              | Baja                 |

La décima y la undécima quedaron a 0.05 puntos: casi un empate. «QR en la caja» merece otra mirada si una cadena
acepta. Descartadas por principio, sin calificar: vender datos personales, bloquear la app por no escanear, contar
«ahorros» inventados y culpar por no aportar.

## 4. Las 10 finalistas

### Desde 8 perfiles

Ejercicio de razonamiento, **no opiniones reales**. ✔ le serviría, ~ a medias, ✘ la ignoraría.

| Idea                     | Mamá o papá del súper     | Estudiante    | Persona mayor           | Vive al día            | Gana bien          | Desconfía           | Mercado y tiendita | Tramposo              |
| ------------------------ | ------------------------- | ------------- | ----------------------- | ---------------------- | ------------------ | ------------------- | ------------------ | --------------------- |
| 4. Tu lista se hace sola | ✔ la usa cada semana      | ~ compra poco | ✔ si la letra es grande | ✔ cuida cada peso      | ~ le ahorra tiempo | ✔ no pide datos     | ✘ sin ticket       | Sin interés           |
| 27. Foto y ya            | ✔ trae las manos ocupadas | ✔ rápido      | ✔ menos pasos           | ~ 31 MB de datos       | ✔                  | ~ ¿qué se guardó?   | ✘                  | Manda basura          |
| 1. ¿Pagaste de más?      | ✔                         | ✔ curiosidad  | ✔                       | ✔                      | ✘ no compara       | ~ ¿quién paga esto? | ~ solo el súper    | Mete precios falsos   |
| 6. Te subió              | ✔                         | ✘             | ✔ recuerda precios      | ✔                      | ~                  | ✔ son sus datos     | ✘                  | Sin interés           |
| 13. Te pagamos el súper  | ✔                         | ✔             | ~ teme un fraude        | ✔                      | ✘                  | ✘ parece estafa     | ✘                  | ✔ es su favorita      |
| 2. Revisa tu cobro       | ✔                         | ✘             | ✔                       | ✔                      | ~                  | ✔                   | ✘                  | Reclama de mentira    |
| 25. Mándalo por WhatsApp | ✔                         | ✔             | ✔ ya lo usa             | ✔ gasta menos datos    | ~                  | ✘ da su número      | ✘                  | Números desechables   |
| 12. Un ticket, un boleto | ✔                         | ✔             | ~                       | ✔                      | ✘                  | ✘                   | ✘                  | ✔ sube tickets ajenos |
| 9. Dinero por ticket     | ✔                         | ✔             | ~ banco                 | ✔ pero tarda en cobrar | ✘                  | ✘ pide banco        | ✘                  | ✔ la ataca primero    |
| 23. Despensa de dos      | ✔ en pareja               | ~ roomies     | ✘                       | ✔                      | ~                  | ~ quién ve mi gasto | ✘                  | Sin interés           |

Lo que se repite: **quien compra en mercado y tiendita queda fuera de todas**, y todo lo que da dinero atrae trampa y
desconfianza.

### El ataque, una por una

Volumen para todas, con 4 tickets
al mes por persona: 4 mil, 40 mil y 400 mil tickets con 1,000, 10,000 y 100,000 usuarios **[Estimado]**. Leerlos cuesta
$0. Bajar el lector mueve 31 GB, 310 GB y 3.1 TB en total. La renta del servidor no la estimé.

**4. Tu lista se hace sola**

- La ignora quien no hace lista. Aburre si siempre recomienda lo mismo.
- Sin comparación sigue siendo su lista. Con mala lectura mete productos raros.
- Abuso: precios falsos para favorecer a una tienda. Ya se exige que varias personas confirmen un cambio grande.
- Costo que crece: servidor y moderación.
- Legal: aviso de privacidad, porque la lista dice qué consume alguien.
- **Corrección:** solo entra lo comprado 2 veces o más, y nunca se manda a una tienda sin decir la fecha del precio.

**1. ¿Pagaste de más?**

- La ignora quien no puede cambiar de tienda. Aburre al tercer «no hay datos».
- Sin comparación es una promesa rota: es su mayor riesgo.
- Abuso: precios falsos. Mismo control de arriba.
- Costo que crece: servidor y mantener los precios de Profeco.
- Legal: licencia de esos datos, uso de nombres de cadenas y que la comparación sea verdadera y del mismo producto.
- **Corrección:** partir de los precios de Profeco, siempre con su fecha y **solo en productos empacados**. Con 4 a 7 semanas de retraso no sirven para fruta, verdura, carne ni leche. El tono dice dónde está más barato, no regaña.

**27. Foto y ya**

- La ignora quien no ve para qué. Aburre sola: necesita un resultado.
- Si falla la lectura, guardar sin revisar ensucia los precios de todos.
- Abuso: fotos basura o repetidas. Ya se detectan repetidos y lo que no es ticket.
- Costo que crece: moderación.
- Legal: decir con claridad qué se comparte antes de la primera foto.
- **Corrección:** se guarda sola únicamente si la suma cuadra. Si no, cuenta para la persona y no para los demás, y se hace máximo una pregunta.

**6. Te subió**

- La ignora quien compra distinto cada vez. Aburre si todo sube centavos.
- No depende de otros. En el primer ticket no dice nada.
- Abuso: casi ninguno; solo se engañaría a sí mismo.
- Costo que crece: casi nada.
- Legal: el aviso de privacidad.
- **Corrección:** avisar solo si subió 5 % o más y al menos $2, en la misma tienda y presentación.

**13. Te pagamos el súper**

- La ignora quien no cree en sorteos. Aburre tras varias semanas sin ganar.
- No depende de comparar. Si falla la lectura, la persona siente que perdió su lugar.
- Abuso: tickets ajenos, varias cuentas, tickets inventados.
- Costo: un premio de hasta $1,000 semanales son unos $4,333 al mes. **[Estimado]** Por ticket: $1.08, $0.11 y $0.01. Falta sumar permiso, abogado y entrega.
- Legal: **[Dato]** los sorteos necesitan permiso de Segob y aviso a Profeco con 3 días hábiles [21].
- **Corrección:** premio con tope, un ticket por persona al día, mismo valor para todos los tickets y revisión del ganador antes de pagar.

**2. Revisa tu cobro**

- La ignora quien confía en la caja. Aburre porque casi siempre dirá que todo bien.
- El ticket no trae el precio de la etiqueta: solo se ven repetidos, sumas y promociones sin aplicar.
- Abuso: reclamos falsos a tiendas.
- Costo que crece: atender dudas.
- Legal: **[Dato]** la tienda debe respetar el precio que muestra [22]. No se puede acusar a una tienda sin prueba.
- **Corrección:** preguntar, no afirmar: «¿Llevaste 2?». Baja: promete más de lo que puede ver. **Se queda como una línea dentro de la revisión.**

**25. Mándalo por WhatsApp**

- La ignora quien no quiere dar su número. Aburre si contesta de más.
- Si falla la lectura, corregir en un chat es peor que en la app.
- Abuso: mensajes en masa.
- Costo: **[Dato]** desde octubre de 2026, responder cuesta unos $0.16 después de 1,000 mensajes gratis al mes [23]. **[Estimado]** Con una respuesta por ticket: $470, $6,100 y $62,400 al mes, sin contar leer la foto en un servidor.
- Legal: teléfono y foto son datos personales, y pasan por Meta.
- **Corrección:** ofrecerla como opción y borrar la foto al leerla. Baja: **rompe la promesa de que la foto no sale del teléfono**, que hoy es la mejor respuesta a la desconfianza.

**12. Un ticket, un boleto**

- Mismos riesgos que la 13, y además premia subir muchos tickets, no buenos.
- Costo: el premio más la revisión de trampas. Legal: el mismo permiso.
- **Corrección:** tope de boletos. Baja: hace lo mismo que la 13 y se entiende menos.

**9. Dinero por ticket**

- La ignora quien no quiere dar su cuenta de banco. Aburre al ver lo lejos que está el retiro.
- Si falla la lectura, hay pleito por dinero.
- Abuso: es la más atacada.
- Costo: **[Estimado]** con solo $1 por ticket, $4 mil, $40 mil y $400 mil al mes. Alguien tendría que pagarlo, y lo usual es dar los datos de compra a las marcas.
- Legal: datos de pago, impuestos y transferencias.
- **Corrección:** retiro sin mínimo. Baja: hace más caro lo que ya era caro.

**23. Despensa de dos**

- La ignora quien vive solo o no quiere mostrar su gasto. Aburre si la otra persona no entra.
- No depende de comparar.
- Abuso: vigilar el gasto de la pareja. Es un riesgo serio.
- Costo que crece: casi nada.
- Legal: consentimiento de las dos personas.
- **Corrección:** compartir solo la lista, no el gasto, y poder salir sin avisar. Baja: atrae menos.

### Calificación después del ataque

| Idea                     | Antes | Después  | Interés | 1er escaneo | Seguir | Esfuerzo | Costo | Pocos usuarios |
| ------------------------ | ----- | -------- | ------- | ----------- | ------ | -------- | ----- | -------------- |
| 4. Tu lista se hace sola | 8.05  | **8.15** | 9       | 6           | 9      | 8        | 9     | 7              |
| 1. ¿Pagaste de más?      | 7.75  | **7.90** | 9       | 9           | 6      | 7        | 9     | 8              |
| 27. Foto y ya            | 7.90  | **7.75** | 8       | 6           | 7      | 9        | 10    | 9              |
| 6. Te subió              | 7.70  | **7.70** | 8       | 5           | 8      | 8        | 10    | 10             |
| 13. Te pagamos el súper  | 7.70  | **7.45** | 9       | 8           | 6      | 7        | 7     | 7              |
| 25. Mándalo por WhatsApp | 7.40  | **7.15** | 8       | 7           | 7      | 8        | 4     | 8              |
| 23. Despensa de dos      | 7.15  | **7.05** | 6       | 5           | 8      | 7        | 10    | 10             |
| 2. Revisa tu cobro       | 7.40  | **6.90** | 7       | 7           | 5      | 7        | 10    | 9              |
| 12. Un ticket, un boleto | 7.25  | **6.90** | 8       | 7           | 6      | 7        | 6     | 7              |
| 9. Dinero por ticket     | 7.20  | **6.60** | 9       | 9           | 5      | 6        | 1     | 6              |

Pasan 5: **4, 1, 27, 6 y 13.**

| Descartada               | Motivo en una línea                                             |
| ------------------------ | --------------------------------------------------------------- |
| 25. WhatsApp             | Rompe la promesa de privacidad y cobra por cada respuesta       |
| 23. Despensa de dos      | Hay que convencer a dos personas y puede servir para vigilar    |
| 2. Revisa tu cobro       | El ticket no trae el precio de la etiqueta: vería pocos errores |
| 12. Un ticket, un boleto | Repite la 13 y premia cantidad                                  |
| 9. Dinero por ticket     | El costo crece con cada ticket y ya hubo un cierre en México    |

## 5. Combinaciones

| Combinación            | Atrae                   | Quita esfuerzo | Hace regresar            | Difunde                      |
| ---------------------- | ----------------------- | -------------- | ------------------------ | ---------------------------- |
| A. Revisa tu súper     | 1. ¿Pagaste de más?     | 27. Foto y ya  | 4. Tu lista se hace sola | —                            |
| B. Revisa y vigila     | 1. ¿Pagaste de más?     | 27. Foto y ya  | 6. Te subió              | —                            |
| C. Te pagamos el súper | 13. Te pagamos el súper | 27. Foto y ya  | 6. Te subió              | —                            |
| D. Máquina del tiempo  | 38. Tu carrito en 2016  | 27. Foto y ya  | 6. Te subió              | —                            |
| E. Ahorra y presume    | 1. ¿Pagaste de más?     | —              | 4. Tu lista se hace sola | 36. Tarjeta para tus estados |

En interés, gancho, regreso y esfuerzo cuenta la mejor parte. En costo y pocos usuarios cuenta la peor.

| Opción                               | Interés | 1er escaneo | Seguir | Esfuerzo | Costo | Pocos usuarios | Total    |
| ------------------------------------ | ------- | ----------- | ------ | -------- | ----- | -------------- | -------- |
| A. Revisa tu súper (1 + 27 + 4)      | 9       | 9           | 9      | 9        | 9     | 7              | **8.90** |
| B. Revisa y vigila (1 + 27 + 6)      | 9       | 9           | 8      | 9        | 9     | 8              | **8.70** |
| E. Ahorra y presume (1 + 4 + 36)     | 9       | 9           | 9      | 8        | 9     | 6              | **8.70** |
| C. Te pagamos el súper (13 + 27 + 6) | 9       | 8           | 8      | 9        | 7     | 7              | **8.25** |
| D. Máquina del tiempo (38 + 27 + 6)  | 8       | 7           | 8      | 9        | 10    | 9              | **8.20** |
| Sola: 4. Tu lista se hace sola       | 9       | 6           | 9      | 8        | 9     | 7              | **8.15** |
| Sola: 1. ¿Pagaste de más?            | 9       | 9           | 6      | 7        | 9     | 8              | **7.90** |
| Sola: 27. Foto y ya                  | 8       | 6           | 7      | 9        | 10    | 9              | **7.75** |
| Sola: 6. Te subió                    | 8       | 5           | 8      | 8        | 10    | 10             | **7.70** |
| Sola: 13. Te pagamos el súper        | 9       | 8           | 6      | 7        | 7     | 7              | **7.45** |

### Escenarios

**Todo aquí es suposición**; sirve para comparar opciones, no para predecir. De cada 10,000 personas que se enteran:

- Abren la app: 5, 10 y 15 %.
- El ticket se lee bien: 45, 65 y 85 %. **Nadie lo ha medido.**
- Terminan de guardar: 90 % con «foto y ya» y 70 % sin ella.
- Tickets al mes de quien sigue: 2, 3 y 4.
- «Presume» trae 0, 5 y 15 % más de gente.
- Los porcentajes de quien sigue son de quien ya guardó un ticket. No se comparan con el 2 % del mercado, que es de quien instala.

| Opción                      | Intentan (%) | Siguen al mes 3 (%) | Primeros tickets válidos: malo / medio / bueno | **Tickets válidos en el mes 3**: malo / medio / bueno |
| --------------------------- | ------------ | ------------------- | ---------------------------------------------- | ----------------------------------------------------- |
| A. Revisa tu súper          | 22 / 40 / 55 | 10 / 25 / 38        | 45 / 234 / 631                                 | **9 / 176 / 959**                                     |
| B. Revisa y vigila          | 22 / 38 / 52 | 8 / 20 / 30         | 45 / 222 / 597                                 | **7 / 133 / 716**                                     |
| C. Te pagamos el súper      | 28 / 45 / 60 | 6 / 16 / 26         | 57 / 263 / 689                                 | **7 / 126 / 716**                                     |
| D. Máquina del tiempo       | 20 / 35 / 50 | 7 / 17 / 27         | 41 / 205 / 574                                 | **6 / 104 / 620**                                     |
| E. Ahorra y presume         | 20 / 37 / 52 | 10 / 24 / 36        | 31 / 177 / 534                                 | **6 / 127 / 769**                                     |
| Sola: ¿Pagaste de más?      | 20 / 35 / 50 | 5 / 12 / 20         | 31 / 159 / 446                                 | **3 / 57 / 357**                                      |
| Sola: Tu lista se hace sola | 12 / 20 / 30 | 10 / 22 / 35        | 19 / 91 / 268                                  | **4 / 60 / 375**                                      |
| Sola: Foto y ya             | 12 / 20 / 30 | 5 / 11 / 18         | 24 / 117 / 344                                 | **2 / 39 / 248**                                      |
| Sola: Te subió              | 10 / 18 / 28 | 8 / 18 / 28         | 16 / 82 / 250                                  | **3 / 44 / 280**                                      |
| Sola: Te pagamos el súper   | 25 / 40 / 55 | 4 / 11 / 19         | 39 / 182 / 491                                 | **3 / 60 / 373**                                      |

- A gana en los tres escenarios. **En el malo gana por muy poco** (9 contra 7) y todas quedan mal.
- C consigue más primeros tickets en los tres. A le gana porque se queda más gente. **[Estimado]** Si en el escenario medio siguiera menos de 18 % en vez de 25 %, ganaría C.
- En el escenario malo, C costaría unos $640 por ticket: el premio solo conviene con mucha gente.

### Si cambian los pesos

| Pesos                                       | Primera                    | Segunda                    | Tercera                     |
| ------------------------------------------- | -------------------------- | -------------------------- | --------------------------- |
| Los pedidos (25/20/25/15/10/5)              | A. Revisa tu súper 8.90    | B. Revisa y vigila 8.70    | E. Ahorra y presume 8.70    |
| Todos iguales (1/1/1/1/1/1)                 | A. Revisa tu súper 8.67    | B. Revisa y vigila 8.67    | D. Máquina del tiempo 8.50  |
| Importa atraer (25/40/15/10/5/5)            | A. Revisa tu súper 8.90    | B. Revisa y vigila 8.80    | E. Ahorra y presume 8.75    |
| Importa que sigan (15/10/50/15/5/5)         | A. Revisa tu súper 8.90    | E. Ahorra y presume 8.70   | B. Revisa y vigila 8.45     |
| Importa el esfuerzo (15/15/20/40/5/5)       | A. Revisa tu súper 8.90    | B. Revisa y vigila 8.75    | C. Te pagamos el súper 8.45 |
| Importa el dinero (15/15/15/10/40/5)        | A. Revisa tu súper 8.90    | B. Revisa y vigila 8.80    | D. Máquina del tiempo 8.80  |
| Hay muy pocos usuarios (15/15/15/10/10/35)  | B. Revisa y vigila 8.50    | D. Máquina del tiempo 8.50 | Sola: 6. Te subió 8.45      |
| Pocos usuarios y dinero (10/10/10/10/30/30) | D. Máquina del tiempo 8.90 | Sola: 6. Te subió 8.90     | Sola: 27. Foto y ya 8.70    |

**No siempre gana la misma.** A queda primera en 6 de 8 repartos, aunque con pesos iguales empata con B. Con muy pocos
usuarios gana B, y si además importa el dinero empatan D y «Te subió».

Eso importa, porque Comprecio empieza justo así. La solución no agrega una cuarta parte: cuando no hay comparación, la
revisión enseña la subida de precio propia, **que la app ya calcula**. Si los datos de Profeco no se pudieran usar, A
bajaría a 8.80 y seguiría primera con los pesos pedidos.

### El mejor argumento contra la ganadora

> «Pagaste de más» necesita precios que hoy no existen. La primera persona de una ciudad verá «sin comparación» y no
> vuelve. Con un sorteo no importa si hay datos.

Es cierto, y por eso C es el respaldo. Aun así gana A por tres razones:

1. Los precios de Profeco dan algo que decir en productos empacados desde el primer ticket, donde haya cobertura.
2. Si no hay, quedan dos respuestas que solo dependen de la persona: su lista y, desde el segundo ticket, lo que le subió.
3. Un sorteo compra tickets, no costumbre: al quitar el premio se va el motivo. La lista se vuelve más útil con cada uno.

Conviene empezar por una sola ciudad para que las comparaciones aparezcan pronto.

## 6. La ganadora

### Revisa tu súper: ve si pagaste de más

Ocho palabras. Tres partes: **revisión** (atrae), **foto y ya** (quita esfuerzo) y **lista que se hace sola** (regresa).
La difusión sale de la lista: se manda a quien va al súper.

### Recorrido

| Paso          | Qué pasa                                                                                              |
| ------------- | ----------------------------------------------------------------------------------------------------- |
| Descubrir     | Alguien recibe una lista por WhatsApp o ve la frase. Abre la página, sin instalar ni crear cuenta     |
| Primer ticket | Una pantalla, un botón. El lector se baja mientras busca su ticket, con aviso del tamaño si usa datos |
| Resultado     | Un solo dato grande y el detalle abajo                                                                |
| Regreso       | Su lista está lista el día que suele comprar                                                          |
| Difusión      | «Mandar lista»: quien la recibe ve productos y tienda, nunca el gasto                                 |

### Antes de escanear

> **Revisa tu súper**
> Toma una foto de tu ticket y ve si pagaste de más.
>
> **[ Tomar foto del ticket ]**
> [ Usar una foto que ya tengo ]
>
> La foto no sale de tu teléfono. Compartimos la tienda, la ciudad, la fecha y los precios, sin tu nombre.

La primera vez, si usa datos del celular:

> La primera vez se descargan 31 MB. ¿Seguimos?
> **[ Sí, seguir ]** [ Mejor con wifi, guarda mi foto ]

### Durante

> **Ya tenemos tu foto.** Puedes guardar el celular o ver cómo va.
> Leyendo tu ticket…

Hoy la página debe seguir abierta. Si la cierra, la foto se conserva y al volver dice: «Tu ticket está esperando.
Sigue aquí.» Si hace falta algo, solo una pregunta: «¿En qué ciudad compraste?»

### Después

Un resultado, el primero que aplique:

| Situación                           | Texto                                                                                                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Había más barato                    | **Pudiste pagar $38 menos.** 3 de tus 14 productos estaban más baratos en Soriana. [ Ver cuáles ]                                                      |
| Ya compró en lo más barato          | **¡Buena compra!** De los 9 productos que pudimos comparar, ninguno estaba más barato cerca. [ Ver mi lista ]                                          |
| Sin comparación, pero algo le subió | **El aceite te subió $6** desde octubre, en la misma tienda. [ Ver qué más cambió ]                                                                    |
| Nada que comparar                   | **Todavía no hay precios para comparar en tu ciudad.** Guardamos tus 14 productos: con tu próximo ticket te decimos qué subió. [ Ver mi lista ]        |
| Se leyó a medias                    | **Leímos 11 de 14 productos.** Con esos ya hicimos tu revisión. [ Ver resultado ] [ Completar los que faltan ]                                         |
| No se leyó                          | **No pudimos leer esta foto, y no es tu culpa.** Guardamos la foto. Prueba con más luz y el ticket estirado. [ Tomar otra ] [ Escribir solo el total ] |

Debajo de cada comparación: «Precio de Profeco, 28 de octubre» o «Visto por 3 personas, hace 5 días». Si es de Profeco:
«Puede haber cambiado».

Reglas para que sea verdad:

- Solo el mismo producto y tamaño, en la misma ciudad y con fecha a la vista.
- «Pudiste pagar» suma **una sola tienda**, no lo mejor de cinco.
- Se dice siempre cuántos productos se compararon.
- Una oferta se marca como oferta.

### La lista

> **Tu próxima compra**
> Hicimos esta lista con lo que compras seguido. Quita lo que no necesites.
> Estos 8 productos cuestan menos en **Bodega Aurrera: $412**. En Soriana: $447.
> 2 productos no tienen precio y no los sumamos.
>
> **[ Mandar lista por WhatsApp ]**

Mensaje que se manda:

> Lista del súper: leche, huevo, jabón…
> Sale mejor en Bodega Aurrera. La hice con mis tickets en Comprecio: [enlace]

### Recordar sin fastidiar

- El permiso se pide **después del primer resultado útil**: «¿Te avisamos cuando toque hacer el súper? Máximo una vez por semana.» [ Sí ] [ No, gracias ]
- El aviso trae algo suyo: «Tu lista está lista. Hoy sale mejor en Bodega Aurrera.» Nunca «Te extrañamos».
- Dos avisos sin abrir: baja a uno al mes. Dos más: se apaga solo.
- Nada en la noche, ni culpa por la racha.
- **[Dato]** En iPhone los avisos solo funcionan si la persona agrega la página a su inicio [24]. A quien no lo haga, el recordatorio le aparece dentro de la app.

### Trampa

Sin premio en dinero hay poco que ganar. Lo que queda es ensuciar precios:

- **Ya existe:** aviso de ticket repetido, límite de envíos, precio raro en espera, más personas y 3 días distintos para un cambio grande, reportes y moderación.
- **Se agrega:** un ticket guardado sin revisar y que no cuadra le sirve a la persona, pero no cambia el precio de nadie.

### Funciones, por impacto

| Orden | Función                                  | Qué existe                                                 | Qué falta                                                                   |
| ----- | ---------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------- |
| 1     | Resultado al guardar                     | Comparación por producto y ciudad, subida de precio propia | Juntarlos en la pantalla que sigue al ticket                                |
| 2     | Lectura confiable de las cadenas grandes | Lector, revisión y 25 perfiles, 23 sin comprobar           | Tickets reales de cada cadena y medir cuántos cuadran                       |
| 3     | Precios de Profeco como base             | Nada                                                       | Confirmar licencia, cobertura y formato; unir nombres sin confundir tamaños |
| 4     | Foto y ya                                | Un toque si no hay dudas; el ticket a medias se conserva   | Guardar solo cuando cuadra y apartar lo dudoso                              |
| 5     | Lista que se hace sola                   | Lista con total por tienda y «Lo que más compras»          | Llenarla con sus compras                                                    |
| 6     | Mandar la lista                          | Compartir el enlace de recuperar tickets                   | Un enlace de lista, sin gasto ni nombre                                     |
| 7     | Primera vez más ligera                   | Barra de avance y lector guardado                          | Bajarlo antes, avisar el tamaño y ofrecer wifi                              |
| 8     | Aviso semanal                            | Avisos dentro de la app                                    | Permiso, instalación y calendario                                           |
| 9     | Recibir fotos con «Compartir»            | Subir una foto                                             | Solo Android: **[Dato]** el iPhone no lo permite en páginas web [24]        |

**Orden importa:** no conviene anunciar «ve si pagaste de más» antes de tener 1, 2 y 3. Sería una promesa rota.

### Legal por confirmar con un abogado

- Aviso de privacidad según la ley de datos de 2025 **[Dato]** [25]. Un ticket puede revelar salud, por ejemplo medicinas; conviene dejar la farmacia fuera de lo que se comparte.
- Licencia de los datos de Profeco. Una fuente de terceros dice que piden solo dar crédito; **no pude abrir la página oficial**.
- Usar nombres de cadenas y decir «más barato» sin que parezca anuncio ni acusación.

## 7. El respaldo: «Te pagamos el súper»

**Promesa:** «Cada semana le pagamos el súper a alguien.» Ocho palabras. Combina el premio (13), foto y ya (27) y «Te
subió» (6).

No es la segunda en puntos: B y E sacan más. Se elige porque ellas comparten el punto débil de A, que es necesitar
precios de otros. Esta no los necesita.

- **Cuándo usarla:** si no se pueden usar los datos de Profeco y menos de la mitad de los tickets recibe una comparación.
- **Antes:** «Tu ticket puede ser el que pagamos esta semana. Participar es gratis.»
- **Después:** «Listo, tu ticket de $843 participa el viernes.» Y abajo, lo que le subió.
- **Si no se lee:** «Tu ticket sí participa. Lo revisamos nosotros si sales ganador.» Requiere que la persona acepte conservar la foto.
- **Si no gana:** «Esta semana no fue la tuya. Tu próximo ticket vuelve a participar.»
- **Reglas:** tope de $1,000, un ticket por persona al día, ticket de los últimos 7 días, revisión antes de pagar y nombre del ganador solo si acepta.
- **Límites:** ningún peso sale antes de tener permiso de Segob y aviso a Profeco. No se pide pagar ni comprar algo para entrar.

## 8. Suposiciones más débiles

1. **Que el lector funcione.** Solo 6 tickets reales, y con ellos se ajustó. Si en la vida real lee la mitad, ninguna estrategia salva la app.
2. **Que Profeco cubra lo que la gente compra y dónde.** No confirmé ciudades, cuántos productos coinciden ni la licencia.
3. **Que «pagaste de más» haga volver.** No hallé un estudio que lo mida. El más cercano, con cupones, favoreció hablar de ganar y no de perder [26]. Por eso el texto dice «pudiste pagar menos».
4. **Que la gente cambie de tienda.** Quizá solo quiera saber. La lista sirve igual.
5. **Todas las calificaciones y los porcentajes de los escenarios.** Son mi criterio. Si A retiene 18 % en lugar de 25 %, gana el sorteo.
6. **Que haya tickets.** Mucha compra es en tiendita, mercado y tianguis.

Qué mediría si se construye: tickets que cuadran solos, tickets que reciben una comparación y personas con un segundo
ticket en 14 días.

## 9. Fuentes

Consultadas el 30 de diciembre de 2026. **Abierta** es que leí la página. Las demás las leí en el resumen del buscador:
conviene abrirlas antes de citarlas.

1. [El Financiero, Gelt en México](https://www.elfinanciero.com.mx/opinion/de-jefes/2022/01/06/gelt-la-plataforma-que-paga-por-ver-tu-ticket/). Abierta.
2. [Gelt México, aviso de cierre](https://gelt.com/mx/home-borrador/). Abierta.
3. [Moneo](https://www.moneo.cash/) y [Legal Paradox](https://www.legalparadox.com/fintech/moneo).
4. [Fetch, agosto de 2026](https://www.prnewswire.com/news-releases/fetch-launches-industrys-first-rewarded-video-for-consumers-in-a-shopping-mindset-302843825.html). Cifra de la empresa.
5. [Reseña de Fetch](https://appcashout.org/is-fetch-rewards-legit/) y [quejas de Fetch](https://unstar.app/blog/does-fetch-rewards-pay-is-it-legit-app-reviews-2026). Blogs.
6. [Receipt Hog en Trustpilot](https://www.trustpilot.com/review/www.receipthog.com?page=5) y [comparación de apps](https://unstar.app/blog/rakuten-ibotta-fetch-honey-upside-cashback-apps-ranked-2026). Quien opina ahí no representa a todos.
7. [Basket en AppBrain](https://www.appbrain.com/appstore/basket-grocery-shopping/ios-1060139875), [quejas](https://justuseapp.com/en/app/1060139875/basket-grocery-shopping/problems) y [GroceryChop](https://grocerychop.com/blog/basket-alternatives), que es competidor.
8. [Menor Preço en Google Play](https://play.google.com/store/apps/details?id=br.gov.pr.celepar.sefa.mp&hl=en_US).
9. [Naritomi, «Consumers as Tax Auditors», 2019](https://www.aeaweb.org/articles?id=10.1257%2Faer.20160658).
10. [Tomasic y otros, Tiramisu, 2014](https://www.ri.cmu.edu/pub_files/Tiramisu_CSCW14.pdf). Solo vi el resumen, sin cifras.
11. [Open Prices](https://prices.openfoodfacts.org/) y [análisis independiente](https://github.com/mrrishit909/open-prices).
12. [Ater y Rigbi, precios en Israel](https://falk.huji.ac.il/sites/default/files/falkheb/files/ater_rigbi.pdf).
13. [Duolingo, mejoras a la racha](https://blog.duolingo.com/improving-the-streak).
14. [INEGI, ENDUTIH 2025](https://en.www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/endutih/ENDUTIH_25_RR.pdf). Los 100 millones son 97 % de 103.2 millones.
15. [NIQ, visitas por canal](https://www.thevipp.vip/2026/10/canal-tradicional-en-mexico-genera.html). Abierta; es un blog que reproduce a NIQ.
16. [The Logistics World, con datos de NIQ](https://thelogisticsworld.com/actualidad-logistica/el-canal-tradicional-mantiene-su-liderazgo-en-el-consumo-mexicano/). Abierta.
17. [El Asegurador, encuesta de Research Land](https://www.elasegurador.com.mx/blog/85-de-mexicanos-preve-mas-aumentos-de-precios-en-2026/). Sin tamaño de muestra a la vista.
18. [Gastrolab, con datos de Profeco](https://www.gastrolabweb.com/tendencias/2026/5/4/diferencia-de-precios-de-la-canasta-basica-en-supermercados-llega-los-16450-profeco-65464.html).
19. [BYYD, América Latina 2026](https://www.byyd.me/en/blog/2026/09/latam-mobile-market-in-2026-growth-opportunities-user-behavior-and-app-marketing-trends/). Otras fuentes dan cifras más altas.
20. [Profeco, datos abiertos](https://datos.profeco.gob.mx/datos_abiertos/qqp.php) y [catálogo 2026](https://www.datos.gob.mx/dataset/programa_quien_es_quien_precios_2026). Ninguna abrió desde aquí; retraso y licencia vienen de proyectos de terceros, como [AppDespensa](https://github.com/TitanioJose/AppDespensa).
21. [Profeco, aviso de promoción](https://www.gob.mx/public/tramites/detalleTramite.xhtml?homoclave=PROFECO-00-008), [NOM-028](https://dof.gob.mx/normasOficiales/2843/SEECO/SEECO.htm) y [Sánchez Devanny](https://sanchezdevanny.com/es/tendencias/reportes-y-articulos-legales/retos-y-tendencias-del-retail-en-mexico).
22. [El Imparcial, precio de la etiqueta](https://www.elimparcial.com/mexico/2026/09/29/la-tienda-tiene-que-respetarte-el-precio-de-la-etiqueta-de-esto-depende/). Abierta.
23. [Tarifas de WhatsApp en México](https://www.goeva.ai/en/resources/whatsapp-business-api-pricing-mexico). De un proveedor, no de Meta.
24. [Límites de las páginas web en iPhone](https://tappwa.com/blog/ios-pwa-limitations-2026) y [avisos en iPhone](https://relaybell.com/blog/ios-web-push-2026). Blogs.
25. [Greenberg Traurig, ley de datos de 2025](https://www.gtlaw.com/-/media/files/insights/alerts/2025/3/alerta-gt_nueva-ley-federal-de-proteccion-de-datos-personales-en-posesion-de-los-particulares.pdf?rev=d38b3e556aac464cb7a5068e937122ad).
26. [Diamond, cupones y forma de decirlo](http://www.communicationcache.com/uploads/1/0/8/8/10887248/the_effect_of_framing_on_the_choice_of_supermarket_coupons.pdf). Mide cupones, no tickets.
