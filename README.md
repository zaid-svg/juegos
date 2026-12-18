# ZATHURA Juegos

Repositorio privado de desarrollo y respaldo. La versión de trabajo es ÓRBITA Studio 01 Despieces V5.8.2. Su proyecto editable y los paquetes históricos están en Releases.

La sección pública de Juegos muestra el aviso de mantenimiento. El espacio interno se sirve desde el Worker independiente en `infra/`, con una aplicación de Cloudflare Access y validación del token antes de leer cualquier archivo.

## Actualizar ORBITA

1. Abrir el proyecto editable de Despieces V5.8.2 y ejecutar desde esa carpeta `python tools/build.py` y `node --test tests/core.test.js`.
2. Reemplazar `infra/assets/orbita-despieces.html` con `muestra-google.html`.
3. Probar `node --test infra/access.test.mjs` y desplegar el Worker privado con la configuración `infra/wrangler.jsonc` mediante Wrangler. El sitio público se gestiona desde su propio repositorio.
4. Guardar el ZIP entregable en GitHub privado. La ficha y el enlace de Juegos conservan una sola versión activa.

Para sumar otro juego, crear su carpeta de proyecto y una entrada autorizada en el Worker privado. Cualquier alta de colaboradores se controla en GitHub y Cloudflare Access. El audio se procesa en el navegador.

Despieces V5.8.2 se sirve en `/juegos/privado/orbita-despieces`. Los archivos de trabajo y los puntos de restauración se guardan en la Release privada `orbita-v5.8.2-despieces`. El enlace privado anterior redirige al proyecto activo.
