# ZATHURA Juegos

Repositorio privado de desarrollo y respaldo. ORBITA Studio 01 V5.8 ajustada ya tiene el código editable, el modelo y la demo en `orbita-studio/`. Los paquetes históricos están en Releases.

La sección pública de Juegos muestra el aviso de mantenimiento. El espacio interno se sirve desde el Worker independiente en `infra/`, con una aplicación de Cloudflare Access y validación del token antes de leer cualquier archivo.

## Actualizar ORBITA

1. Editar en `orbita-studio/` y ejecutar desde esa carpeta `python tools/build.py` y `node --test tests/core.test.js`.
2. Copiar `orbita-studio/muestra-google.html` a `infra/assets/orbita.html`.
3. Probar `node --test infra/access.test.mjs` y desplegar el Worker privado con la configuración `infra/wrangler.jsonc` mediante Wrangler. El sitio público se gestiona desde su propio repositorio.
4. Guardar una revisión de Git y adjuntar el ZIP entregable en una Release privada.

Para sumar otro juego, crear su carpeta de proyecto y una entrada autorizada en el Worker privado. Cualquier alta de colaboradores se controla en GitHub y Cloudflare Access. El audio se procesa en el navegador.

La revisión Despieces V5.8.2 se sirve en `/juegos/privado/orbita-despieces`. Sus cuatro puntos de restauración y el HTML se guardan en la Release privada `orbita-v5.8.2-despieces`. Para reconstruir el despliegue, copiar el HTML de esa Release a `infra/assets/orbita-despieces.html`.
