# ÓRBITA Studio 01 · V5.8 ajustada

Base visual: el HTML V5.8 Cinema HD suministrado. Conserva sala, iluminación y acabado general del hardware. Se trasladaron los 90 mandos 500 de la V5.12. Los demás mandos se separaron de sus placas conservando el perfil y la foto de origen de la V5.8.

## Abrir, compartir y editar

- Para probar o compartir con alguien, alcanza con `muestra-google.html`. Abrir en Chrome o Edge. El HTML funciona sin conexión y la pista se decodifica localmente.
- Para editar usar `src/`, `index.html` y `assets/`. Desde la carpeta del proyecto, ejecutar `python tools/serve.py` y abrir `http://127.0.0.1:8000/`. Este servidor es local.
- `python tools/build.py` reconstruye el HTML. `node --test tests/core.test.js` ejecuta las pruebas.
- En **Ambiente → Resolución** podés elegir Automática, Nativa o Fluida. Automática ajusta la resolución interna durante el movimiento si la pantalla y el equipo lo necesitan y recupera nitidez en reposo.
- La escena sigue el arrastre del fondo. Los mandos responden hacia arriba o hacia la derecha para subir, con Shift para ajuste fino.

La escena base de Blender se incluye como `assets/studio-editable.blend`. Las perillas corregidas y su geometría están en el GLB editable. Con Pillow y NumPy, regenerar el GLB desde la carpeta del proyecto usando:

```sh
python tools/rebuild_photographic_model.py assets/studio-base.glb assets/studio.glb "../referencias/Altavoz Focal rojo y negro-1.png" --only-controls --cinema-hd
python tools/build.py
```
