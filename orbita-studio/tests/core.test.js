import test from 'node:test';
import assert from 'node:assert/strict';
import {Engine} from '../src/audio.js';
import {encodeWav} from '../src/wav.js';
import {routePorts,validPort} from '../src/routing.js';
import {readFileSync} from 'node:fs';
test('default route includes only the eight in-desk stereo positions',()=>{const e=new Engine();assert.equal(e.route().ok,true);assert.equal(e.route().path.length,7);assert.equal(e.cables.size,16)});
test('all ports usable; reject cross channels, cycles and gaps',()=>{const e=new Engine();e.cables.clear();e.modes.fill('thru');e.connectPair(1,12);e.connectPair(12,1);assert.deepEqual(e.route().path,['reference']);assert.equal(e.route().ok,true);e.connect(1,24);assert.equal(e.route().ok,false);assert.throws(()=>e.connect(25,1));assert.equal(validPort(24),true);e.cables.clear();e.connectPair(1,2);e.connectPair(2,3);e.connectPair(3,2);assert.equal(e.route().ok,false)});
test('normal route and reset',()=>{const e=new Engine();e.cables.clear();e.modes[0]='normal';assert.equal(e.route().ok,true);e.set('fusion','input',9);e.reset();assert.equal(e.state.fusion.input,0)});
for(const bits of [16,24,32,64])test('WAV '+bits+' bit',async()=>{const b=encodeWav({numberOfChannels:2,length:4,sampleRate:48000,getChannelData:()=>Float32Array.from([-.5,0,.5,1])},bits);const a=new DataView(await b.arrayBuffer());assert.equal(a.getUint16(34,true),bits);assert.equal(a.getUint16(20,true),bits>=32?3:1);assert.equal(a.getUint32(24,true),48000);assert.equal(a.getUint32(4,true),a.byteLength-8);assert.equal(a.byteLength,(bits>=32?56:44)+bits)});
test('GLB 24 inputs and 24 outputs, independent controls, no external rack',()=>{const b=readFileSync(new URL('../assets/studio.glb',import.meta.url)),j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));for(const row of ['A','B'])assert.equal(j.nodes.filter(n=>new RegExp('^PX3000 '+row+' [0-9]{2}$').test(n.name)).length,24);assert.ok(j.nodes.filter(n=>n.name.includes('single relief')).length>=140);assert.ok(!j.nodes.some(n=>/^(API Middle 500|500 sidecar support)/.test(n.name)));});

import {UNITS} from '../src/units.js';
import {LED_SPECS,ledCount} from '../src/meters.js';
test('all physical knob IDs map to declared controls',()=>{const b=readFileSync(new URL('../assets/studio.glb',import.meta.url)),j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));for(const node of j.nodes){const m=node.name.match(/control (\d+) single relief/);if(!m)continue;const u=UNITS.find(u=>node.name.startsWith(u.model));assert.ok(u?.params[+m[1]],node.name)}assert.equal(UNITS.some(u=>u.id==='api2'),false)});
test('signal LED silence, dB threshold and banks aligned to the new fronts',()=>{for(const n of [5,10,15,16]){assert.equal(ledCount(0,n),0);assert.equal(ledCount(1,n),n);assert.ok(ledCount(.2,n)<ledCount(.7,n))}assert.equal(LED_SPECS.interface.banks.length,10);assert.equal(LED_SPECS.fusion.banks.length,2)});
test('DSP graph applies gains, channel modes and side filters, reconnects meter taps',()=>{class Param{constructor(){this.value=0}setTargetAtTime(v){this.value=v}setValueAtTime(v){this.value=v}cancelScheduledValues(){}}class Node{constructor(){this.connections=[];for(const k of ['gain','frequency','Q','threshold','ratio','attack','release','knee','pan'])this[k]=new Param();this.reduction=0}connect(n){this.connections.push(n);return n}disconnect(){this.connections=[]}}const context={currentTime:0,destination:new Node(),createGain:()=>new Node(),createBiquadFilter:()=>new Node(),createDynamicsCompressor:()=>new Node(),createWaveShaper:()=>new Node(),createStereoPanner:()=>new Node(),createChannelSplitter:()=>new Node(),createChannelMerger:()=>new Node()};const e=new Engine();e.init(context,true);e.setRackPower(true);e.set('zener','link',0);e.set('zener','inL',6);e.set('zener','inR',-6);assert.ok(e.fx.zener.n.dual[0].g.gain.value>1);assert.ok(e.fx.zener.n.dual[1].g.gain.value<1);assert.equal(e.fx.zener.n.unlinked.gain.value,1);e.set('opto','sidechain',130);assert.equal(e.fx.opto.n.hp.frequency.value,130);e.set('fet','ratio',12);assert.equal(e.fx.fet.n.comp.ratio.value,12);e.set('opto','power',0);assert.ok(!e.fx.fet.o.connections.includes(e.fx.opto.i));e.set('api','c11',.8);assert.ok(e.fx.api.n.c11.curve);e.set('ssl500','c44',6);assert.ok(e.fx.ssl500.n.c44.gain.value>1)});

test('physical finishes: API separated photographic pivots, 48 multi-material sockets and PBR desk',()=>{const b=readFileSync(new URL('../assets/studio.glb',import.meta.url)),j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));const caps=j.nodes.filter(n=>/^(API Lunchbox 500 Series|SSL 500 Series) control \d+ single relief$/.test(n.name));assert.equal(caps.length,90);assert.ok(caps.every(n=>j.meshes[n.mesh].primitives.length>=1&&n.extras?.suppliedKnob));const sockets=j.nodes.filter(n=>/^PX3000 [AB] \d{2}$/.test(n.name));assert.equal(sockets.length,48);assert.ok(sockets.every(n=>j.meshes[n.mesh].primitives.length===3));for(const name of ['PX3000 satin brushed aluminum','Desk graphite fine powder coat','Desk pearl satin enamel'])assert.ok(j.materials.find(m=>m.name===name)?.normalTexture);assert.ok(j.nodes.some(n=>n.name==='A row')&&j.nodes.some(n=>n.name==='B row'))});

test('cold start and reset: Apollo only, racks bypassed with unchanged stereo routing',()=>{const e=new Engine();assert.deepEqual(Object.entries(e.power).filter(([,v])=>v).map(([k])=>k),['interface']);assert.equal(e.state.opto.power,0);assert.equal(e.state.pultec.power,0);const cables=Array.from(e.cables);e.setRackPower(true);assert.ok(Object.values(e.power).every(Boolean));assert.equal(e.state.opto.power,1);e.set('opto','power',0);assert.equal(e.power.opto,false);e.setRackPower(false);assert.equal(e.power.interface,true);assert.deepEqual(Array.from(e.cables),cables);assert.equal(e.route().ok,true);e.setPower('fusion',true);e.reset();assert.deepEqual(Object.entries(e.power).filter(([,v])=>v).map(([k])=>k),['interface']);});

test('peripherals: five RGB zones with emissive legends and gaming mouse controls',()=>{const b=readFileSync(new URL('../assets/studio.glb',import.meta.url)),j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));assert.equal(j.materials.filter(m=>m.name.startsWith('Mechanical RGB zone')&&m.emissiveFactor?.some(v=>v>0)).length,5);assert.equal(j.nodes.filter(n=>n.name.startsWith('Mechanical RGB legends zone')).length,5);for(const name of ['Gaming mouse scroll wheel','Gaming mouse RGB edge','Gaming mouse RGB crest','Gaming mouse DPI RGB'])assert.ok(j.nodes.some(n=>n.name===name),name);assert.ok(j.materials.some(m=>m.name==='Gaming RGB cyan'&&m.emissiveFactor?.some(v=>v>0)));});

test('V5.4 natural Focal logo, furniture, optional laptop and thick optical cable',()=>{
 const b=readFileSync(new URL('../assets/studio.glb',import.meta.url)),j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
 for(const name of ['Optional laptop base','Optional laptop keyboard','Optional laptop screen','Lounge sofa base','Lounge sofa back cushion','OS2 SM optical rear cable','OS2 SM optical connector'])assert.ok(j.nodes.some(n=>n.name===name),name);
 assert.ok(!j.nodes.some(n=>/^(Focal correct brand mask|FOCAL logo)/.test(n.name)));
 assert.ok(j.materials.some(m=>m.name==='Focal right photographic baffle corrected'&&m.pbrMetallicRoughness.baseColorTexture));
});
test('V5.4 room and controls are editable, all new textures embedded offline',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),room=read('src/room.js'),main=read('src/main.js'),html=read('index.html'),offline=read('muestra-google.html');
 for(const id of ['rgb','laptop','sofa','sofaview','roomlight','reset']){assert.ok(html.includes('id="'+id+'"'));assert.ok(main.includes("$('"+id+"')"));}
 assert.match(main,/let laptopVisible=false,rgbAnimated=true/);
 assert.match(main,/animateRGB\(t\)/);
 assert.match(room,/cloudGeo/);assert.match(room,/sign.position.set\(-2\.885,1\.75,1\.71\)/);
 for(const f of ['wood-color.webp','wood-height.webp'])assert.ok(offline.includes('"assets/room/'+f+'":"data:image/webp;base64,')||offline.includes('"assets/room/'+f+'": "data:image/webp;base64,'));
});

test('mains cutoff preserves front switches, Focal power and physical patching',()=>{
 const e=new Engine();
 e.setPower('fusion',true);
 e.setSpeakerPower(0,false);
 const wires=[...e.cables];
 e.setMainPower(false);
 assert.equal(e.isPowered('interface'),false);
 assert.equal(e.isPowered('fusion'),false);
 assert.deepEqual(e.speakers,[false,true]);
 e.setMainPower(true);
 assert.equal(e.isPowered('interface'),true);
 assert.equal(e.isPowered('fusion'),true);
 assert.equal(e.isPowered('fet'),false);
 assert.deepEqual([...e.cables],wires);
});

test('500 slots switch independently and rack power preserves module selections',()=>{
 const e=new Engine();
 for(const rack of UNITS.filter(unit=>unit.modules)){
  assert.equal(rack.modules.length,8);
  assert.equal(rack.modules.reduce((total,module)=>total+module.count,0),rack.params.length);
  const [first,second]=rack.modules;
  e.setModulePower(first.id,false);
  e.setPower(rack.id,true);
  e.setPower(rack.id,false);
  e.setPower(rack.id,true);
  assert.equal(e.modulePower[first.id],false);
  assert.equal(e.modulePower[second.id],true);
 }
 assert.equal(e.setModulePower('missing',true),false);
 e.reset();
 assert.equal(Object.values(e.modulePower).filter(Boolean).length,16);
});

test('all rotary controls carry separate photographic geometry and a cleaned fixed panel',()=>{
 const file=readFileSync(new URL('../assets/studio.glb',import.meta.url));
 const model=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
 const controls=model.nodes.filter(node=>node.extras?.photographicControl);
 assert.equal(controls.length,142);
 for(const node of controls){
  const [primitive]=model.meshes[node.mesh].primitives;
  assert.ok(primitive.attributes.NORMAL!==undefined);
  const material=model.materials[primitive.material];
  if(node.extras.suppliedKnob)assert.match(material.name,/^GLB · /);
  else assert.ok(material.pbrMetallicRoughness.baseColorTexture);
 }
 assert.equal(model.images.filter(image=>image.name?.endsWith('frontal del despiece')).length,8);
});

test('the two racks preserve their original positions with shared physical meshes',()=>{
 const file=readFileSync(new URL('../assets/studio.glb',import.meta.url));
 const model=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
 const controls=model.nodes.filter(node=>node.extras?.teardownControl);
 assert.equal(controls.length,140);
 assert.equal(controls.filter(node=>/500 Series control/.test(node.name)).length,90);
 assert.ok(new Set(controls.map(node=>node.mesh)).size<controls.length/4);
 for(const node of controls){
  assert.ok(node.scale.every(value=>value>0));
  assert.ok(node.translation.every(Number.isFinite));
 }
});

test('Pultec frequency detents and 1176 direction match the hardware controls',()=>{
 const eq=UNITS.find(unit=>unit.id==='pultec');
 const steps=id=>eq.params.find(p=>p.id===id).steps;
 assert.deepEqual(steps('cps'),[20,30,60,100]);
 assert.deepEqual(steps('kcs'),[3000,4000,5000,8000,10000,12000,16000]);
 assert.deepEqual(steps('attenFreq'),[5000,10000,20000]);
 const fet=UNITS.find(unit=>unit.id==='fet');
 assert.ok(fet.params.find(p=>p.id==='release').reverse);
});

test('Focal cone animation tracks the signal in physical monitor mode',()=>{
 const e=new Engine();
 const tap={analysis:{getFloatTimeDomainData:wave=>wave.fill(.1)},wave:new Float32Array(16)};
 e.coneTaps=[[tap,tap],[tap,tap]];
 e.node={};
 e.setMonitoring('physical');
 assert.ok(e.coneDrive(0,0)>0);
 assert.ok(e.coneDrive(1,1)>0);
 e.setSpeakerPower(0,false);
 assert.equal(e.coneDrive(0,0),0);
 e.setMonitoring('focus');
 assert.equal(e.coneDrive(1,0),0);
 assert.ok(e.coneDrive(1,1)>0);
});

test('PX3000 modes respond differently to upper and lower front connections',()=>{
 const e=new Engine();
 e.cables.clear();
 e.modes.fill('thru');
 const normalReturn=[[0,0]];
 assert.equal(e.route().ok,false);
 e.modes[0]='normal';
 assert.deepEqual(e.route().links,normalReturn);
 e.connectPair(1,2);
 assert.equal(e.route().ok,false);
 assert.deepEqual(e.route().links,[[0,1]]);
 e.modes[0]='half';
 assert.equal(e.route().ok,true);
 assert.deepEqual(e.route().links,[[0,1],[0,0]]);
 assert.deepEqual(e.route().units,['fusion']);
 assert.deepEqual(e.route().path,[]);
 e.connectPair(2,1);
 assert.equal(e.route().ok,true);
 assert.deepEqual(e.route().links,[[0,1],[1,0]]);
 assert.deepEqual(e.route().path,['fusion']);
 e.modes[0]='thru';
 assert.deepEqual(e.route().path,['fusion']);
});
