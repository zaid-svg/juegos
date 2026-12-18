let dspBytesPromise;
export function dspBytes(){
 dspBytesPromise??=(async()=>{
  if(globalThis.ORBITA_WASM)return Uint8Array.from(atob(globalThis.ORBITA_WASM),c=>c.charCodeAt(0));
  const response=await fetch('./assets/orbita-dsp.wasm');
  if(!response.ok)throw new Error('Falta el núcleo WASM de ÓRBITA');
  return new Uint8Array(await response.arrayBuffer());
 })();
 return dspBytesPromise;
}

export async function createReturnProcessor(context,initial){
 if(!context.audioWorklet)throw new Error('El navegador no ofrece AudioWorklet para esta página');
 const bytes=await dspBytes();
 const embedded=globalThis.ORBITA_WORKLET;
 // Chrome's file:// pages have an opaque origin and reject blob:null modules.
 const url=embedded?'data:text/javascript;charset=utf-8,'+encodeURIComponent(embedded):'./src/orbita-worklet.js';
 await context.audioWorklet.addModule(url);
 return new AudioWorkletNode(context,'orbita-px3000-return',{
  numberOfInputs:2,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,
  channelCountMode:'explicit',processorOptions:{bytes,initial,offline:typeof context.startRendering==='function'}
 });
}

// Plans are recalculated on repatching, never on the realtime render thread.
// null marks paths whose legacy internals have no reliable fixed-latency model.
export function alignReturn(wet,dry){
 if(!Number.isInteger(wet)||!Number.isInteger(dry)||wet<0||dry<0||Math.abs(wet-dry)>=8192)return null;
 return {wet:Math.max(dry-wet,0),dry:Math.max(wet-dry,0)};
}

export function legacyReturnLatency(path,powered,state,compressorDelay){
 let total=0;
 for(const id of path){
  if(!powered(id))continue;
  if(id==='opto'||id==='zener'||id==='api'||id==='ssl500'||
     id==='fusion'&&(state.fusion.transformer||(state.fusion.driveIn!==0&&(state.fusion.drive||state.fusion.density))))return null;
  if(id==='fet'||id==='limiter'){
   if(!Number.isInteger(compressorDelay))return null;
   total+=compressorDelay;
  }
 }
 return total;
}

const latencyByRate=new Map();
export function measureCompressorLatency(rate){
 if(!latencyByRate.has(rate))latencyByRate.set(rate,(async()=>{
  try{
   const size=Math.max(4096,Math.ceil(rate*.012));
   const probe=new OfflineAudioContext(1,size,rate);
   const input=probe.createBuffer(1,size,rate);
   const sample=24;
   input.getChannelData(0)[sample]=.25;
   const source=probe.createBufferSource(),compressor=probe.createDynamicsCompressor();
   source.buffer=input;
   compressor.ratio.value=1;
   source.connect(compressor).connect(probe.destination);
   source.start();
   const data=(await probe.startRendering()).getChannelData(0);
   const arrived=data.findIndex(value=>Math.abs(value)>.001);
   return arrived>=sample?arrived-sample:null;
  }catch{return null}
 })());
 return latencyByRate.get(rate);
}

export function masterPhases(){
 const phases=new Float64Array(8*17);
 for(let phase=0;phase<8;phase++){
  let sum=0;
  for(let tap=0;tap<17;tap++){
   const t=tap-8-phase/8;
   const sinc=t===0?1:Math.sin(Math.PI*t)/(Math.PI*t);
   const window=Math.abs(t)<8?.42+.5*Math.cos(Math.PI*t/8)+.08*Math.cos(2*Math.PI*t/8):0;
   const v=sinc*window;
   phases[phase*17+tap]=v;sum+=v;
  }
  for(let tap=0;tap<17;tap++)phases[phase*17+tap]/=sum;
 }
 return phases;
}

export async function masterReturn(){
 const {instance}=await WebAssembly.instantiate(await dspBytes());
 const dsp=instance.exports;
 const ram=dsp.memory.buffer;
 new Float64Array(ram,dsp.master_filter(),136).set(masterPhases());
 const input=new Float64Array(ram,dsp.input_master(),2080);
 const output=new Float64Array(ram,dsp.output_master(),2048);
 return (channels,start,frames)=>{
  for(let ch=0;ch<2;ch++){
   for(let i=0;i<frames+16;i++)input[ch*1040+i]=channels[ch][start+i-8]||0;
  }
  dsp.protect_master(frames);
  return output;
 };
}

export function focusImpulse(context){
 // Approximate the manual's 90 Hz Focus lower limit with a low-cost causal
 // high-pass. A measured impulse response belongs in the acoustic phase.
 const buffer=context.createBuffer(1,512,context.sampleRate);
 const data=buffer.getChannelData(0);
 const pole=Math.exp(-2*Math.PI*90/context.sampleRate);
 data[0]=pole;
 for(let i=1;i<data.length;i++)data[i]=-(1-pole)*pole**i;
 return buffer;
}
