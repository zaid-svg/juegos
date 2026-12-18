# ÓRBITA Studio 01 · Despieces V5.8.2

Los siete despieces en `references/despieces/` aportan los frontales, la textura de las tapas y los laterales, las formas de las perillas y las piezas de los medidores e interruptores. El Tube-Tech también incorpora las vistas de los conectores traseros. Los dos racks 500 conservan sus ocho módulos y su encendido individual. Los módulos que carecen de un frontal propio en la lámina usan las piezas del formato 500 más cercano.

Los selectores de frecuencia del Pultec siguen las posiciones del EQP‑1A. El release del 1176 acelera al girar hacia la derecha. El sonido se prueba con señales sintéticas. Para validar la fidelidad de curvas, tiempos y armónicos se necesitan mediciones de ambas unidades físicas. [Pultec EQP‑1A](https://pulsetechniques.com/products/eqp-1a) · [Manual del 1176LN](https://media.uaudio.com/assetlibrary/1/1/1176ln_manual.pdf#page=8).

[SSL Fusion](https://www.solidstatelogic.com/assets/uploads/downloads/fusion/Fusion%20User%20Guide%20V1.2.1.pdf#page=8) · [Tube-Tech CL 1B](https://www.tube-tech.com/wp-content/uploads/2017/11/Brochure-CL1B.pdf#page=1) · [Apollo x8](https://media.uaudio.com/support/manuals/hardware/Apollo%20x8%20Hardware%20Manual.pdf) · [Chandler TG12413](https://chandlerlimited.com/wp-content/uploads/2013/01/zener-limiter-manual.pdf#page=1) · [API Lunchbox](https://apiaudio.com/product/6-slot-high-current-lunchbox/).

## Abrir, compartir y editar

- Para probar o compartir con alguien, alcanza con `muestra-google.html`. Abrir en Chrome o Edge. El HTML funciona sin conexión y la pista se decodifica localmente.
- Para editar usar `src/`, `index.html` y `assets/`. Desde la carpeta del proyecto, ejecutar `python tools/serve.py` y abrir `http://127.0.0.1:8000/`. Este servidor es local.
- `python tools/build.py` reconstruye el HTML. `node --test tests/core.test.js` ejecuta las pruebas.
- En **Ambiente → Resolución** podés elegir Automática, Nativa o Fluida. Automática ajusta la resolución interna durante el movimiento si la pantalla y el equipo lo necesitan y recupera nitidez en reposo.
- La escena sigue el arrastre del fondo. Los mandos responden hacia arriba o hacia la derecha para subir, con Shift para ajuste fino.

La escena base de Blender se incluye como `assets/studio-editable.blend`. Para editar los mandos reconstruidos en Blender, importá `assets/studio.glb`. Con Pillow y NumPy, regenerar el GLB desde la carpeta del proyecto usando:

```sh
python tools/controls_from_teardowns.py assets/studio-v58-ajustada.glb references/despieces assets/perillas-temporales.glb --shared
python tools/replace_rack_hardware.py assets/perillas-temporales.glb references/despieces assets/studio.glb
python tools/build.py
```
