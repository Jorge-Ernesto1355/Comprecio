# Decisiones

Dudas que resolví con la opción más segura. Cambia la que no te guste.

| Tema                          | Decisión                                                                                                                    | Por qué                                                |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Moneda                        | Solo pesos mexicanos. Un ticket en dólares se rechaza; en la frontera se usa el total en pesos.                             | Lo pediste tú                                          |
| Cuentas y roles               | No los inventé. Probé lo equivalente: sin token, token de otro, id de otro.                                                 | La app no tiene cuentas; agregarlas cambia el producto |
| Nombre sin tamaño             | No se une con otros si hay varias presentaciones o el nombre es específico.                                                 | Unir mal es peor que no unir                           |
| Promoción                     | Se guarda precio normal, precio pagado y condición. Se publica marcada como oferta.                                         | No debe pasar por precio normal                        |
| Impuesto aparte               | El ticket cuenta en tus gastos, pero sus precios no se comparan.                                                            | Esos precios no son lo que se paga                     |
| Suma que no cuadra            | Se señala el renglón sospechoso y se ofrece un cambio. Nunca se cambia solo.                                                | No ajustar números en silencio                         |
| Precio que nadie más confirma | Con 4 teléfonos en la misma tienda en 14 días, un precio lejos de la mediana espera confirmación. Una oferta sí se publica. | Un solo teléfono no debe cambiar el precio de todos    |
| Precio viejo más bajo         | No gana como "el más barato". La ficha avisa que existe.                                                                    | Puede haber cambiado                                   |
| Fecha futura                  | Se avisa, se conserva y cuenta el día en que se guardó.                                                                     | No perder el ticket                                    |
| Precio del renglón vecino     | Sin precio unitario impreso no se puede detectar. Queda como límite.                                                        | La suma cuadra igual                                   |
| Deshacer uniones              | Comando, no pantalla.                                                                                                       | Sin moderadores, cualquiera podría separar productos   |
| Bases                         | `comprecio_rondas_test` para las rondas y `comprecio_mision_test` para las pruebas.                                         | No tocar tus datos                                     |

## Al publicar

1. Aplica la migración `20261230120000_promo_and_splits`.
2. Publica **primero la API** y después la web. La API anterior rechaza el campo `promo`, y un ticket
   rechazado no se vuelve a mandar solo.
3. Corre `npm run products:regroup` para reagrupar lo ya guardado.
