import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

// Optional offline build step. The runtime needs neither this package nor a decoder.
const [input,output,modulePath]=process.argv.slice(2);
if(!input||!output||!modulePath)throw Error('Uso: node tools/optimize_knobs.mjs entrada.glb salida.glb ruta/meshopt_simplifier.js');
const {MeshoptSimplifier}=await import(pathToFileURL(resolve(modulePath)).href);
await MeshoptSimplifier.ready;
const source=fs.readFileSync(input);
const jsonLength=source.readUInt32LE(12);
const model=JSON.parse(source.toString('utf8',20,20+jsonLength));
const bin=source.subarray(28+jsonLength);
const data=bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength);
const replacements=new Map();
function accessor(id,Type,width){
 const access=model.accessors[id],view=model.bufferViews[access.bufferView];
 return new Type(data,(view.byteOffset||0)+(access.byteOffset||0),access.count*width);
}
const meshes=new Set(model.nodes.filter(n=>n.extras?.suppliedKnob||n.extras?.apolloBezel).map(n=>n.mesh));
let oldCount=0,newCount=0;
for(const index of meshes){
 for(const p of model.meshes[index].primitives){
  const access=model.accessors[p.indices],view=model.bufferViews[access.bufferView];
  const indices=accessor(p.indices,Uint16Array,1);
  oldCount+=indices.length;
  const positions=accessor(p.attributes.POSITION,Float32Array,3);
  const normals=accessor(p.attributes.NORMAL,Float32Array,3);
  const target=Math.max(36,Math.floor(indices.length*.55/3)*3);
  const [reduced]=indices.length>target?MeshoptSimplifier.simplifyWithAttributes(
   Uint32Array.from(indices),positions,3,normals,3,[.2,.2,.2],null,target,.009,['Permissive']):[indices];
  newCount+=reduced.length;
  if(reduced.length>=indices.length)continue;
  const packed=Uint16Array.from(reduced);
  access.count=packed.length;
  replacements.set(access.bufferView,Buffer.from(packed.buffer));
 }
}
const chunks=[];
let bytes=0;
for(let i=0;i<model.bufferViews.length;i++){
 const view=model.bufferViews[i];
 const block=replacements.get(i)||bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength);
 view.byteOffset=bytes;
 view.byteLength=block.length;
 const padding=(4-block.length%4)%4;
 chunks.push(block,Buffer.alloc(padding));bytes+=block.length+padding;
}
model.buffers[0].byteLength=bytes;
let header=Buffer.from(JSON.stringify(model));
header=Buffer.concat([header,Buffer.alloc((4-header.length%4)%4,32)]);
const pre=Buffer.alloc(20),separator=Buffer.alloc(8);
pre.write('glTF');pre.writeUInt32LE(2,4);pre.writeUInt32LE(28+header.length+bytes,8);
pre.writeUInt32LE(header.length,12);pre.write('JSON',16);
separator.writeUInt32LE(bytes);separator.write('BIN\0',4);
fs.writeFileSync(output,Buffer.concat([pre,header,separator,...chunks]));
console.log('Triángulos de las mallas compartidas:',oldCount/3,'→',newCount/3);
