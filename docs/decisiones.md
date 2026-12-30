# Decisiones

Dudas que resolví con la opción más segura. Cambia la que no te guste.

| Tema                          | Decisión                                                                                                                                                          | Por qué                                                          |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Moneda                        | Solo pesos mexicanos. Un ticket en dólares se rechaza; en la frontera se usa el total en pesos.                                                                   | Lo pediste tú                                                    |
| Cuenta                        | Opcional, con usuario y contraseña, sin correo. Se recupera con un código que se muestra una sola vez.                                                            | Menos datos personales y no hace falta un servicio de correo     |
| Permisos                      | MODERATOR oculta precios y productos. Solo ADMIN ignora a una persona o cambia cuentas. Piden contraseña cada 12 horas.                                           | Ignorar a alguien quita todos sus precios                        |
| Moderar                       | Nada se borra: se oculta y se puede deshacer.                                                                                                                     | Toda acción debe poder deshacerse                                |
| Quién subió un precio         | El moderador ve cuántas personas, nunca quiénes.                                                                                                                  | Ninguna respuesta puede identificar quién compró                 |
| Cambio de precio              | Con un precio ya conocido, uno muy distinto necesita el doble de personas y en 3 días distintos. Un voto por persona.                                             | Cinco cuentas de acuerdo le ganaban a tres honestas              |
| Salir o cambiar contraseña    | Cierra los otros teléfonos. El enlace privado de tickets de este teléfono sigue sirviendo.                                                                        | No perder los tickets                                            |
| Fotos de productos            | Se quedan en el teléfono al salir de la cuenta.                                                                                                                   | Nunca se subieron                                                |
| Límite de intentos            | 10 contraseñas malas en 15 minutos. Se guarda en memoria: se reinicia con la API.                                                                                 | Basta con un solo servidor; con varios hay que moverlo a la base |
| Nombre sin tamaño             | No se une con otros si hay varias presentaciones o el nombre es específico.                                                                                       | Unir mal es peor que no unir                                     |
| Promoción                     | Se guarda precio normal, precio pagado y condición. Se publica marcada como oferta.                                                                               | No debe pasar por precio normal                                  |
| Impuesto aparte               | El ticket cuenta en tus gastos, pero sus precios no se comparan.                                                                                                  | Esos precios no son lo que se paga                               |
| Suma que no cuadra            | Se señala el renglón sospechoso y se ofrece un cambio. Nunca se cambia solo.                                                                                      | No ajustar números en silencio                                   |
| Precio que nadie más confirma | Con 4 teléfonos en la misma tienda en 14 días, un precio lejos de la mediana espera confirmación. Una oferta sí se publica.                                       | Un solo teléfono no debe cambiar el precio de todos              |
| Precio viejo más bajo         | No gana como "el más barato". La ficha avisa que existe.                                                                                                          | Puede haber cambiado                                             |
| Fecha futura                  | Se avisa, se conserva y cuenta el día en que se guardó.                                                                                                           | No perder el ticket                                              |
| Precio del renglón vecino     | Se compara con lo que otros pagan. Si parece cambiado, no se publica y se pregunta; nunca se cambia solo. Si nadie ha comprado ninguno de los dos, no se detecta. | La suma cuadra igual                                             |
| Deshacer uniones              | Comando, no pantalla.                                                                                                                                             | Separar cambia los precios de todos                              |
| Bases                         | `comprecio_rondas_test` para las rondas y `comprecio_mision_test` para las pruebas.                                                                               | No tocar tus datos                                               |

## Al publicar

1. Aplica las migraciones `20261230120000_promo_and_splits` y `20261230180000_accounts_and_moderation`.
   Solo agregan; no borran nada.
2. Publica **primero la API** y después la web. La API anterior rechaza el campo `promo`, y un ticket
   rechazado no se vuelve a mandar solo (salvo los de más de 200 renglones, que se reintentan una vez).
3. Corre `npm run products:regroup` para reagrupar lo ya guardado.
4. Crea tu cuenta en la app y hazla administradora: `npm run accounts:rol -- tu_usuario ADMIN`.
