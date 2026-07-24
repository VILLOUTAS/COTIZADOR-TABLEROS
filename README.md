# Cotizador online — Casa Diseño Multiespacio

Aplicación web ejecutable para cotizar tableros, ingresar o importar piezas,
configurar tapacantos y obtener un plano de corte.

## Ejecutar en el computador

Requiere Node.js 20 o superior.

```bash
npm install
npm run dev
```

Abrir la dirección que aparece en la consola.

## Compilar

```bash
npm test
npm run build
```

La versión lista para publicar queda en `dist/`.

Este paquete ya incluye una compilación verificada. Para revisarla sin volver a
compilar:

```bash
python3 -m http.server 8080 -d dist
```

Luego abrir `http://localhost:8080`.

## Publicar desde GitHub

1. Crear un repositorio vacío.
2. Copiar todos los archivos de esta carpeta.
3. Ejecutar:

```bash
git init
git add .
git commit -m "Cotizador Casa Diseño"
git branch -M main
git remote add origin URL_DEL_REPOSITORIO
git push -u origin main
```

El flujo `.github/workflows/pages.yml` compila y publica automáticamente la
aplicación en GitHub Pages. En GitHub, configurar **Settings → Pages → Source**
como **GitHub Actions**.

## Alcance incluido

- Logo Casa Diseño Multiespacio.
- Datos obligatorios del proyecto y validación de RUT chileno.
- Selección progresiva de categoría y producto.
- Veta longitudinal, transversal o sin veta mediante iconos.
- Ingreso manual e importación Excel con revisión previa.
- Tapacantos agrupados por material y espesor.
- Descuento del espesor de tapacanto en la medida de corte.
- Subtotales de tableros, tapacantos, corte y servicio de tapacanto; IVA 19 %.
- Optimización que prioriza cortes longitudinales completos con sierra de 2 mm.
- Plano con código, nombre, medidas parciales y acumulativas, veta y tapacantos.
- Exportación PDF, guardado local de proyectos y estados Cotización/Venta/Producción.

Los productos y precios de `src/data.js` son demostrativos y deben reemplazarse
por el catálogo comercial vigente antes de usar la aplicación en producción.

## Formato Excel

La aplicación incluye un botón para descargar una plantilla. Reconoce las
columnas: `codigo`, `nombre`, `largo`, `ancho`, `cantidad`, `veta` y `notas`.

## Fuera de esta versión

Pago en línea, reserva automática de stock, integración con CortePerfecto,
envíos por WhatsApp/correo y administración avanzada de retazos.
