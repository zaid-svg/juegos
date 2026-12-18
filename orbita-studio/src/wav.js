// PCM integer 16/24-bit, IEEE float 32/64-bit. No lossy encoding.
export function encodeWav(buffer,bits=24,masterBlock=null){
 bits=Number(bits);if(![16,24,32,64].includes(bits))throw Error('Profundidad no válida');
 const ch=buffer.numberOfChannels,frames=buffer.length,bytes=bits/8,float=bits>=32,dataBytes=frames*ch*bytes;
 if(dataBytes>0xffffffff-48)throw Error('El archivo excede el límite RIFF/WAV de 4 GB');
 const header=float?56:44,b=new ArrayBuffer(header+dataBytes),v=new DataView(b),str=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
 str(0,'RIFF');v.setUint32(4,b.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,float?3:1,true);v.setUint16(22,ch,true);v.setUint32(24,buffer.sampleRate,true);v.setUint32(28,buffer.sampleRate*ch*bytes,true);v.setUint16(32,ch*bytes,true);v.setUint16(34,bits,true);
 if(float){str(36,'fact');v.setUint32(40,4,true);v.setUint32(44,frames,true)}str(header-8,'data');v.setUint32(header-4,dataBytes,true);
 const channels=Array.from({length:ch},(_,i)=>buffer.getChannelData(i));let o=header;
 for(let start=0;start<frames;start+=1024){
  const size=Math.min(1024,frames-start);
  const processed=masterBlock?.(channels,start,size);
  for(let i=0;i<size;i++)for(let c=0;c<ch;c++){
   let x=processed?processed[c*1024+i]:channels[c][start+i];
   if(!Number.isFinite(x))x=0;
   if(float){bits===32?v.setFloat32(o,x,true):v.setFloat64(o,x,true)}
   else{x=Math.max(-1,Math.min(1,x));const max=2**(bits-1),q=Math.round(x*(x<0?max:max-1));if(bits===16)v.setInt16(o,q,true);else{v.setUint8(o,q&255);v.setUint8(o+1,(q>>8)&255);v.setUint8(o+2,(q>>16)&255)}}
   o+=bytes;
  }
 }
 return new Blob([b],{type:'audio/wav'});
}
