# ÓRBITA Studio 01 · Despieces V5.8.2

Los siete despieces en `references/despieces/` aportan los frontales, la textura de las tapas y los laterales, las formas de las perillas y las piezas de los medidores e interruptores. El Tube-Tech también incorpora las vistas de los conectores traseros. Los dos racks 500 conservan sus ocho módulos y su encendido individual. Los módulos que carecen de un frontal propio en la lámina usan las piezas del formato 500 más cercano.

Se montaron 140 controles a partir de los 28 modelos GLB suministrados, con geometría indexada compartida y aros del Apollo fijos. Las circulares mantienen su simetría y los selectores conservan su puntero. Se redujeron los triángulos de las mallas compartidas de 78.380 a 43.064 con un límite de error geométrico. El Tube-Tech usa la relación ancho/alto del frontal suministrado y un separador negro retraído en su antigua abertura.

## Motor de audio · Paso 1

- **Eco** reduce la resolución del 3D y congela el mapa de sombras. **Studio Live** utiliza 4× en los saturadores que ofrece el motor actual. **Mastering Render** mantiene el procesamiento del rack durante el bounce y utiliza un guardián de salida WASM en f64 con una estimación de picos interpolada a 8×. El buffer del renderer del navegador sigue siendo Float32. [OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext) · [AudioBuffer](https://developer.mozilla.org/en-US/docs/Web/API/AudioBuffer/getChannelData).
- **Auriculares · Sala** usa la escucha espacial de la cámara. **Focus** aproxima el límite inferior de 90 Hz y detiene el subwoofer virtual. **Monitores físicos** enciende la salida directa con una transición suave y desconecta el procesamiento espacial. El PDF aportado es del Trio11 Be. El rango inferior de Focus sirve para aproximar ese modo. La fase acústica necesita las mediciones del Trio6 Be y la BRIR de la sala.
- **0 VU** usa −18 dBFS de referencia por defecto, con −14 y −20 disponibles. El valor calibra los VU y los umbrales de compresión actuales.
- La **mezcla paralela del PX3000** alinea por muestras el retorno procesado y el directo cuando existe latencia conocida. El paso por FET y limitador mide una vez por frecuencia de muestreo la latencia de lookahead del compresor del propio navegador. La mezcla queda deshabilitada en ramas con latencia sin medir. La compensación de retardo mantiene los transitorios alineados, mientras que la fase propia de los filtros puede variar. [Web Audio](https://www.w3.org/TR/webaudio/).
- El callback reutiliza sus buffers, y el código C++ omite la mezcla en silencio una vez transcurrido su umbral. La infraestructura del navegador continúa ejecutando el callback. Los circuitos de cada módulo y la hibernación individual pertenecen a los pasos de sustitución de los DSP. Las pruebas de banco y la estabilidad en una PC física de 4 GB siguen pendientes.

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
python tools/controls_from_teardowns.py assets/studio-v58-ajustada.glb references/despieces perillas-temporales.glb --shared
python tools/replace_rack_hardware.py perillas-temporales.glb references/despieces chasis-temporales.glb --assets assets
python tools/mount_supplied_knobs.py chasis-temporales.glb references/perillas-glb.zip rack-temporal.glb
node tools/optimize_knobs.mjs rack-temporal.glb assets/studio.glb node_modules/meshoptimizer/meshopt_simplifier.js
python tools/build_dsp.py --zig zig
python tools/build.py
```

Instalá `meshoptimizer@1.0.1` solo para repetir la optimización fuera del navegador. La demo y el servidor local usan el GLB y el WASM ya compilados. [Meshoptimizer](https://github.com/zeux/meshoptimizer/blob/master/js/README.md).
