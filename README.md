# Cotizador Casa Diseño V1.1

Aplicación estática demostrativa para cotizar tableros, piezas, tapacantos, servicios y hojas de corte.

## Novedades V1.1
- Campos obligatorios: proyecto, cliente, RUT y estado.
- Estados simplificados: Cotización, Venta y Producción.
- Materiales agrupados en Melamina 15MM, Melamina 18MM, Tableros EGR y Otros tableros.
- Tapacantos agrupados por PVC/ABS y espesores.
- Aplicación del mismo tapacanto en cuatro cantos y sugerencia por coincidencia de color.
- Importación Excel y descarga de plantilla.
- Optimización preliminar tipo guillotina con pérdida de sierra de 2 mm.
- Descuento de espesores de tapacanto en medidas de corte.
- Hoja de corte exportable a PDF.
- Resumen separado de tableros, tapacantos, corte y servicio de tapacanto.
- Soporte de imágenes ampliables por SKU.

## Imágenes de productos
Crear una carpeta `images` y cargar cada fotografía o textura oficial con el código SKU como nombre, por ejemplo:

`images/62-EGGER-1502.jpg`

La aplicación muestra un marcador cuando la imagen no está disponible. Para representar correctamente la placa completa, usar imágenes rectangulares de alta resolución y proporción equivalente al tablero.

## Importación Excel
Columnas reconocidas:
- Pieza
- Cantidad
- Largo mm
- Ancho mm
- Código material
- Veta

## Publicación en Render
- Tipo: Static Site
- Build Command: vacío
- Publish Directory: `.`

## Advertencia técnica
El algoritmo incluido es una optimización preliminar tipo estantería/guillotina. Antes de liberar órdenes a producción debe validarse contra las restricciones reales de la seccionadora, veta, escuadrado, refilos, secuencia de cortes y retazos reutilizables.
