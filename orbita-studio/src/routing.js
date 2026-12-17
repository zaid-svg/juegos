// Virtual PX3000: A (upper) = inputs, B (lower) = outputs.
export const PORT_UNITS=['interface','fusion','pultec','fet','opto','zener','api','ssl500','aux','trim','limiter','reference'];
export const DEFAULT_PAIRS=8;
export const SHORT=['Apollo','Fusion','Pultec','1176','CL 1B','TG12413','500 A','500 B','Aux','Trim','Limiter','Ref'];
export const portLabel=p=>SHORT[Math.floor((p-1)/2)]+' '+(p%2?'L':'R');
export const validPort=p=>Number.isInteger(p)&&p>=1&&p<=24;
export const pair=(u,ch)=>2*(u-1)+1+ch;
export function routePorts(cables,modes){
 const channels=[0,1].map(ch=>{
  let out=pair(1,ch),path=[],seen=new Set(),wire=[];
  for(let i=0;i<25;i++){
   let input=cables.get(out);
   // Normalled stereo insert is a direct return at the interface; other rows default to internal normalled return.
   if(input===undefined && modes[Math.floor((out-1)/2)]!=='thru' && ![...cables.values()].includes(out)) input=out;
   if(!validPort(input))return{ok:false,path,wire,reason:'Entrada sin conectar'};
   wire.push([out,input]); if((input-1)%2!==ch)return{ok:false,path,wire,reason:'Canales L/R cruzados'};
   const unit=Math.floor((input-1)/2);
   if(unit===0)return{ok:true,path,wire};
   if(seen.has(unit))return{ok:false,path,wire,reason:'Bucle detectado'};
   seen.add(unit);path.push(PORT_UNITS[unit]);out=pair(unit+1,ch);
  }return{ok:false,path,wire,reason:'Bucle detectado'};
 });
 const ok=channels.every(c=>c.ok)&&JSON.stringify(channels[0].path)===JSON.stringify(channels[1].path);
 return{ok,path:channels[0].path,channels,reason:ok?'':channels.find(c=>!c.ok)?.reason||'Rutas L/R distintas: conectá ambos canales'};
}
