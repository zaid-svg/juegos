// Virtual PX3000: A (upper) = outputs, B (lower) = inputs.
export const PORT_UNITS=['interface','fusion','pultec','fet','opto','zener','api','ssl500','aux','trim','limiter','reference'];
export const DEFAULT_PAIRS=8;
export const SHORT=['Apollo','Fusion','Pultec','1176','CL 1B','TG12413','500 A','500 B','Aux','Trim','Limiter','Ref'];
export const portLabel=p=>SHORT[Math.floor((p-1)/2)]+' '+(p%2?'L':'R');
export const validPort=p=>Number.isInteger(p)&&p>=1&&p<=24;
export const pair=(u,ch)=>2*(u-1)+1+ch;
export function routePorts(cables,modes){
 const patchedInputs=new Set(cables.values());
 const channels=[0,1].map(ch=>{
  const wire=[],units=new Set();
  let returning=null,reason='';
  function trace(out,path,ancestors){
   const cable=cables.get(out);
   const mode=modes[Math.floor((out-1)/2)];
   const inputs=cable===undefined?[]:[cable];
   if(!patchedInputs.has(out)&&(mode==='half'||mode==='normal'&&cable===undefined)){
    inputs.push(out);
   }
   for(const input of inputs){
    if(!validPort(input)||(input-1)%2!==ch){reason='Canales L/R cruzados';return}
    wire.push([out,input]);
    const unit=Math.floor((input-1)/2);
    if(unit===0){returning=path;continue}
    if(ancestors.has(unit)){reason='Bucle detectado';return}
    units.add(PORT_UNITS[unit]);
    trace(pair(unit+1,ch),[...path,PORT_UNITS[unit]],new Set([...ancestors,unit]));
    if(reason)return;
   }
  }
  trace(pair(1,ch),[],new Set());
  return {ok:!reason&&returning!==null,path:returning||[],wire,units:[...units],
   reason:reason||(!returning?'Retorno Apollo sin conectar':'')};
 });
 const links=channels[0].wire.map(([out,input])=>[Math.floor((out-1)/2),Math.floor((input-1)/2)]);
 const rightLinks=channels[1].wire.map(([out,input])=>[Math.floor((out-1)/2),Math.floor((input-1)/2)]);
 const same=JSON.stringify(links)===JSON.stringify(rightLinks);
 const ok=channels.every(c=>c.ok)&&same;
 return {ok,path:channels[0].path,units:channels[0].units,links,channels,
  reason:ok?'':channels.find(c=>!c.ok)?.reason||'Rutas L/R distintas: conectá ambos canales'};
}
