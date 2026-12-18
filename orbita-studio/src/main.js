import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {UNITS,BANKS} from './units.js';
import {Engine} from './audio.js';
import {DEFAULT_PAIRS,SHORT,portLabel,pair} from './routing.js';
import {LED_SPECS,dbfs,ledCount,vuDeflection} from './meters.js';
import {buildRoom} from './room.js';
const $=id=>document.getElementById(id),engine=new Engine(),status=s=>{$('info').textContent=s};
const R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=.83;R.shadowMap.enabled=true;R.shadowMap.type=2;R.shadowMap.autoUpdate=false;document.body.prepend(R.domElement);
const S=new T.Scene();S.background=new T.Color(0x090a0d);const pmrem=new T.PMREMGenerator(R),env=pmrem.fromScene(new RoomEnvironment(),.04);S.environment=env.texture;S.environmentIntensity=.48;pmrem.dispose();
const L=new T.DirectionalLight(0xffe5cd,1.65);L.position.set(-1.7,2.8,2.30);L.target.position.set(0,.95,.15);S.add(L,L.target);L.castShadow=true;L.shadow.mapSize.setScalar(Math.min(R.capabilities.maxTextureSize,innerWidth<700?1536:3072));Object.assign(L.shadow.camera,{left:-2.9,right:2.9,top:2.8,bottom:-2.8,near:.10,far:10});L.shadow.camera.updateProjectionMatrix();L.shadow.bias=-.00008;L.shadow.normalBias=.001;L.shadow.radius=2.1;let shadowDirty=true,lastShadow=-1000;const invalidateShadow=()=>{shadowDirty=true};
const C=new T.PerspectiveCamera(58,1,.02,30),target=new T.Vector3(0,1.52,0),HOME=new T.Vector3(0,1.72,1.95),PANEL=new T.Vector3(0,Math.sin(.78),Math.cos(.78));let mode='seat',tween=null,ready=false,inspectedUnit=null;
const SWITCH_AXIS=new T.Vector3(1,0,0);
let contextLost=false,frameDirty=true,qualityMode='auto',resolutionScale=1,busyFrames=0;
const requestFrame=()=>{frameDirty=true};
R.domElement.addEventListener('webglcontextlost',event=>{
 event.preventDefault();
 contextLost=true;
 status('Se interrumpió la aceleración gráfica. Esperando a que se recupere…');
});
R.domElement.addEventListener('webglcontextrestored',()=>{
 contextLost=false;
 invalidateShadow();
 requestFrame();
 status(studioHint);
});
const actualDpr=()=>Math.min(devicePixelRatio||1,R.capabilities.maxTextureSize/Math.max(innerWidth,innerHeight));
function renderDpr(){
 const native=actualDpr();
 if(engine.profile==='eco')return Math.min(native,1,Math.sqrt(1250000/(innerWidth*innerHeight)));
 if(qualityMode==='native')return native;
 const budget=Math.min(native,2,Math.sqrt(2400000/(innerWidth*innerHeight)));
 return budget*(qualityMode==='smooth'?.66:resolutionScale);
}
function setRenderResolution(){
 const ratio=renderDpr();
 if(Math.abs(R.getPixelRatio()-ratio)>.015)R.setPixelRatio(ratio);
 requestFrame();
}
const size=()=>{setRenderResolution();R.setSize(innerWidth,innerHeight);C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix()};addEventListener('resize',size);size();C.position.copy(HOME);C.lookAt(target);
function fly(pos,look,fov=50,ms=850){if(tween)tween.done(false);return new Promise(done=>{tween={a:C.position.clone(),b:target.clone(),f:C.fov,pos,look,fov,t:performance.now(),ms,done}})}
function home(){mode='seat';screenMode='off';screenDirty=true;$('game').classList.remove('on');$('back').hidden=true;return fly(HOME.clone(),new T.Vector3(0,1.52,0),Math.max(58,2*Math.atan(.98/C.aspect)*180/Math.PI))}
function view(m){mode=m;$('back').hidden=false;const p=m==='P'?new T.Vector3(1.2,1.338,-.085):new T.Vector3(m==='L'?-1.2:1.2,1.14,.1);const d=Math.max(m==='P'?.42:.78,(m==='P'?.42:.4)/(Math.tan(25*Math.PI/180)*C.aspect));return fly(p.clone().addScaledVector(PANEL,d),p)}
const RACK_LEFT=new Set(['interface','fusion','pultec','fet','opto']);
const rackOf=id=>RACK_LEFT.has(id)?'L':'R';
const isRack=()=>['L','R','P','unit','wiring'].includes(mode);
let activeRack='L';
function inspectUnit(id){
 const f=faces[id];
 if(!ready||!f)return;
 const face=f.box.getCenter(new T.Vector3());
 const fov=44,halfWidth=(f.box.max.x-f.box.min.x)*.57;
 const distance=Math.max(.54,halfWidth/(Math.tan(fov*Math.PI/360)*C.aspect));
 mode='unit';
 inspectedUnit=id;
 activeRack=rackOf(id);
 $('back').hidden=false;
 const unit=UNITS.find(u=>u.id===id);
 status(unit.model+(unit.modules?' · Clic en el indicador inferior para activar o puentear el módulo':' · Arrastrá una perilla · Esc para alejarte'));
 return fly(face.clone().addScaledVector(PANEL,distance),face,fov,460);
}
function showWiring(){
 if(!ready)return;
 mode='wiring';
 $('back').hidden=false;
 status('Cableado trasero · conexiones de ambos racks y el patchbay');
 return fly(new T.Vector3(0,.35,-1.025),new T.Vector3(0,.86,-.16),Math.min(125,Math.max(84,2*Math.atan(1.5/(.85*C.aspect))*180/Math.PI)),680);
}
function leaveCloseup(){
 if(drag){clearPointer();return}
 if(mode==='unit'){view(activeRack);status('Rack · clic en un equipo para acercarte');return}
 if(isRack()){
  mode='studio';
  $('back').hidden=true;
  status(studioHint);
  return fly(new T.Vector3(0,1.82,2.06),new T.Vector3(0,1.40,0),Math.max(59,2*Math.atan(1.05/C.aspect)*180/Math.PI),570);
 }
 return home();
}
const room=buildRoom(T,S,asset,requestFrame);S.traverse(o=>{if(o.isMesh&&!o.material?.transparent&&!o.material?.isMeshBasicMaterial){o.receiveShadow=true;o.castShadow=!!o.userData.cloud||(o.geometry?.type==='BoxGeometry'&&o.material===room.acoustic);/* Acoustic blocks cast soft shadows; no exterior wall/ceiling occluders. */}});const setRoom=v=>{room.setLight(v);L.intensity=.06+1.59*v;requestFrame()};setRoom(1);
// Subtle ambient contact occlusion. These translucent ground/desk decals supplement the
// real shadow map at points of contact without adding another shadow pass.
const aoCanvas=document.createElement('canvas');aoCanvas.width=aoCanvas.height=128;const ag=aoCanvas.getContext('2d'),agrad=ag.createRadialGradient(64,64,4,64,64,64);agrad.addColorStop(0,'rgba(0,0,0,.72)');agrad.addColorStop(.40,'rgba(0,0,0,.47)');agrad.addColorStop(.72,'rgba(0,0,0,.16)');agrad.addColorStop(1,'rgba(0,0,0,0)');ag.fillStyle=agrad;ag.fillRect(0,0,128,128);const aoTex=new T.CanvasTexture(aoCanvas);
function contactShadow(x,y,z,w,d,opacity){const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:aoTex,transparent:true,opacity,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.renderOrder=4;S.add(m);return m}
contactShadow(0,.004,.035,3.85,1.65,.88);
for(const x of [-1.2,1.2])contactShadow(x,.005,.04,.85,.75,.92);
contactShadow(0,.006,3.05,2.15,1.1,.78);const laptopShadow=contactShadow(-.49,.939,-.09,.45,.33,.58);laptopShadow.visible=false;
contactShadow(0,.939,.12,.55,.23,.60);contactShadow(.365,.939,.13,.12,.19,.64);
const screen=document.createElement('canvas');screen.width=1600;screen.height=495;const ctx=screen.getContext('2d'),screenTex=new T.CanvasTexture(screen);screenTex.colorSpace=T.SRGBColorSpace;
const wall=new T.Mesh(new T.PlaneGeometry(4.4,1.36),new T.MeshBasicMaterial({map:screenTex,toneMapped:false}));wall.position.set(0,1.945,-.895);S.add(wall);wall.userData.screen=true;
let screenMode='off',customScreen=null,screenDirty=true,exportBusy=false;function screenPaint(){ctx.fillStyle='#030507';ctx.fillRect(0,0,screen.width,screen.height);if(screenMode==='play'){ctx.fillStyle='#e2e7ec';ctx.font='600 70px system-ui';ctx.textAlign='center';ctx.fillText('PLAY',800,275)}else if(screenMode==='export'){ctx.fillStyle='#e8eaf1';ctx.font='600 44px system-ui';ctx.textAlign='center';ctx.fillText(exportBusy?'RENDERIZANDO WAV':'EXPORTAR MASTER',800,245)}else if(customScreen&&screenMode==='game')customScreen(ctx,screen.width,screen.height,engine);screenTex.needsUpdate=true;screenDirty=false}
const studioHint='Clic para acercarte · arrastrá el fondo para mirar · Esc para alejarte';
const switches=new Map(), chassis=new Map();
let patchBatches=[];
const jacks={A:[],B:[]},faces={},knobs=new Map(),apolloLights=new Set(),faceButtons=[],pickables=[wall],clip=[],cones=[],meters=[],ledFaces=[],cables=[];let pending=null,patchMesh=null;const laptopParts=[],rgbMaterials=new Map();let laptopVisible=false,rgbAnimated=true,rgbTime=0;
function setLaptop(on){laptopVisible=!!on;for(const o of laptopParts)o.visible=laptopVisible;laptopShadow.visible=laptopVisible;$('laptop').setAttribute('aria-pressed',String(laptopVisible));$('laptop').textContent=laptopVisible?'Laptop · visible':'Laptop · oculta';invalidateShadow();emit('laptop',{visible:laptopVisible})}
function setRGB(on){rgbAnimated=!!on;$('rgb').setAttribute('aria-pressed',String(rgbAnimated));$('rgb').textContent=rgbAnimated?'RGB · animado':'RGB · fijo';emit('rgb',{animated:rgbAnimated})}
function animateRGB(t){if(!rgbAnimated||t-rgbTime<45)return;rgbTime=t;for(const [m,i] of rgbMaterials){const hue=(t/8500+i*.16)%1;m.emissive.setHSL(hue,.92,.43);m.color.setHSL(hue,.75,.14)}}
function sofaView(){if(!ready)return;mode='rear';$('back').hidden=false;return fly(new T.Vector3(0,1.47,1.57),new T.Vector3(0,.78,3.06),65,850)}
function sitSofa(){if(!ready)return;mode='sofa';$('back').hidden=false;return fly(new T.Vector3(0,1.18,3.06),new T.Vector3(0,1.45,0),60,850)}

const orig=o=>o.userData.name||o.name,center=o=>new T.Box3().setFromObject(o).getCenter(new T.Vector3());
function facePoint(f,u,v,lift=.003){const b=f.box;return new T.Vector3(T.MathUtils.lerp(b.min.x,b.max.x,u),T.MathUtils.lerp(b.max.y,b.min.y,v),T.MathUtils.lerp(b.min.z,b.max.z,v)).addScaledVector(PANEL,lift)}
const maxAniso=Math.max(1,Math.min(16,R.capabilities.getMaxAnisotropy()));
const tuneTexture=t=>{if(!t?.isTexture)return;t.anisotropy=maxAniso;t.magFilter=T.LinearFilter??1006;t.minFilter=T.LinearMipmapLinearFilter??1008;t.generateMipmaps=true;t.needsUpdate=true};
S.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])for(const t of [m?.map,m?.bumpMap,m?.normalMap,m?.roughnessMap])tuneTexture(t)});for(const t of [room.coneDetail,room.baffleDetail,room.rackDetail,room.blueDetail])tuneTexture(t);
const textureCanvas=(w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tuneTexture(tex);const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';return {c,g,tex}};
const transferUV=(dst,src)=>{dst.flipY=src.flipY;dst.colorSpace=src.colorSpace;dst.wrapS=src.wrapS;dst.wrapT=src.wrapT;dst.offset.copy(src.offset);dst.repeat.copy(src.repeat);dst.center.copy(src.center);dst.rotation=src.rotation;dst.channel=src.channel;tuneTexture(dst)};
const hdMaps=new WeakMap();
function sharpenMap(old){if(!old?.image)return old;if(hdMaps.has(old))return hdMaps.get(old);try{const im=old.image,w=im.width,h=im.height;if(!w||!h)return old;const original=document.createElement('canvas');original.width=w;original.height=h;const g=original.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,w,h);const frame=g.getImageData(0,0,w,h),pixels=frame.data,src=new Uint8ClampedArray(pixels);const lum=i=>src[i]*.2126+src[i+1]*.7152+src[i+2]*.0722;for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=(y*w+x)*4;if(src[i+3]<250)continue;const l=lum(i),near=(lum(i-4)+lum(i+4)+lum(i-w*4)+lum(i+w*4))*.25;const d=l-near;const v=Math.max(-16,Math.min(16,d*(Math.abs(d)<1.7?.12:.82)));for(let k=0;k<3;k++)pixels[i+k]=src[i+k]+v;}g.putImageData(frame,0,0);const scale=Math.min(w>=1450?1.5:2,Math.min(R.capabilities.maxTextureSize,4096)/Math.max(w,h));const {c,g:dst,tex}=textureCanvas(Math.max(w,Math.round(w*scale)),Math.max(h,Math.round(h*scale)));dst.drawImage(original,0,0,c.width,c.height);transferUV(tex,old);tex.name=(old.name||'Hardware')+' | HD source-preserving';hdMaps.set(old,tex);return tex}catch(e){console.warn('HD texture fallback',e);tuneTexture(old);return old}}

function clipLED(o,ch){const old=o.material.map;if(!old?.image)return;const im=old.image,{c,g,tex}=textureCanvas(im.width,im.height);g.drawImage(im,0,0);transferUV(tex,old);const x=Math.round(.727*c.width),y=Math.round(.452*c.height),r=Math.max(2,Math.round(c.width*.004));const original=g.getImageData(x-r,y-r,r*2+1,r*2+1);o.material=o.material.clone();o.material.map=tex;clip[ch]={until:0,last:-1,paint(v){if(v===this.last)return;this.last=v;g.putImageData(original,x-r,y-r);if(v!==1){const a=g.getImageData(x-r,y-r,r*2+1,r*2+1);for(let i=0;i<a.data.length;i+=4){const R=a.data[i],G=a.data[i+1],B=a.data[i+2];if(G>R*1.06&&G>B*1.06){a.data[i]=v===2?Math.min(255,G*1.45):R*.45;a.data[i+1]=v===2?G*.13:G*.28;a.data[i+2]=B*.35}}g.putImageData(a,x-r,y-r)}tex.needsUpdate=true}}}
function meterSetup(){for(const [id,f] of Object.entries(faces)){for(const [file,x,y,r,b,type] of f.hardware?.meters||[]){const im=new Image();im.onload=()=>{const w=(f.box.max.x-f.box.min.x)*(r-x),h=(f.box.max.y-f.box.min.y)/Math.sin(.78)*(b-y);const {c,g,tex}=textureCanvas(288,Math.max(54,Math.round(288*h/w)));const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}));mesh.position.copy(facePoint(f,(x+r)/2,(y+b)/2,.003));mesh.rotation.x=-.78;S.add(mesh);g.drawImage(im,0,0,c.width,c.height);if(!engine.isPowered(id)){g.fillStyle='rgba(5,7,10,.67)';g.fillRect(0,0,c.width,c.height)}tex.needsUpdate=true;requestFrame();meters.push({id,file,type,im,c,g,tex,level:0,last:-1})};im.src=asset('assets/meters/'+file+'.webp')}}}
function meterDraw(){const signal=engine.node&&engine.route().ok;for(const m of meters){const on=engine.isPowered(m.id)&&signal,fx=engine.fx?.[m.id],a=m.id==='opto'&&engine.state.opto.meter===0?engine.inputTap?.opto:engine.tap?.[m.id],rms=on&&!(m.id==='fet'&&engine.state.fet.meter===3)?engine.rms(a):0,gr=m.type==='gr'||m.id==='opto'&&engine.state.opto.meter===1||m.id==='fet'&&engine.state.fet.meter===0;const v=gr?(on?Math.min(1,Math.max(0,-(fx?.n.comp?.reduction||0)/20)):0):vuDeflection(rms,engine.referenceDb);m.level+=(v-m.level)*.32;const q=Math.round(m.level*60),powered=!!engine.isPowered(m.id),key=q+':'+powered;if(key===m.last)continue;m.last=key;let {c,g,im,tex}=m;const w=c.width,h=c.height;g.drawImage(im,0,0,w,h);
 {
  const vertical=m.type==='gr';
  const tipX=vertical?w*(.24-.13*Math.sin(m.level*Math.PI)):w*(.14+.72*m.level);
  const tipY=vertical?h*(.18+.69*m.level):h*(.53-.19*Math.sin(m.level*Math.PI));
  g.strokeStyle=vertical?'#e8bd81':'#261b17';
  g.lineWidth=Math.max(1,w*.0045);
  g.beginPath();g.moveTo(w*(vertical?.70:.5),h*(vertical?.52:.995));g.lineTo(tipX,tipY);g.stroke();
 }if(!powered){g.fillStyle='rgba(5,7,10,.67)';g.fillRect(0,0,w,h)}tex.needsUpdate=true}}
// Reuse photograph's real UVs, so meters stay fixed on the recessed front panel.
function initLeds(id,o){const spec=LED_SPECS[id],lampSpec=o.userData.hardware?.lamps,map=o.material.map;if((!spec&&!lampSpec?.length)||!map?.image)return;const im=map.image,{c,g,tex}=textureCanvas(im.width,im.height);g.drawImage(im,0,0,c.width,c.height);transferUV(tex,map);const sx=c.width/(spec?.size[0]||im.width),sy=c.height/(spec?.size[1]||im.height);o.material=o.material.clone();o.material.map=tex;
 const banks=(spec?.banks||[]).map(b=>({...b,last:-1}));
 const lamps=(lampSpec||[]).map(([u,v,rx,ry,module])=>{const x=Math.max(0,Math.floor((u-rx)*c.width)),y=Math.max(0,Math.floor((v-ry)*c.height)),w=Math.min(c.width-x,Math.ceil(2*rx*c.width)),h=Math.min(c.height-y,Math.ceil(2*ry*c.height));const original=g.getImageData(x,y,w,h);const off=g.getImageData(x,y,w,h);for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){const i=(yy*w+xx)*4,d=Math.hypot((xx-w/2)/(w/2),(yy-h/2)/(h/2)),a=Math.max(0,Math.min(1,(1-d)*3));const rackRail=(id==='api'||id==='ssl500')&&!module;
 const contrast=Math.max(off.data[i],off.data[i+1],off.data[i+2])-Math.min(off.data[i],off.data[i+1],off.data[i+2]);
 const lens=rackRail?Math.min(1,Math.max(0,(contrast-19)/24)):1;
 const k=1-.78*a*lens;for(let c=0;c<3;c++)off.data[i+c]*=k}return{x,y,original,off,module,lastPower:null}});
 ledFaces.push({id,c,g,tex,banks,lamps,sx,sy});}
function updateLeds(){const now=performance.now(),route=engine.route();for(const f of ledFaces){const on=!!engine.node&&route.ok&&engine.isPowered('interface')&&engine.isPowered(f.id)&&(f.id==='interface'||route.units.includes(f.id));let changed=false;const {g,sx,sy}=f;const powered=!!engine.isPowered(f.id);for(const lamp of f.lamps){
  const lit=powered&&(!lamp.module||engine.modulePower[f.id+':'+lamp.module]);
  if(lamp.lastPower===lit)continue;
  lamp.lastPower=lit;
  g.putImageData(lit?lamp.original:lamp.off,lamp.x,lamp.y);
  changed=true;
 }
 for(const b of f.banks){let peak=0,gr=false;if(on&&(!b.module||engine.modulePower[f.id+':'+b.module])){if(b.source.startsWith('input'))peak=engine.peak((engine.state.interface.meter?engine.an:engine.stereoTap?.interface)?.[+b.source.slice(-1)]);else if(b.source.startsWith('out'))peak=engine.peak((f.id==='interface'?engine.an:engine.stereoTap?.[f.id])?.[+b.source.slice(-1)]);else if(b.source==='gr'){
   gr=true;
   const block=engine.fx?.[f.id]?.modules?.[b.module-1];
   const comp=block?.nodes.find(node=>typeof node.reduction==='number');
   peak=Math.min(1,Math.abs(comp?.reduction||0)/18);
  }}
 const elapsed=Math.min(100,now-(b.sampledAt??now));
 b.sampledAt=now;
 b.level=on?Math.max(peak,(b.level||0)*Math.exp(-elapsed/175)):0;
 const count=gr?Math.round(b.level*b.count):ledCount(b.level,b.count);if(count===b.last)continue;b.last=count;changed=true;
 for(let i=0;i<b.count;i++){const x=b.x*sx,y=(b.y-i*b.dy)*sy,w=b.w*sx,h=b.h*sy;
  g.fillStyle='#151b16';g.beginPath();if(b.round)g.ellipse(x,y,w*1.25,h*1.25,0,0,Math.PI*2);else g.rect(x-w*.67,y-h*.82,w*1.34,h*1.64);g.fill();
  const lit=i<count;g.fillStyle=lit?(i>=b.count-1?'#f46b50':i>=b.count-3?'#e8c468':'#8ccb55'):'#354039';g.beginPath();if(b.round)g.ellipse(x,y,w*.72,h*.72,0,0,Math.PI*2);else g.rect(x-w*.5,y-h*.5,w,h);g.fill();
  if(lit){g.fillStyle='#ecffd04d';g.fillRect(x-w*.25,y-h*.28,w*.5,h*.35)}
 }}if(changed)f.tex.needsUpdate=true}}
function asset(path){return globalThis.ORBITA_ASSETS?.[path]||'./'+path}
function setup({scene}){
 S.add(scene);scene.updateMatrixWorld(true);
 const nodes=[],finishedMaterials=new Set();scene.traverse(o=>{nodes.push(o);if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;
  for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m?.isMeshStandardMaterial||finishedMaterials.has(m)||!o.geometry?.attributes?.uv)continue;finishedMaterials.add(m);const name=m.name||'';for(const t of [m.map,m.normalMap,m.bumpMap,m.roughnessMap,m.metalnessMap])tuneTexture(t);if(m.map&&/Focal/i.test(name))m.map=sharpenMap(m.map);
   if(/^(Mechanical RGB|Gaming RGB)|Display|display|index/i.test(name))continue;
   if(/Sofa (charcoal|cushion|stitched)/i.test(name)){m.bumpMap=room.fabricHeight;m.bumpScale=.004;m.roughness=.94;}
   else if(/lacquer/i.test(name)){m.roughness=.18;m.metalness=.22;}
   else if(/brushed|anodized|steel|nickel|aluminum|metal rail/i.test(name)){m.bumpMap=room.brushed;m.bumpScale=.0011;m.roughness=Math.max(.25,m.roughness);}
   else if(/black rubber|phenolic|tactile|powder coat|microtextured|satin enamel|machined cap/i.test(name)){m.bumpMap=room.micro;m.bumpScale=/enamel/.test(name)?.00025:.0011;m.roughness=Math.min(.83,Math.max(.32,m.roughness));}
   else if(/Focal.*baffle/i.test(name)){m.bumpMap=room.baffleDetail;m.bumpScale=.00048;m.roughness=.57;m.metalness=.035;}
   else if(/photograph|original photo|high resolution original|perillas fotográficas/i.test(name)){m.bumpMap=/Pultec|Tube-Tech|500 Series/i.test(name)?room.blueDetail:room.rackDetail;m.bumpScale=.00042;m.roughness=.39;}
   m.needsUpdate=true;
  }
 });const handled=new Set();
 const meshParts=o=>{const result=[];o.traverse(p=>{if(p.isMesh)result.push(p)});return result};
 // The revised GLB stores caps and sockets as multi-material nodes. Pick every primitive,
 // but rotate the shared parent pivot so the cap, skirting and index stay together.
 for(const o of nodes){if(handled.has(o))continue;const n=orig(o);
  const j=n.match(/^PX3000 ([AB]) (\d\d)\s*$/);
  const k=n.match(/control (\d+) single relief$/);
  if(o.userData.apolloBezel){
   for(const part of meshParts(o)){
    part.castShadow=false;
    if(part.material?.emissive?.getHex())apolloLights.add(part.material);
    handled.add(part);
   }
   continue;
  }
  if(n.includes(' solid steel chassis')){
   chassis.set(n,o);
   const unit=UNITS.find(u=>n.startsWith(u.model));
   for(const part of meshParts(o)){
    if(unit){part.userData.unit=unit.id;pickables.push(part)}
    handled.add(part);
   }
   continue;
  }
  if(n==='A row'||n==='B row'){
   o.visible=false;
   for(const part of meshParts(o)){part.visible=false;part.castShadow=false;handled.add(part)}
   continue;
  }
  if(j){jacks[j[1]][+j[2]-1]=center(o);for(const part of meshParts(o)){part.userData.jack=[j[1],+j[2]];pickables.push(part);handled.add(part)}continue}
  if(k){
   const u=UNITS.find(u=>n.startsWith(u.model)),p=u?.params[+k[1]];
   if(u&&p){
    if(o.userData.hiddenByHardware){
     for(const part of meshParts(o)){part.visible=false;part.castShadow=false;handled.add(part)}
     continue;
    }
    const rebuilt=!!o.userData.teardownControl;
    const parts=meshParts(o);
    const binding={u,p,q:o.quaternion.clone(),rebuilt,parts};
    o.userData.knob=binding;
    knobs.set(u.id+':'+p.id,o);
    for(const part of parts){
     if(rebuilt){part.castShadow=false;part.receiveShadow=false}
     part.userData.unit=u.id;
     part.userData.knob=binding;
     pickables.push(part);
     handled.add(part);
    }
    updateKnob(u.id,p,engine.state[u.id][p.id]);
    continue;
   }
  }
  if(!o.isMesh)continue;
  // Independent physical surfaces for moving cones and rings, UV image unchanged.
  if(/^Focal (Woofer|Midrange|Tweeter)/.test(n)&&o.material?.isMeshStandardMaterial){o.material=o.material.clone();o.material.bumpMap=/moving cone/.test(n)?room.coneDetail:room.baffleDetail;o.material.bumpScale=/moving cone/.test(n)?.00063:.00032;o.material.roughness=/moving cone/.test(n)?.74:/Tweeter/.test(n)?.39:.50;o.material.metalness=/Tweeter/.test(n)?.16:.025;o.material.needsUpdate=true;}
  if(/^Focal burgundy veneer/.test(n)&&o.material?.isMeshStandardMaterial){const old=o.material;const mat=new T.MeshPhysicalMaterial({color:old.color.clone(),metalness:.12,roughness:.22,clearcoat:1,clearcoatRoughness:.13,envMapIntensity:1.25});mat.name=old.name+' HD lacquer';o.material=mat;}
  if(n.startsWith('OS2 SM optical')){o.visible=false;o.castShadow=false;continue}
  if(n==='Behringer PX3000 chassis')chassis.set(n,o);
  if(n.startsWith('Optional laptop')){laptopParts.push(o);o.visible=laptopVisible}
  if(n.startsWith('Lounge sofa')){o.userData.sofa=true;pickables.push(o);if(o.material?.name?.includes('upholstery')||o.material?.name?.includes('cushion charcoal')){o.material.bumpMap=room.fabricHeight;o.material.bumpScale=.004;o.material.needsUpdate=true}}
  for(const m of Array.isArray(o.material)?o.material:[o.material]){const zone=m?.name?.match(/^Mechanical RGB zone (\d)/);if(m?.emissive&&(zone||m.name.startsWith('Gaming RGB')))rgbMaterials.set(m,zone?+zone[1]:m.name.includes('violet')?4:2)}
  if(/^(Walnut floor plank|Rear charcoal wall|Side wall|Patch plug|PX3000 patch cable)/.test(n)){o.visible=false;o.castShadow=false;continue}
  const foc=n.match(/Focal (Woofer|Midrange) moving cone\s*(-?1)/);if(foc)cones.push({o,base:o.position.clone(),dir:new T.Vector3(0,0,1).applyQuaternion(o.quaternion),ch:foc[2]==='-1'?0:1,woofer:foc[1]==='Woofer'});
  if(n==='Focal actual baffle -1'||n==='Focal actual baffle 1')clipLED(o,n.endsWith('-1')?0:1);
  if(n.startsWith('PX3000 brushed')){patchMesh=o;pickables.push(o)}
  for(const u of UNITS){if(!n.startsWith(u.model))continue;o.userData.unit=u.id;if(/faceplate|chassis|control/.test(n))pickables.push(o);if(n.includes('original faceplate')){faces[u.id]={box:new T.Box3().setFromObject(o),hardware:o.userData.hardware};initLeds(u.id,o)}}
 }
 room.door.traverse(o=>{if(o.isMesh)pickables.push(o)});S.traverse(o=>{if(o.userData.light)pickables.push(o)});
 batchStaticHardware(pickables.filter(part=>part.userData.jack));
 batchRotaryControls();
 mountSwitches();
 mountRearWiring();
 setLaptop(laptopVisible);setRGB(rgbAnimated);meterSetup();updateLeds();buttonSetup();drawCables();createPatchLabels();invalidateShadow();updateSwitches();ready=true;$('load').remove();status(studioHint);screenPaint();
}
const loader=new GLTFLoader();if(globalThis.ORBITA_MODEL){loader.parse(Uint8Array.from(atob(globalThis.ORBITA_MODEL),s=>s.charCodeAt(0)).buffer,'',setup,e=>{$('load').textContent='Error del modelo: '+e.message})}else loader.load(asset('assets/studio.glb'),setup,undefined,e=>{$('load').textContent='Error del modelo: '+e.message});
function buttonSetup(){
 for(const u of UNITS){
  const f=faces[u.id];
  for(const [param,x,y,value,width,height,photo] of f?.hardware?.buttons||[]){
   const p=u.params.find(paramInfo=>paramInfo.id===param);
   if(!p)continue;
   const w=width?(f.box.max.x-f.box.min.x)*width:.012;
   const h=height?(f.box.max.y-f.box.min.y)*height/Math.sin(.78):.016;
   const material=new T.MeshStandardMaterial({
    color:photo?0xffcc66:0x333436,roughness:.53,transparent:!!photo,depthWrite:!photo
   });
   const m=new T.Mesh(new T.BoxGeometry(w,h,.004),material);
   m.position.copy(facePoint(f,x,y,.003));
   m.rotation.x=-.78;m.userData.button={u,p,value};m.userData.unit=u.id;
   faceButtons.push({m,u,param,value,photo,rest:m.position.clone()});
   S.add(m);pickables.push(m);
  }
 }
 updateFaceButtons();
}
function updateFaceButtons(){
 for(const {m,u,param,value,photo,rest} of faceButtons){
  const current=engine.state[u.id][param];
  const active=value==null?!!current:current===value;
  if(photo)m.material.opacity=active?.32:0;
  else{
   m.position.copy(rest).addScaledVector(PANEL,active?-.002:0);
   m.material.emissive.setHex(active?0xb1601f:0);
  }
 }
}
// Draw fixed socket and fastener geometry once per material. Keep original
// socket meshes on the raycaster's layer with their port IDs and world matrices.
function batchStaticHardware(parts){
 const groups=new Map(),batches=[];
 for(const part of parts){
  const {geometry,material}=part;
  const attributes=geometry.attributes;
  if(!geometry.index||!attributes.normal||material.map||material.normalMap||material.bumpMap)continue;
  if(!groups.has(material))groups.set(material,[]);
  groups.get(material).push(part);
 }
 for(const [material,meshes] of groups){
  if(meshes.length<2)continue;
  const positions=[],normals=[],indices=[];
  for(const part of meshes){
   part.updateWorldMatrix(true,false);
   const g=part.geometry.clone().applyMatrix4(part.matrixWorld);
   const {position,normal}=g.attributes,offset=positions.length/3;
   for(let i=0;i<position.count;i++){
    positions.push(position.getX(i),position.getY(i),position.getZ(i));
    normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
   }
   for(let i=0;i<g.index.count;i++)indices.push(g.index.getX(i)+offset);
   part.layers.set(1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setIndex(indices);
  const batch=new T.Mesh(g,material);
  batch.castShadow=meshes.some(part=>part.castShadow);
  batch.receiveShadow=meshes.some(part=>part.receiveShadow);
  S.add(batch);batches.push(batch);
 }
 return batches;
}
function batchRotaryControls(){
 const groups=new Map();
 for(const control of knobs.values()){
  const binding=control.userData.knob;
  if(!binding?.rebuilt)continue;
  for(const part of binding.parts){
   if(!groups.has(part.geometry))groups.set(part.geometry,[]);
   groups.get(part.geometry).push(part);
  }
 }
 for(const controls of groups.values()){
  if(controls.length<2)continue;
  const {geometry,material}=controls[0];
  const batch=new T.InstancedMesh(geometry,material,controls.length);
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  controls.forEach((control,index)=>{
   control.layers.set(1);
   control.updateWorldMatrix(true,false);
   batch.setMatrixAt(index,control.matrixWorld);
   control.userData.instance={batch,index};
  });
  batch.computeBoundingSphere();
  // Leave clearance for asymmetric selectors throughout their full rotation.
  batch.boundingSphere.radius+=.025;
  S.add(batch);
 }
}
function updateKnob(uid,p,v){
 const o=knobs.get(uid+':'+p.id);
 if(!o)return;
 const {q,rebuilt,parts}=o.userData.knob;
 const position=controlPosition(p,v);
 const dial=uid==='pultec'&&p.id==='power';
 const tilt=p.type==='switch'&&!dial;
 const zero=rebuilt&&!tilt?.5:controlPosition(p,p.def);
 const turn=(position-zero)*(tilt?.66:dial?1.05:Math.PI*1.5)*(p.reverse?-1:1);
 o.quaternion.setFromAxisAngle(tilt?SWITCH_AXIS:PANEL,-turn).multiply(q);
 o.updateWorldMatrix(true,true);
 for(const part of parts){
  const instance=part.userData.instance;
  if(!instance)continue;
  instance.batch.setMatrixAt(instance.index,part.matrixWorld);
  instance.batch.instanceMatrix.needsUpdate=true;
 }
 requestFrame();
}
function controlPosition(p,value){
 if(!p.steps)return (value-p.min)/(p.max-p.min);
 const closest=p.steps.reduce((a,b)=>Math.abs(b-value)<Math.abs(a-value)?b:a);
 return p.steps.indexOf(closest)/(p.steps.length-1);
}
function set(uid,pid,v){
 const u=UNITS.find(u=>u.id===uid),p=u?.params.find(p=>p.id===pid);
 if(!p||!Number.isFinite(+v))return;
 v=Math.max(p.min,Math.min(p.max,+v));
 if(p.type==='switch')v=v>.5?1:0;
 if(p.type==='selector'){
  const steps=p.steps||(pid==='ratio'?[4,8,12,20]:null);
  v=steps?steps.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a):Math.round(v);
 }
 engine.set(uid,pid,v);
 updateKnob(uid,p,v);
 if(uid==='interface'&&pid==='channel'){
  updateKnob(uid,u.params[0],engine.state.interface.preamp);
 }
 if(faceButtons.some(button=>button.u===u&&button.param===pid)){updateFaceButtons();requestFrame()}
 if(pid==='power')updateSwitches();
 if(uid==='interface'&&['listen','monitor','hp1','hp2'].includes(pid)&&monitorPanel.matches(':popover-open'))paintMonitorSettings();
 emit('param',{unit:uid,param:pid,value:v});
}
function updateSwitches(){
 for(const light of apolloLights)light.emissiveIntensity=engine.isPowered('interface')?.7:0;
 for(const u of UNITS){
  const p=u.params.find(p=>p.id==='power');
  if(p)updateKnob(u.id,p,engine.state[u.id].power);
 }
 for(const [id,b] of switches){
  const selected=b.module?engine.modulePower[id]:id==='mains'?engine.racksOn:typeof id==='number'?engine.speakers[id]:engine.power[id];
  const on=b.module?selected&&engine.isPowered(b.module.rack):id==='mains'||typeof id==='number'?selected:engine.isPowered(id);
  if(!b.light)continue;
  b.light.emissiveIntensity=on?.88:0;
  b.light.color.setHex(on?b.onColor:0x242327);
  b.rocker.rotation.x=selected?-.14:.14;
 }
 updateLeds();
 meterDraw();
 invalidateShadow();
}
function power(uid,on=!engine.power[uid]){
 engine.setPower(uid,on);
 updateSwitches();
 emit('power',{unit:uid,on:!!on});
}
function modulePower(id,on=!engine.modulePower[id]){
 if(!engine.setModulePower(id,on))return;
 updateSwitches();
 emit('modulepower',{id,on:!!on});
}
function toggleSwitch(id){
 const module=switches.get(id)?.module;
 if(module){
  modulePower(id);
  const on=engine.modulePower[id];
  const state=on?(engine.isPowered(module.rack)?'encendido':'ON · rack apagado'):'apagado · bypass';
  status(module.name+' · '+state);
  return;
 }
 if(id==='mains'){
  engine.setMainPower(!engine.racksOn);
  status(engine.racksOn?'Alimentación de racks conectada':'Racks sin alimentación · Focal independientes');
  emit('rackpower',{on:engine.racksOn});
 }else if(typeof id==='number'){
  engine.setSpeakerPower(id,!engine.speakers[id]);
  status('Focal '+(id?'derecho':'izquierdo')+(engine.speakers[id]?' · encendido':' · apagado'));
  emit('speakerpower',{channel:id,on:engine.speakers[id]});
 }else{
  if(!engine.racksOn){status('Restablecé la alimentación desde el interruptor del rack derecho');return}
  power(id);
  status(UNITS.find(u=>u.id===id).model+(engine.power[id]?' · encendido':' · apagado'));
 }
 updateSwitches();
}
function reset(){
 engine.reset();
 for(const u of UNITS)for(const p of u.params)updateKnob(u.id,p,engine.state[u.id][p.id]);
 updateFaceButtons();
 updateSwitches();
 status('Parámetros restablecidos');
 emit('reset',{});
}
const palette=[0x9e322c,0xc18a36,0x396c9a,0x365d46,0x635a84,0x313437,0xb5aca0,0x89653c];
const plugMat=new T.MeshStandardMaterial({color:0xadb3b9,metalness:.92,roughness:.23});
const collarMat=new T.MeshStandardMaterial({color:0x22252a,metalness:.5,roughness:.32});
const cableMats=palette.map(color=>new T.MeshPhysicalMaterial({color,roughness:.48,metalness:0,clearcoat:.12,clearcoatRoughness:.6}));
// Shared low-poly lathed plug pieces: nickel machined housing and molded strain relief.
function plugProfile(profile,segments=24){const pos=[],idx=[];for(const [r,y] of profile)for(let i=0;i<segments;i++){const a=2*Math.PI*i/segments;pos.push(Math.cos(a)*r,y,Math.sin(a)*r)}
 for(let j=0;j<profile.length-1;j++)for(let i=0;i<segments;i++){const a=j*segments+i,b=j*segments+(i+1)%segments,c=a+segments,d=b+segments;idx.push(a,c,b,b,c,d)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g}
const barrelGeo=plugProfile([[0,.001],[.00455,.001],[.00455,.005],[.0061,.0065],[.0061,.008],[.0057,.0086],[.0057,.0194],[.0052,.021],[0,.021]]);
const collarGeo=plugProfile([[.00575,.0102],[.00605,.0105],[.00605,.012],[.00575,.0123]]);
const bootGeo=plugProfile([[.0054,.0195],[.0054,.021],[.0045,.022],[.0048,.023],[.00425,.024],[.00455,.025],[.00395,.026],[.0042,.027],[.00355,.029],[.0038,.030],[.0031,.032],[.00275,.037]]);
const switchBody=new T.MeshStandardMaterial({color:0x121316,roughness:.45,metalness:.34});
const switchCap=new T.MeshStandardMaterial({color:0x292c30,roughness:.53});
const SWITCH_HIT=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false});
function powerTarget(id,width,height){
 const hit=new T.Mesh(new T.PlaneGeometry(width,height),SWITCH_HIT);
 hit.userData.powerSwitch=id;
 pickables.push(hit);
 return hit;
}
function mountSwitch(id,at,tilt,width,onColor,module=null,faceHeight=null){
 const base=new T.Group();
 base.position.copy(at);
 base.rotation.x=tilt;
 const height=faceHeight||module?.height||.013;
 const bezel=new T.Mesh(new T.BoxGeometry(width,height,.004),switchBody);
 const rocker=new T.Mesh(new T.BoxGeometry(width*.77,height*.69,.004),switchCap);
 rocker.position.z=.0028;
 const light=new T.MeshStandardMaterial({emissive:onColor,roughness:.33});
 const lens=new T.Mesh(new T.BoxGeometry(width*.22,.0015,.001),light);
 lens.position.set(0,height*.20,.0022);
 const rockerPhoto=faces[id]?.hardware?.powerFace;
 if(rockerPhoto){
  const im=new Image();
  im.onload=()=>{
   const {c,g,tex}=textureCanvas(im.width,im.height);
   g.drawImage(im,0,0,c.width,c.height);tex.needsUpdate=true;
   const face=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map:tex,roughness:.58}));
   face.position.z=.0023;
   rocker.add(face);requestFrame();
  };
  im.src=asset('assets/meters/'+rockerPhoto+'.webp');
 }else rocker.add(lens);
 const hit=powerTarget(id,module?.hitWidth||Math.max(.018,width+.006),module?.hitHeight||Math.max(.017,height+.004));
 hit.position.z=.006;
 base.add(bezel,rocker,hit);
 S.add(base);
 switches.set(id,{rocker,light,onColor,module});
}
function mountSwitches(){
 for(const [id,face] of Object.entries(faces)){
  if(!face.hardware?.power||id==='pultec')continue;
  const [x,y,width]=face.hardware.power;
  mountSwitch(id,facePoint(face,x,y,.002),-.78,width*(face.box.max.x-face.box.min.x),
   0xbc8b44,null,id==='opto'?.043:null);
 }
 const dial=knobs.get('pultec:power');
 if(dial){
  const hit=powerTarget('pultec',.017,.019);
  dial.getWorldPosition(hit.position).addScaledVector(PANEL,.014);
  hit.rotation.x=-.78;
  S.add(hit);
 }
 for(const rack of BANKS){
  const face=faces[rack.id];
  if(!face)continue;
  for(const module of rack.modules){
   const slot=Number(module.id.split(':')[1]);
   const indicator=face.hardware?.lamps?.find(lamp=>lamp[4]===slot);
   if(!indicator)continue;
   const [x,y]=indicator;
   const hit=powerTarget(module.id,.018,.012);
   hit.position.copy(facePoint(face,x,y,.004));
   hit.rotation.x=-.78;
   S.add(hit);
   switches.set(module.id,{module:{...module,rack:rack.id}});

  }
 }
 mountSwitch('mains',new T.Vector3(1.546,1.332,-.091),-.78,.017,0xaf5234);
 for(const ch of [0,1]){
  const x=ch?1.49:-1.49;
  mountSwitch(ch,new T.Vector3(x,1.482,-.278),0,.017,0x61a67b);
 }
}
function mountRearWiring(){
 const jacket=new T.MeshStandardMaterial({color:0x222427,roughness:.38,metalness:0});
 const connector=new T.BoxGeometry(.029,.016,.025);
 const vec=values=>new T.Vector3(...values);
 const cable=(points,segments,radius)=>{
  const curve=new T.CatmullRomCurve3(points.map(vec),false,'centripetal');
  S.add(new T.Mesh(new T.TubeGeometry(curve,segments,radius,8,false),jacket));
 };
 const ends=[[-1.16,.765,-.34],[1.16,.765,-.34]];
 for(let i=0;i<3;i++){
  const z=i*.015,y=i*.007;
  cable([ends[0],[-.89,.747+y,-.38-z],[-.46,.731+y,-.404-z],[0,.714+y,-.407-z],[.46,.731+y,-.405-z],[.89,.747+y,-.38-z],ends[1]],44,.0058);
 }
 let i=0;
 for(const hardware of chassis.values()){
  const anchor=hardware.getWorldPosition(new T.Vector3());
  const sign=Math.sign(anchor.x), offset=i++*.012;
  const rear=hardware.userData.rearDepth;
  const plug=rear?hardware.localToWorld(new T.Vector3(-sign*(.21-offset),0,-rear-.008)).toArray():
    [anchor.x-sign*(.21-offset),anchor.y-.023,anchor.z-.041];
  const socket=new T.Mesh(connector,collarMat);
  socket.position.copy(vec(plug));
  if(rear)socket.quaternion.copy(hardware.getWorldQuaternion(new T.Quaternion()));
  S.add(socket);
  const end=ends[sign>0?1:0];
  cable([plug,[plug[0],plug[1]-.028,plug[2]-.045],
   [plug[0]+sign*.042,Math.max(.777,plug[1]-.22),-.27-offset],
   [end[0]-.025+offset,end[1],end[2]-.024],end],26,.0058);
 }
}
function drawCables(){
 for(const mesh of patchBatches){S.remove(mesh);mesh.geometry.dispose()}
 patchBatches=[];
 for(const c of cables.splice(0)){S.remove(c.mesh,...c.plugs);c.mesh.geometry.dispose()}if(!jacks.A[0]||!jacks.B[0])return;let i=0;
 for(const [out,inn] of engine.cables){const a=jacks.A[out-1],b=jacks.B[inn-1];if(!a||!b)continue;const mat=cableMats[Math.floor(i/2)%palette.length],p=a.clone().addScaledVector(PANEL,.0365),q=b.clone().addScaledVector(PANEL,.0365);
  const sag=.035+.012*Math.min(4,Math.abs(out-inn)/4),depth=.012+(i%4)*.007,pa=p.clone().addScaledVector(PANEL,.018),pb=q.clone().addScaledVector(PANEL,.018);
  const ma=pa.clone().lerp(pb,.26).addScaledVector(PANEL,depth);ma.y-=sag;
  const mb=pa.clone().lerp(pb,.74).addScaledVector(PANEL,depth);mb.y-=sag;
  const curve=new T.CatmullRomCurve3([p,pa,ma,mb,pb,q],false,'centripetal');const mesh=new T.Mesh(new T.TubeGeometry(curve,40,.00265,10,false),mat);mesh.userData.cable=out;mesh.castShadow=mesh.receiveShadow=true;S.add(mesh);
  const plugs=[];for(const v of [a,b])for(const [geo,material] of [[barrelGeo,plugMat],[collarGeo,collarMat],[bootGeo,mat]]){const m=new T.Mesh(geo,material);m.position.copy(v);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),PANEL);m.userData.cable=out;m.castShadow=m.receiveShadow=true;S.add(m);plugs.push(m)}
  cables.push({mesh,plugs});i++
 }patchBatches=batchStaticHardware(cables.flatMap(c=>[c.mesh,...c.plugs]));
 invalidateShadow();
}
function patchUpdate(){engine.patch();drawCables();renderPatch();parallelStatus();const r=engine.route();status(r.ok?'Ruteo estéreo OK · '+r.path.join(' → '):r.reason);emit('patch',r)}
function patchPort(out,input){engine.connect(out,input);patchUpdate()}
function connect(a,b){engine.connectPair(a,b);patchUpdate()}
function disconnect(a){engine.cables.delete(pair(a,0));engine.cables.delete(pair(a,1));patchUpdate()}
function selectJack(row,p){if(!pending||pending.row===row){pending={row,p};status(portLabel(p)+' · '+(row==='A'?'salida':'entrada')+' seleccionada');renderPatch();return}const out=row==='A'?p:pending.p,inn=row==='B'?p:pending.p;pending=null;patchPort(out,inn)}
function createPatchLabels(){if(!jacks.A[0]||!jacks.B[0])return;
 for(const row of ['A','B']){const {c,g,tex}=textureCanvas(3072,84);
  // Screen-printed ink directly over the brushed panel, not a floating black label.
  g.clearRect(0,0,c.width,c.height);g.textAlign='center';g.fillStyle='#14171a';g.font='700 37px system-ui';
  for(let i=0;i<12;i++)g.fillText(SHORT[i],(i+.5)*c.width/12,35);
  g.font='600 29px system-ui';for(let i=0;i<24;i++)g.fillText((i+1)+(i%2?' R':' L'),(i+.5)*c.width/24,72);tex.needsUpdate=true;tuneTexture(tex);
  const a=jacks[row][0],b=jacks[row][23],p=a.clone().lerp(b,.5);p.addScaledVector(new T.Vector3(0,Math.cos(.78),-Math.sin(.78)),row==='A'?.0145:-.0145);if(patchMesh)p.addScaledVector(PANEL,center(patchMesh).sub(p).dot(PANEL)+.0036);else p.addScaledVector(PANEL,.002);
  const mesh=new T.Mesh(new T.PlaneGeometry(b.x-a.x+.021,.0115),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));mesh.position.copy(p);mesh.rotation.x=-.78;S.add(mesh);
  const label=textureCanvas(384,100);
  label.g.font='700 69px system-ui';label.g.fillStyle='#14171a';
  label.g.textAlign='center';label.g.textBaseline='middle';
  label.g.fillText(row==='A'?'Output':'Input',192,50);label.tex.needsUpdate=true;
  const tag=new T.Mesh(new T.PlaneGeometry(.036,.0094),new T.MeshBasicMaterial({map:label.tex,transparent:true,depthWrite:false}));
  tag.position.copy(b).add(new T.Vector3(.027,0,0)).addScaledVector(PANEL,.005);
  tag.rotation.x=-.78;S.add(tag);
 }
}
function renderPatch(){const root=$('patchgrid');if(!$('patchdialog').open)return;root.replaceChildren();syncPatchMode();for(const row of ['A','B']){const header=document.createElement('h3');header.textContent=row==='A'?'A · Salidas':'B · Entradas';root.append(header);const rowEl=document.createElement('div');rowEl.className='ports';for(let i=1;i<=24;i++){const b=document.createElement('button');b.innerHTML='<span>'+portLabel(i)+'</span><i></i><small>'+i+'</small>';b.classList.toggle('linked',row==='A'?engine.cables.has(i):[...engine.cables.values()].includes(i));b.classList.toggle('selected',pending?.row===row&&pending.p===i);b.title=portLabel(i)+' · '+modeNames[engine.modes[Math.floor((i-1)/2)]];b.onclick=()=>selectJack(row,i);rowEl.append(b)}root.append(rowEl)}const r=engine.route();$('routeinfo').textContent=r.ok?'Ruta: Apollo → '+[...r.path,'Apollo'].join(' → '):r.reason;const sends=r.units.filter(unit=>!r.path.includes(unit)).map(unit=>UNITS.find(item=>item.id===unit)?.model||unit);
 if(r.ok&&sends.length)$('routeinfo').textContent+=' · Envío paralelo: '+sends.join(', ');
 const list=$('wirelist');list.replaceChildren();for(const [a,b] of engine.cables){const btn=document.createElement('button');btn.textContent=portLabel(a)+' → '+portLabel(b)+' ×';btn.onclick=()=>{engine.cables.delete(a);patchUpdate()};list.append(btn)}}
function openPatch(){view('P');$('patchdialog').showModal();renderPatch();parallelStatus()}
function parallelStatus(){
 $('parallelvalue').textContent=Math.round(engine.parallel*100)+'%';
 $('parallelstatus').textContent=engine.parallelUnavailable?'Esta ruta tiene un módulo con latencia pendiente de medir. Se escucha la cadena procesada.':
  engine.parallel&&engine.returnError?engine.returnError:
  engine.parallel&&engine.returnProcessor?'Mezcla L/R alineada por muestras en el retorno.':'';
}
$('patchparallel').oninput=async event=>{
 engine.setParallel(Number(event.target.value)/100);
 parallelStatus();
 if(engine.parallel){engine.init();await engine.enableReturnProcessor();parallelStatus();}
};
$('patchnormal').onclick=()=>{engine.cables.clear();engine.modes.fill('thru');engine.modes[0]='normal';pending=null;patchUpdate()};
$('patchchain').onclick=()=>{engine.cables.clear();engine.modes.fill('thru');for(let i=1;i<=DEFAULT_PAIRS;i++)engine.connectPair(i,i===DEFAULT_PAIRS?1:i+1);pending=null;patchUpdate()};
const modeNames={normal:'Normal',half:'Half-Normal',thru:'Thru'};
const modeHelp={
 normal:'El enlace A → B de la columna se corta al conectar un cable en cualquiera de sus dos jacks frontales.',
 half:'La salida A permite un envío paralelo. Conectar un cable a la entrada B reemplaza el enlace interno.',
 thru:'Cada jack espera su conexión frontal. No hay puente automático entre A y B.',
 mixed:'Hay distintos modos activos. Seleccioná un par para ver o cambiar su modo.'
};
for(const [i,name] of SHORT.entries())$('patchpair').add(new Option(name,String(i)));
function syncPatchMode(){
 const pair=$('patchpair').value;
 const mode=pair==='all'?(engine.modes.every(m=>m===engine.modes[0])?engine.modes[0]:'mixed'):engine.modes[Number(pair)];
 $('patchmode').value=mode;
 $('patchmode-info').textContent=modeHelp[mode];
}
$('patchpair').onchange=syncPatchMode;
$('patchmode').onchange=e=>{
 const pair=$('patchpair').value;
 if(!Object.hasOwn(modeNames,e.target.value))return;
 if(pair==='all')engine.modes.fill(e.target.value);
 else engine.modes[Number(pair)]=e.target.value;
 patchUpdate();
};$('patchclose').onclick=()=>$('patchdialog').close();
const ray=new T.Raycaster(),mouse=new T.Vector2(),lookVector=new T.Vector3(),angles=new T.Spherical();
ray.layers.enable(1);
let down=null,drag=null,look=null,queued=null;
function pick(e){
 const bounds=R.domElement.getBoundingClientRect();
 mouse.set((e.clientX-bounds.left)/bounds.width*2-1,1-(e.clientY-bounds.top)/bounds.height*2);
 ray.setFromCamera(mouse,C);
 return ray.intersectObjects(pickables,false).find(hit=>hit.object.visible)?.object;
}
function pickCable(){
 return ray.intersectObjects(cables.flatMap(c=>[c.mesh,...c.plugs]),false)[0]?.object;
}
function clearPointer(){
 if(drag&&down&&R.domElement.hasPointerCapture(down.id))R.domElement.releasePointerCapture(down.id);
 drag=look=down=queued=null;
 R.domElement.style.cursor='';
}
function activateControl(u,p,value){
 if(p.id==='power'){toggleSwitch(u.id);return}
 if(u.id==='fusion'&&p.id==='bypass'&&!engine.power.fusion){
  power('fusion',true);set('fusion','bypass',0);status('SSL Fusion · activo');return;
 }
 set(u.id,p.id,value);
 const display=engine.state[u.id][p.id];
 status(p.label+' · '+(p.type==='switch'?(display?'activado':'desactivado'):Number(display.toFixed(2))));
}
R.domElement.addEventListener('pointerdown',e=>{
 if(!ready||tween||down||e.button!==0)return;
 down={id:e.pointerId,x:e.clientX,y:e.clientY};
 const u=pick(e)?.userData;
 if(u?.powerSwitch===undefined&&u?.knob&&isRack()){
  const {u:unit,p}=u.knob;
  drag={u:unit,p,x:e.clientX,y:e.clientY,v:engine.state[unit.id][p.id]};
  R.domElement.style.cursor='ns-resize';
 }else look=down;
 R.domElement.setPointerCapture(e.pointerId);
});
R.domElement.addEventListener('pointermove',e=>{
 if(!down||e.pointerId!==down.id)return;
 if(drag){
  if(drag.p.type==='switch')return;
  const {p}=drag;
  const delta=(drag.y-e.clientY+e.clientX-drag.x)*(p.reverse?-1:1)/(e.shiftKey?720:180);
  const v=p.steps
   ?p.steps[T.MathUtils.clamp(Math.round((controlPosition(p,drag.v)+delta)*(p.steps.length-1)),0,p.steps.length-1)]
   :drag.v+delta*(p.max-p.min);
  queued={...drag,v};
  return;
 }
 if(!look||Math.hypot(e.clientX-down.x,e.clientY-down.y)<5&&look===down)return;
 lookVector.copy(target).sub(C.position);
 angles.setFromVector3(lookVector);
 angles.theta+=(e.clientX-look.x)*.003;
 angles.phi=T.MathUtils.clamp(angles.phi-(e.clientY-look.y)*.003,.23,2.82);
 target.copy(C.position).add(lookVector.setFromSpherical(angles));
 look={x:e.clientX,y:e.clientY};
});
R.domElement.addEventListener('pointerup',e=>{
 if(!down||e.pointerId!==down.id)return;
 const click=Math.hypot(e.clientX-down.x,e.clientY-down.y)<6;
 const gesture=drag,last=queued;
 clearPointer();
 if(gesture){
  if(last)activateControl(last.u,last.p,last.v);
  else if(click&&gesture.u.id==='interface'&&gesture.p.id==='monitor')activateControl(gesture.u,gesture.u.params.find(p=>p.id==='mute'),engine.state.interface.mute?0:1);
  else if(click&&gesture.p.type==='switch')activateControl(gesture.u,gesture.p,gesture.v?0:1);
  else if(click&&(mode!=='unit'||inspectedUnit!==gesture.u.id))inspectUnit(gesture.u.id);
  return;
 }
 if(!click||tween)return;
 const hit=pick(e)?.userData;
 if(hit?.powerSwitch!==undefined){toggleSwitch(hit.powerSwitch);return}
 if(mode==='P'){
  const cable=pickCable()?.userData.cable;
  if(cable!==undefined&&!hit?.jack){engine.cables.delete(cable);patchUpdate();return}
 }
 if(!hit)return;
 if(hit.sofa){sitSofa();return}
 if(hit.light){
  $('roomlight').value=$('roomlight').value>0?0:100;
  setRoom(+$('roomlight').value/100);return;
 }
 if(hit.door){$('rooms').showModal();emit('roomselect',{from:'studio01'});return}
 if(hit.screen){enterGame();return}
 if(hit.jack){if(mode!=='P')view('P');selectJack(...hit.jack);return}
 if(hit.button&&isRack()){
  const {u,p,value}=hit.button;
  activateControl(u,p,p.id==='listen'&&engine.state[u.id].listen===value?0:value??(engine.state[u.id][p.id]?0:1));
  return;
 }
 if(hit.unit){inspectUnit(hit.unit);return}
 if(patchMesh&&hit===patchMesh.userData)view('P');
});
R.domElement.addEventListener('pointercancel',clearPointer);
R.domElement.addEventListener('wheel',e=>{
 if(tween||drag)return;
 C.fov=Math.max(25,Math.min(115,C.fov+e.deltaY*.025));
 C.updateProjectionMatrix();requestFrame();
},{passive:true});
async function enterGame(){if(!ready)return;mode='game';$('back').hidden=false;screenMode='play';screenDirty=true;const d=Math.max(.68,2.2/C.aspect)/Math.tan(50*Math.PI/360)*1.04;const ok=await fly(new T.Vector3(0,1.945,-.895+d),wall.position.clone(),50,750);if(ok===false)return;$('game').classList.add('on');emit('gamestart',{root:$('game-root')})}
async function exitGame(){$('game').classList.remove('on');screenMode='off';screenDirty=true;await home();emit('gameexit',{})}
async function exportOpen(){if(!ready)return;screenMode='export';screenDirty=true;mode='export';$('back').hidden=false;const d=Math.max(.68,2.2/C.aspect)/Math.tan(50*Math.PI/360)*1.04;const ok=await fly(new T.Vector3(0,1.945,-.895+d),wall.position.clone(),50,700);if(ok)$('exportdialog').showModal()}
$('exportclose').onclick=()=>{$('exportdialog').close();screenMode='off';screenDirty=true;home()};$('renderwav').onclick=async()=>{if(exportBusy)return;exportBusy=true;screenDirty=true;$('renderwav').disabled=true;$('exportstatus').textContent='Procesando pista…';try{const blob=await engine.exportWav({bits:+$('bits').value,sampleRate:+$('sr').value});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(engine.trackName||'orbita').replace(/\.[^.]+$/,'')+'-master.wav';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);$('exportstatus').textContent='WAV exportado'}catch(e){$('exportstatus').textContent=e.message}finally{exportBusy=false;screenDirty=true;$('renderwav').disabled=false}};
const listeners={};function emit(n,d){for(const f of listeners[n]||[])f(d)}
window.orbita={setLaptop,setRGB,sitSofa,sofaView,units:UNITS,engine,set,power,modulePower,connect,disconnect,patchPort,reset,enterGame,exitGame,exportWav:o=>engine.exportWav(o),on:(n,f)=>(listeners[n]||=[]).push(f),getState:()=>({params:structuredClone(engine.state),power:Object.fromEntries(UNITS.map(u=>[u.id,engine.isPowered(u.id)])),racksOn:engine.racksOn,modules:{...engine.modulePower},speakers:[...engine.speakers],cables:[...engine.cables],route:engine.route(),playing:!!engine.node,laptopVisible,rgbAnimated,view:mode}),setScreen:f=>{customScreen=f;screenMode='game';screenDirty=true},check:targets=>{const r=targets.map(t=>({...t,ok:engine.isPowered(t.unit)&&Math.abs(engine.state[t.unit][t.param]-t.value)<=t.tolerance}));return{results:r,score:Math.round(100*r.filter(x=>x.ok).length/Math.max(1,r.length)),signal:engine.route().ok}}};
$('menu').onclick=()=>{const b=document.querySelector('.bar');b.hidden=!b.hidden;if(b.hidden){closeDock();if(monitorPanel.matches(':popover-open'))monitorPanel.hidePopover();}$('menu').setAttribute('aria-expanded',String(!b.hidden))};$('laptop').onclick=()=>setLaptop(!laptopVisible);$('rgb').onclick=()=>setRGB(!rgbAnimated);$('sofa').onclick=sitSofa;$('sofaview').onclick=sofaView;$('play').onclick=()=>{$('play').textContent=engine.toggle()?'⏸ Pausar':'▶ Reproducción';requestFrame()};$('file').onchange=async e=>{if(!e.target.files[0])return;status('Decodificando pista…');try{const b=await engine.load(e.target.files[0]);$('play').textContent='▶ Reproducción';status(e.target.files[0].name+' · '+Math.round(b.duration)+' s · '+b.sampleRate+' Hz')}catch(e){status('No se pudo cargar: '+e.message)}};$('patch').onclick=openPatch;
$('home').onclick=home;
$('back').onclick=leaveCloseup;
$('rack-left').onclick=()=>{if(ready){activeRack='L';view('L');status('Rack izquierdo · interruptores en los frontales')}};
$('rack-right').onclick=()=>{if(ready){activeRack='R';view('R');status('Rack derecho · corte general en la esquina superior derecha')}};
$('wiring').onclick=showWiring;
$('start').onclick=enterGame;
$('exit').onclick=exitGame;
$('reset').onclick=reset;
$('quality').onchange=e=>{
 qualityMode=e.target.value;
 resolutionScale=1;busyFrames=0;
 setRenderResolution();
};$('roomlight').oninput=e=>setRoom(+e.target.value/100);$('export').onclick=exportOpen;$('roomclose').onclick=()=>$('rooms').close();$('doorview').onclick=async()=>{if(!ready)return;mode='door';$('back').hidden=false;const ok=await fly(new T.Vector3(1.05,1.45,1.75),new T.Vector3(2.88,1.22,1.75),52,750);if(ok!==false){$('rooms').showModal();emit('roomselect',{from:'studio01'})}};$('exportdialog').addEventListener('cancel',()=>{screenMode='off';screenDirty=true;home()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open], #dspdialog:popover-open, .dock-menu[open]')){if($('game').classList.contains('on'))exitGame();else leaveCloseup()}});
let meterTime=0,audioTime=0,lastRender=-Infinity,lastMotion=-Infinity;const dir=new T.Vector3(),earUp=new T.Vector3(),headHome=new T.Vector3(0,-.20,-1.95).normalize();
function updateListening(){
 C.getWorldDirection(dir);
 earUp.set(0,1,0).applyQuaternion(C.quaternion);
 const angle=Math.acos(T.MathUtils.clamp(dir.dot(headHome),-1,1));
 const turning=T.MathUtils.smoothstep(angle,.03,.60);
 const displaced=T.MathUtils.smoothstep(C.position.distanceTo(HOME),.04,.90);
 engine.listen(C.position,dir,earUp,1-(1-turning)*(1-displaced));
}
const monitorPanel=$('dspdialog');
let headphoneMode=engine.monitoring==='focus'?'focus':'room',headphoneOutput=1;
const dockMenus=[...document.querySelectorAll('.dock-menu')];
function closeDock(except){
 for(const item of dockMenus)if(item!==except)item.open=false;
}
for(const item of dockMenus){
 item.addEventListener('toggle',()=>{
  if(item.open){
   closeDock(item);
   if(monitorPanel.matches(':popover-open'))monitorPanel.hidePopover();
  }
 });
 item.addEventListener('click',event=>{
  if(event.target.closest('#rack-left,#rack-right,#patch,#home,#wiring,#doorview,#sofaview,#sofa,#reset,#start,.file')){
   // Let the native file input open before closing its popover.
   setTimeout(()=>item.open=false,0);
  }
 });
}
document.addEventListener('pointerdown',event=>{
 if(!event.target.closest('.dock-menu'))closeDock();
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&dockMenus.some(item=>item.open)){
  closeDock();
  event.stopImmediatePropagation();
 }
});
function setText(id,value){
 const node=$(id);
 if(node.textContent!==value)node.textContent=value;
}
function monitorVolumeParam(){
 if(engine.monitoring==='physical')return 'monitor';
 const port=engine.state.interface.listen;
 return port===2?'hp2':port===1?'hp1':'monitor';
}
function paintMonitorSettings(){
 const physical=engine.monitoring==='physical';
 $('monitor-speakers').setAttribute('aria-pressed',String(physical));
 $('monitor-headphones').setAttribute('aria-pressed',String(!physical));
 $('monitor-headphone-options').hidden=physical;
 $('dsp-profile').value=engine.profile;
 $('dsp-reference').value=engine.referenceDb;
 $('dsp-monitor').value=headphoneMode;
 const amp=engine.state.interface[monitorVolumeParam()];
 const db=amp?20*Math.log10(amp):-Infinity;
 $('monitor-volume').value=Math.max(-60,db);
 setText('monitor-volume-value',Number.isFinite(db)?db.toFixed(1)+' dB':'−∞ dB');
}
function paintAudioStatus(){
 const active=!!engine.returnProcessor;
 setText('audio-rate',engine.ctx?(engine.ctx.sampleRate/1000).toLocaleString('es')+' kHz':'— kHz');
 setText('audio-live',active?(engine.profile==='eco'?'DSP ECO':'DSP LIVE'):'DSP en espera');
 $('dsp-light').classList.toggle('active',active);
 setText('audio-ref','−'+Math.abs(engine.referenceDb)+' dBFS REF');
}
function paintMonitorMeters(){
 for(let ch=0;ch<2;ch++){
  const peak=engine.node?engine.peak(engine.listenMeter?.[ch]):0;
  const db=dbfs(peak);
  const bar=$('monitor-bar-'+ch);
  const level=Math.max(0,Math.min(1,(db+60)/60)).toFixed(3);
  if(bar.style.getPropertyValue('--level')!==level)bar.style.setProperty('--level',level);
  setText('monitor-db-'+ch,peak>1e-6?db.toFixed(1)+' dBFS':'−∞ dBFS');
 }
}
monitorPanel.addEventListener('beforetoggle',event=>{
 if(event.newState==='open'){
  closeDock();
  paintMonitorSettings();
  paintMonitorMeters();
 }
});
function syncMonitorMode(mode){
 engine.setMonitoring(mode);
 updateListening();
 paintMonitorSettings();
 requestFrame();
}
$('dsp-close').onclick=()=>monitorPanel.hidePopover();
monitorPanel.addEventListener('toggle',()=>{
 const open=monitorPanel.matches(':popover-open');
 for(const id of ['monitor-toggle','audio-settings'])$(id).setAttribute('aria-expanded',String(open));
});
$('monitor-speakers').onclick=()=>{
 const port=engine.state.interface.listen;
 if(port)headphoneOutput=port;
 set('interface','listen',0);
 syncMonitorMode('physical');
};
$('monitor-headphones').onclick=()=>{
 set('interface','listen',engine.state.interface.listen||headphoneOutput);
 syncMonitorMode(headphoneMode);
};
$('monitor-volume').oninput=event=>{
 const value=Number(event.target.value);
 set('interface',monitorVolumeParam(),value<=-60?0:10**(value/20));
 paintMonitorSettings();
};
$('dsp-profile').onchange=event=>{
 engine.setProfile(event.target.value);
 setRenderResolution();
 if(engine.profile!=='eco')invalidateShadow();
 paintAudioStatus();
};
$('dsp-monitor').onchange=event=>{
 headphoneMode=event.target.value;
 syncMonitorMode(headphoneMode);
};
$('dsp-reference').onchange=event=>{
 engine.setReference(Number(event.target.value));
 paintAudioStatus();
 requestFrame();
};
let uiAudioTime=0;
let lastTick=0,refresh=1000/60,audioProbe=0,audioActivityUntil=0;
R.setAnimationLoop(t=>{
 const tick=t-lastTick;
 lastTick=t;
 if(tick>=6&&tick<refresh)refresh=tick;
 if(!ready||contextLost||document.hidden||$('game').classList.contains('on'))return;
 if(t-uiAudioTime>85){
  uiAudioTime=t;
  paintAudioStatus();
  if(monitorPanel.matches(':popover-open'))paintMonitorMeters();
 }
 if(engine.node&&t-audioProbe>65){
  audioProbe=t;
  if(engine.peak(engine.an?.[0])>1e-6||engine.peak(engine.an?.[1])>1e-6)audioActivityUntil=t+550;
 }
 const showAudio=!!engine.node&&t<audioActivityUntil;
 const hasGesture=!!(tween||drag||look&&look!==down);
 const eco=engine.profile==='eco';
 const frameInterval=hasGesture?0:engine.node?(eco?55:30):33;
 if(t-lastRender<frameInterval)return;
 const moving=hasGesture;
 const recover=!moving&&resolutionScale<1&&qualityMode==='auto'&&t-lastMotion>750;
 if(!recover&&!moving&&!frameDirty&&!shadowDirty&&!screenDirty&&!showAudio&&!(rgbAnimated&&!eco&&t-rgbTime>=50)&&!clip.some(c=>c.last===2)&&!cones.some(c=>c.motion))return;
 if(qualityMode==='auto'&&moving&&lastRender>0&&t-lastRender<350){
  const dt=t-lastRender;
  busyFrames=dt>Math.max(12,refresh*1.55)?busyFrames+1:Math.max(0,busyFrames-1);
  if(busyFrames>=4&&resolutionScale>.63){
   resolutionScale=Math.max(.63,resolutionScale-.14);
   busyFrames=0;setRenderResolution();
  }
 }
 if(recover){
  resolutionScale=1;busyFrames=0;setRenderResolution();
 }
 if(moving)lastMotion=t;
 const frameMs=Math.max(0,Math.min(50,t-lastRender));
 lastRender=t;
 frameDirty=false;
 if(tween){let k=Math.min(1,(performance.now()-tween.t)/tween.ms),s=k*k*(3-2*k);C.position.lerpVectors(tween.a,tween.pos,s);target.lerpVectors(tween.b,tween.look,s);C.fov=T.MathUtils.lerp(tween.f,tween.fov,s);C.updateProjectionMatrix();if(k===1){const done=tween.done;tween=null;done(true)}}if(C.position.distanceToSquared(target)>1e-7)C.lookAt(target);if(!eco)animateRGB(t);if(queued){const d=queued;queued=null;activateControl(d.u,d.p,d.v)}
 if(t-meterTime>(moving?85:55)){meterTime=t;meterDraw();updateLeds();clip.forEach((c,ch)=>{if(engine.node&&engine.isPowered('interface')&&engine.speakers[ch]&&engine.peak(engine.an?.[ch])>=1)c.until=t+450;c.paint(!engine.speakers[ch]?0:t<c.until&&engine.isPowered('interface')?2:1)});}
 for(const c of cones){
  const value=engine.coneDrive(c.ch,c.woofer?0:1);
  const attack=value>(c.motion||0);
  const response=1-Math.exp(-frameMs/(attack?8:c.woofer?47:30));
  c.motion=T.MathUtils.lerp(c.motion||0,value,response);
  if(Math.abs(c.motion)<.0005)c.motion=0;
  c.o.position.copy(c.base).addScaledVector(c.dir,c.motion*(c.woofer?.0045:.0014));
 }
 if(t-audioTime>33){audioTime=t;updateListening()}
 if(screenDirty||screenMode==='game'&&t-meterTime<2)screenPaint();if(shadowDirty&&t-lastShadow>70){if(!eco||lastShadow<0)R.shadowMap.needsUpdate=true;shadowDirty=false;lastShadow=t}R.render(S,C)});

