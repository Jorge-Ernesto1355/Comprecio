# Tickets de referencia

Lo que leyó la cámara en tickets reales y su respuesta correcta. Sin fotos ni datos personales.

- `ajuste`: tickets que se usaron para mejorar el lector.
- `medida`: tickets que el lector no ha visto. Solo estos dicen qué tan bien lee. Si uno se usa para arreglar algo,
  pásalo a `ajuste`.

Para agregar uno:

1. `npm run cadenas:agregar -- foto.jpg medida`
2. Corrige `expected` en el archivo nuevo, viendo el papel.
3. Revisa que no quede ningún nombre, teléfono, tarjeta ni folio.
4. `npm run cadenas:medir`
