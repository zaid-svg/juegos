class OrbitaReturnProcessor extends AudioWorkletProcessor {
 constructor(options){
  super();
  const {bytes,initial,offline}=options.processorOptions;
  this.dsp=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
  const ram=this.dsp.memory.buffer;
  this.wet=new Float32Array(ram,this.dsp.input_wet(),2048);
  this.dry=new Float32Array(ram,this.dsp.input_dry(),2048);
  this.output=new Float32Array(ram,this.dsp.output_mix(),2048);
  this.amount=initial.amount;
  this.dryDelay=initial.dry;
  this.wetDelay=initial.wet;
  this.silence=Math.max(8192,Math.round(sampleRate*.5));
  this.slew=offline?1:1-Math.exp(-1/(sampleRate*.002));
  this.port.onmessage=event=>{
   this.amount=event.data.amount;
   this.dryDelay=event.data.dry;
   this.wetDelay=event.data.wet;
  };
 }
 process(inputs,outputs){
  const out=outputs[0];
  if(!out?.length)return true;
  const a=inputs[0],b=inputs[1];
  for(let begin=0;begin<out[0].length;begin+=1024){
   const size=Math.min(1024,out[0].length-begin);
   for(let c=0;c<2;c++){
    const w=a[c],d=b[c],offset=c*1024;
    for(let i=0;i<size;i++){
     this.wet[offset+i]=w?w[begin+i]:0;
     this.dry[offset+i]=d?d[begin+i]:0;
    }
   }
   this.dsp.mix_return(size,this.wetDelay,this.dryDelay,this.amount,this.silence,this.slew);
   for(let c=0;c<out.length;c++)
    for(let i=0;i<size;i++)out[c][begin+i]=this.output[c*1024+i];
  }
  return true;
 }
}
registerProcessor('orbita-px3000-return',OrbitaReturnProcessor);
