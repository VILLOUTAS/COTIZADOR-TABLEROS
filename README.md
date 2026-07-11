# Cotizador Casa Diseño V1

Aplicación web estática funcional basada en el archivo `Productos para actualizar (tableros).xlsx`.

## Incluye
- 270 productos con código, descripción y precio base neto.
- Perfiles demo: cliente, vendedor y administrador.
- Catálogo filtrable.
- Creación y almacenamiento local de proyectos.
- Listado de cortes.
- Tapacanto distinto en cada uno de los cuatro cantos.
- Estimación preliminar de tableros por superficie + 12% de merma.
- Cálculo neto, IVA y total.
- Panel administrativo y cambio de estados.
- Exportación CSV.

## Ejecutar localmente
No abrir `index.html` directamente porque el navegador puede bloquear `products.json`.

```bash
python -m http.server 8000
```
Abrir http://localhost:8000

## Publicar en Render
1. Subir esta carpeta a un repositorio de GitHub.
2. En Render seleccionar **New > Static Site**.
3. Conectar el repositorio.
4. Build Command: dejar vacío.
5. Publish Directory: `.`
6. Publicar.

## Antes de uso productivo
La V1 utiliza localStorage y un cálculo preliminar. Para producción se debe conectar Supabase, autenticación real, inventario, optimizador de corte, generación PDF, correos transaccionales y Mercado Pago con webhook.
