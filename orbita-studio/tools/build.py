from pathlib import Path
import base64,json,re
root=Path(__file__).resolve().parent.parent
html=(root/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<script type="importmap">.*?</script>','',html,flags=re.S)
html=html.replace('<script src="./vendor/runtime.js"></script>','')
def b64(p):return base64.b64encode(p.read_bytes()).decode()
model=b64(root/'assets/studio.glb')
image_dirs=('meters','room','v58-room')
assets={p.relative_to(root).as_posix():'data:image/'+p.suffix[1:]+';base64,'+b64(p)
        for folder in image_dirs for p in sorted((root/'assets'/folder).glob('*'))
        if p.suffix in {'.webp','.png'}}
code='const T=globalThis.ORBITA_THREE,GLTFLoader=globalThis.ORBITA_GLTF,RoomEnvironment=globalThis.ORBITA_ENV;\n'
for n in ['units','routing','wav','dsp-host','audio','meters','room','main']:
 s=(root/'src'/f'{n}.js').read_text(encoding='utf-8');s=re.sub(r'^import .*?;\s*$', '',s,flags=re.M);s=re.sub(r'\bexport (?=(?:const|class|(?:async )?function)\b)','',s);code+=s+'\n'
wasm=b64(root/'assets/orbita-dsp.wasm')
worklet=(root/'src/orbita-worklet.js').read_text(encoding='utf-8')
scripts='<script>'+ (root/'vendor/runtime.js').read_text(encoding='utf-8')+'</script><script>globalThis.ORBITA_MODEL='+json.dumps(model)+';globalThis.ORBITA_ASSETS='+json.dumps(assets)+';globalThis.ORBITA_WASM='+json.dumps(wasm)+';globalThis.ORBITA_WORKLET='+json.dumps(worklet)+';</script><script>(()=>{'+code+'})();</script>'
html=html.replace('<script type="module" src="./src/main.js"></script>',scripts)
(root/'muestra-google.html').write_text(html,encoding='utf-8')
