import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {alignReturn,legacyReturnLatency,masterPhases} from '../src/dsp-host.js';
import {vuDeflection} from '../src/meters.js';

const binary=readFileSync(new URL('../assets/orbita-dsp.wasm',import.meta.url));

test('PX3000 aligns an impulse at sample 49 in both stereo legs and sleeps on silence',async()=>{
 const {instance}=await WebAssembly.instantiate(binary);
 const p=instance.exports,ram=p.memory.buffer;
 const wet=new Float32Array(ram,p.input_wet(),2048);
 const dry=new Float32Array(ram,p.input_dry(),2048);
 const out=new Float32Array(ram,p.output_mix(),2048);
 const offsets=alignReturn(37,0);
 assert.deepEqual(offsets,{wet:0,dry:37});
 for(let ch=0;ch<2;ch++){
  const amplitude=ch===0?.75:-.5;
  wet[ch*1024+49]=amplitude;
  dry[ch*1024+12]=amplitude;
 }
 p.mix_return(128,offsets.wet,offsets.dry,.5,24000,1);
 assert.ok(out.slice(0,128).every((value,i)=>value===(i===49?.75:0)));
 assert.ok(out.slice(1024,1152).every((value,i)=>value===(i===49?-.5:0)));
 wet.fill(0);dry.fill(0);
 for(let i=0;i<26;i++)p.mix_return(1024,0,37,.5,24000,1);
 assert.equal(p.is_sleeping(24000),1);
 assert.ok(out.every(value=>value===0));
 wet[17]=.5;dry[17]=.5;wet[20]=Infinity;dry[21]=NaN;
 p.mix_return(128,0,0,.5,24000,1);
 assert.equal(out[17],.5);
 assert.equal(out[20],0);
 assert.equal(out[21],0);
 assert.equal(p.is_sleeping(24000),0);
 assert.strictEqual(p.memory.buffer,ram);
});

test('alignment treats unmeasured legacy paths as unknown',()=>{
 const state={fusion:{drive:0,density:0}};
 assert.equal(legacyReturnLatency(['pultec','fet'],()=>true,state,288),288);
 assert.equal(legacyReturnLatency(['zener','fet'],id=>id!=='zener',state,288),288);
 assert.equal(legacyReturnLatency(['zener','fet'],()=>true,state,288),null);
 assert.equal(legacyReturnLatency(['fet','limiter'],()=>true,state,1023),2046);
 assert.equal(legacyReturnLatency(['fet'],()=>true,state,null),null);
 assert.equal(alignReturn(null,0),null);
 assert.equal(alignReturn(8192,0),null);
});

test('eight FIR phases keep unity and the float64 guard keeps ordinary levels intact',async()=>{
 const taps=masterPhases();
 for(let phase=0;phase<8;phase++){
  const row=Array.from(taps.slice(phase*17,phase*17+17));
  assert.ok(Math.abs(row.reduce((a,b)=>a+b,0)-1)<1e-12);
  assert.ok(row.reduce((a,b)=>a+Math.abs(b),0)<2.5);
 }
 const {instance}=await WebAssembly.instantiate(binary);
 const p=instance.exports,ram=p.memory.buffer;
 new Float64Array(ram,p.master_filter(),136).set(taps);
 const input=new Float64Array(ram,p.input_master(),2080);
 const out=new Float64Array(ram,p.output_master(),2048);
 input.fill(.12345678901234567);
 p.protect_master(32);
 assert.equal(out[8],.12345678901234567);
 input.fill(35);
 p.protect_master(32);
 assert.ok(out[8]>7.9&&out[8]<15.85);
});

test('VU reference reads a calibrated sine at zero VU',()=>{
 const sineRms=db=>10**(db/20)/Math.SQRT2;
 for(const ref of [-20,-18,-14])assert.ok(Math.abs(vuDeflection(sineRms(ref),ref)-.74)<1e-9);
 assert.equal(vuDeflection(0,-18),0);
});
