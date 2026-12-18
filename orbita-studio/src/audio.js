import {UNITS,BANKS} from './units.js';
import {PORT_UNITS,DEFAULT_PAIRS,routePorts,pair,validPort} from './routing.js';
import {encodeWav} from './wav.js';
import {alignReturn,createReturnProcessor,focusImpulse,legacyReturnLatency,masterReturn,measureCompressorLatency} from './dsp-host.js';
const db=v=>10**(v/20), clamp=(a,x,b)=>Math.max(a,Math.min(x,b));
const FOCAL={
 bassFloor:35, bassToMid:250, midToTreble:2500, focusFloor:90, filterQ:Math.SQRT1_2
};
export class Engine{
 constructor(){this.state={};this.power={};this.modulePower={};this.cables=new Map();this.modes=PORT_UNITS.map(()=> 'thru');this.modes[0]='normal';this.speakers=[true,true];this.racksOn=true;this.profile='live';this.monitoring='room';this.referenceDb=-18;this.parallel=0;this.reset(false);for(let i=1;i<=DEFAULT_PAIRS;i++)this.connectPair(i,i===DEFAULT_PAIRS?1:i+1)}
 reset(repatch=true){this.racksOn=true;this.preampDb?.fill(0);for(const rack of BANKS){for(const module of rack.modules)this.modulePower[module.id]=true;this.patchBank(rack.id)}for(const u of UNITS){this.state[u.id]=Object.fromEntries(u.params.map(p=>[p.id,p.def]));this.power[u.id]=u.id==='interface';if('power' in this.state[u.id])this.state[u.id].power=+this.power[u.id]}if(this.ctx)UNITS.forEach(u=>this.apply(u.id));if(repatch)this.patch()}
 route(){return routePorts(this.cables,this.modes)}
 connect(out,input){if(!validPort(out)||!validPort(input))throw Error('Puerto inválido');for(const [a,b] of this.cables)if(b===input)this.cables.delete(a);this.cables.set(out,input)}
 connectPair(a,b){for(let ch=0;ch<2;ch++)this.connect(pair(a,ch),pair(b,ch))}
 init(context=null,offline=false){if(this.ctx)return;const c=this.ctx=context||new AudioContext({latencyHint:'interactive'});this.offline=offline;
 const G=()=>c.createGain(),F=(type,f,q=.7)=>{const n=c.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;return n},D=()=>c.createDynamicsCompressor(),S=()=>{const n=c.createWaveShaper();n.oversample='2x';return n},chain=(...n)=>{for(let i=1;i<n.length;i++)n[i-1].connect(n[i]);};
 this.fx={};for(const u of UNITS.slice(1)){let n;
 if(u.id==='fusion')n={g:G(),hp:F('highpass',30,1),sh:S(),low:F('lowshelf',90),air:F('highshelf',10000),hf:F('highshelf',8000),og:G()};
 else if(u.id==='pultec')n={lb:F('lowshelf',60),la:F('lowshelf',120),hb:F('peaking',8000),ha:F('highshelf',10000)};
 else if(u.modules){n={};
  for(const p of u.params){
   if(p.bankControl===0)n[p.id]=F('peaking',1000);
   if(p.bankControl===2)n[p.id]=G();
   if(p.bankControl===3)n[p.id]=D();
   if(p.bankControl===4)n[p.id]=S();
  }}
 else if(u.id==='zener')n={g:G(),comp:D(),og:G()};
 else if(u.id==='opto'||u.id==='fet')n={g:G(),comp:D(),og:G()};
 else if(u.id==='limiter')n={comp:D()};
 else n={g:G()};
 const i=G(),o=G();if(!u.modules)chain(i,...Object.values(n),o);
 if(u.id==='zener'){
  i.disconnect();n.og.disconnect();const linked=G(),dual=G(),split=c.createChannelSplitter(2),merge=c.createChannelMerger(2);
  chain(i,n.g);chain(n.og,linked);n.g.disconnect();n.hp=F('highpass',20);n.lp=F('lowpass',20);chain(n.g,n.hp,n.comp);chain(n.g,n.lp,n.og);chain(i,split);chain(merge,dual);
  const wetSplit=c.createChannelSplitter(2),outMerge=c.createChannelMerger(2);
  linked.connect(wetSplit);dual.connect(wetSplit);outMerge.connect(o);
  n.channelGates=[0,1].map(ch=>{
   const wet=G(),dry=G(),thd=S(),clean=G(),colored=G(),enabled=G();
   wetSplit.connect(wet,ch);split.connect(dry,ch);
   chain(wet,enabled);chain(enabled,clean);chain(enabled,thd,colored);
   dry.connect(outMerge,0,ch);clean.connect(outMerge,0,ch);colored.connect(outMerge,0,ch);
   return {wet,dry,thd,clean,colored};
  });
  n.dual=[0,1].map(ch=>{const g=G(),comp=D(),og=G(),hp=F('highpass',20),lp=F('lowpass',20);split.connect(g,ch);chain(g,hp,comp,og);chain(g,lp,og);og.connect(merge,0,ch);return{g,comp,og,hp,lp}});
  n.linked=linked;n.unlinked=dual;
 }
 if(u.id==='opto'){
  n.g.disconnect();const hp=F('highpass',20),lp=F('lowpass',20);chain(n.g,hp,n.comp);chain(n.g,lp,n.og);n.hp=hp;n.lp=lp;
 }
 if(u.id==='fusion'){
 const filtered=G(),full=G();n.g.disconnect();n.hp.disconnect();chain(n.g,n.hp,filtered,n.sh);chain(n.g,full,n.sh);n.hpWet=filtered;n.hpDry=full;
 const preInsert=G(),postInsert=G();
 n.sh.disconnect();n.air.disconnect();
 chain(n.sh,preInsert,n.low,n.air,postInsert,n.hf);
 n.preInsert=preInsert;n.postInsert=postInsert;
 const split=c.createChannelSplitter(2),merge=c.createChannelMerger(2),directL=G(),directR=G(),crossL=G(),crossR=G();n.og.disconnect();n.og.connect(split);split.connect(directL,0);split.connect(crossR,0);split.connect(directR,1);split.connect(crossL,1);directL.connect(merge,0,0);directR.connect(merge,0,1);crossL.connect(merge,0,0);crossR.connect(merge,0,1);merge.connect(o);n.widthMatrix={directL,directR,crossL,crossR}}
 this.fx[u.id]={i,o,n};
 if(u.modules){
  this.fx[u.id].modules=u.modules.map(module=>({
   id:module.id,nodes:u.params.slice(module.first,module.first+module.count).map(param=>n[param.id]).filter(Boolean)
  }));
  this.patchBank(u.id);
 }
 }
 this.src=G();this.src.channelCount=2;this.src.channelCountMode='explicit';this.src.channelInterpretation='speakers';this.pre=G();this.bus=G();this.pan=c.createStereoPanner();this.master=G();const inputSplit=c.createChannelSplitter(2), inputMerge=c.createChannelMerger(2);
 this.inputGain=[G(),G()];this.preampDb??=[0,0];
 this.src.connect(inputSplit);
 for(let ch=0;ch<2;ch++){
  inputSplit.connect(this.inputGain[ch],ch);
  this.inputGain[ch].connect(inputMerge,0,ch);
 }
 inputMerge.connect(this.pre);chain(this.bus,this.pan,this.master);
 this.rackReturn=G();this.directReturn=G();this.processedReturn=G();this.processedReturn.gain.value=0;
 chain(this.rackReturn,this.directReturn,this.bus);this.processedReturn.connect(this.bus);
 this.tap={};this.inputTap={};this.stereoTap={};this.stereoTapNodes={};if(!offline){const stereoTap=(node,id)=>{const split=c.createChannelSplitter(2);node.connect(split);this.stereoTapNodes[id]=split;return [0,1].map(ch=>{const a=c.createAnalyser();a.fftSize=512;split.connect(a,ch);return a})};for(const id in this.fx){const a=this.tap[id]=c.createAnalyser();a.fftSize=512;this.fx[id].o.connect(a);const b=this.inputTap[id]=c.createAnalyser();b.fftSize=512;this.fx[id].i.connect(b);if(['fusion','api','ssl500'].includes(id))this.stereoTap[id]=stereoTap(this.fx[id].o,id)}this.stereoTap.interface=stereoTap(this.pre,'interface')}
 if(offline){this.bus.connect(c.destination)}else{
  this.dry=G();this.wet=G();this.wet.gain.value=0;
  this.headphone=G();this.focusGain=G();this.physical=G();this.roomGain=G();
  this.focusGain.gain.value=0;this.physical.gain.value=0;
  const focus=c.createConvolver();focus.normalize=false;focus.buffer=focusImpulse(c);
  this.focusFilter=focus;
  const listenOut=G(),listenSplit=c.createChannelSplitter(2);
  chain(this.headphone,this.roomGain,listenOut);
  chain(focus,this.focusGain,listenOut);
  chain(this.master,this.physical,listenOut);
  chain(listenOut,c.destination);
  listenOut.connect(listenSplit);
  this.listenMeter=[0,1].map(ch=>{
   const tap=c.createAnalyser();tap.fftSize=512;listenSplit.connect(tap,ch);return tap;
  });
  this.wet.connect(this.headphone);
  const sp=c.createChannelSplitter(2),monitorMix=c.createChannelMerger(2);
  this.master.connect(sp);
  chain(monitorMix,this.dry,this.headphone);
  this.headphoneConnected=true;
  this.hrtf=[];
  this.speakerGates=[-1.2,1.2].map((x,ch)=>{
    const gate=G();
    gate.gain.value=Number(this.speakers[ch]);
    const p=new PannerNode(c,{panningModel:'HRTF',distanceModel:'inverse',
      refDistance:2.25,rolloffFactor:1.1,positionX:x,positionY:1.65,positionZ:-.39});
    sp.connect(gate,ch);
    gate.connect(monitorMix,0,ch);
    gate.connect(p);p.connect(this.wet);
    this.hrtf.push(p);
    return gate;
  });
  // The crossover drives the model only. The physical stereo output stays full range.
  this.coneTaps=this.speakerGates.map(gate=>{
    const pair=(type,hz)=>[F(type,hz,FOCAL.filterQ),F(type,hz,FOCAL.filterQ)];
    const bass=pair('lowpass',FOCAL.bassToMid);
    const mid=pair('highpass',FOCAL.bassToMid);
    const midTop=pair('lowpass',FOCAL.midToTreble);
    const taps=[0,1].map(()=>{
      const analysis=c.createAnalyser();
      analysis.fftSize=2048;
      return {analysis,wave:new Float32Array(analysis.fftSize),sampleRate:c.sampleRate};
    });
    chain(gate,F('highpass',FOCAL.bassFloor,FOCAL.filterQ),...bass,taps[0].analysis);
    chain(gate,...mid,...midTop,taps[1].analysis);
    taps[1].lowerCut=mid;
    return taps;
  });
  const split=c.createChannelSplitter(2);this.bus.connect(split);this.an=[0,1].map(ch=>{const a=c.createAnalyser();a.fftSize=1024;a.smoothingTimeConstant=.4;split.connect(a,ch);return a});
  this.hrtfConnected=true;
  this.setMonitoring(this.monitoring);
 }
 this.patch();UNITS.forEach(u=>this.apply(u.id));this.setProfile(this.profile)}
 activeInsert(id){return this.power[id]&&!(id==='fusion'&&this.state.fusion.bypass)&&!(id==='opto'&&!this.state.opto.power)&&!(id==='pultec'&&(!this.state.pultec.power||!this.state.pultec.in))}
 patch(){if(!this.ctx)return;this.pre.disconnect();if(this.stereoTapNodes?.interface)this.pre.connect(this.stereoTapNodes.interface);Object.entries(this.fx).forEach(([id,f])=>{f.o.disconnect();if(this.tap[id])f.o.connect(this.tap[id]);if(this.stereoTapNodes?.[id])f.o.connect(this.stereoTapNodes[id])});const r=this.route();if(!r.ok||!this.racksOn){this.updateParallel();return}const connect=(from,node)=>{
  for(const [source,target] of r.links){
   if(source!==from)continue;
   if(target===0){node.connect(this.rackReturn);continue}
   const id=PORT_UNITS[target],fx=this.fx[id];
   if(fx&&this.activeInsert(id)){
    node.connect(fx.i);connect(target,fx.o);
   }else connect(target,node);
  }
 };connect(0,this.pre);this.updateParallel()}
 async enableReturnProcessor(){
  if(this.returnProcessor)return true;
  if(this.returnReady)return this.returnReady;
  this.returnReady=(async()=>{
   try{
    this.compressorDelay=await measureCompressorLatency(this.ctx.sampleRate);
    const processor=await createReturnProcessor(this.ctx,this.parallelSettings());
    this.returnProcessor=processor;
    this.rackReturn.connect(processor,0,0);
    this.pre.connect(processor,0,1);
    processor.connect(this.processedReturn);
    this.updateParallel();
    const at=this.ctx.currentTime;
    if(this.offline){
     this.directReturn.gain.setValueAtTime(0,at);
     this.processedReturn.gain.setValueAtTime(1,at);
    }else{
     this.directReturn.gain.setTargetAtTime(0,at,.003);
     this.processedReturn.gain.setTargetAtTime(1,at,.003);
    }
    processor.addEventListener('processorerror',()=>{
     this.directReturn.gain.setValueAtTime(1,this.ctx.currentTime);
     this.processedReturn.gain.setValueAtTime(0,this.ctx.currentTime);
     this.returnProcessor=null;
     this.returnError='El procesador se interrumpió. Reproducción directa disponible.';
    });
    return true;
   }catch(e){this.returnError=e.message;return false}
  })();
  return this.returnReady;
 }
 setParallel(value){
  this.parallel=clamp(0,Number.isFinite(value)?value:0,1);
  if(this.ctx){
   if(this.returnProcessor)this.patch();
   else this.enableReturnProcessor();
  }
 }
 parallelSettings(){
  const route=this.route();
  const latency=route.ok&&this.racksOn?
   legacyReturnLatency(route.path,id=>this.activeInsert(id),this.state,this.compressorDelay):null;
  const delays=alignReturn(latency,0);
  return {wet:0,dry:0,...delays,amount:delays?this.parallel:0,available:!!delays};
 }
 updateParallel(){
  if(!this.returnProcessor)return;
  const settings=this.parallelSettings();
  // The dry leg remains connected at gain zero inside the kernel, so changing
  // blend or toggling inserts never leaves a stale tap attached to the output.
  try{this.pre.disconnect(this.returnProcessor,0,1)}catch{}
  if(settings.amount)this.pre.connect(this.returnProcessor,0,1);
  this.returnProcessor.port.postMessage(settings);
  this.parallelUnavailable=!!this.parallel&&!settings.available;
 }
 setProfile(mode){
  if(!['eco','live','mastering'].includes(mode))return;
  this.profile=mode;
  if(!this.ctx)return;
  // The rack's current non-linear colour stages use the browser oversamplers
  // until the measured circuit implementations replace them.
  const multiplier=mode==='eco'?'2x':'4x';
  for(const {n} of Object.values(this.fx))
   for(const node of Object.values(n))if(node?.oversample!==undefined&&node.oversample!==multiplier)node.oversample=multiplier;
 }
 setReference(dbfs){
  if(![-20,-18,-14].includes(dbfs))return;
  this.referenceDb=dbfs;
  if(this.ctx)for(const unit of UNITS)this.apply(unit.id);
 }
 setMonitoring(mode){
  if(!['room','focus','physical'].includes(mode))return;
  this.monitoring=mode;
  if(!this.physical)return;
  const c=this.ctx,at=c.currentTime,physical=mode==='physical';
  const midFloor=mode==='focus'?FOCAL.focusFloor:FOCAL.bassToMid;
  for(const [,mid] of this.coneTaps){
   for(const filter of mid.lowerCut)filter.frequency.setTargetAtTime(midFloor,at,.0033);
  }
  this.physical.gain.setTargetAtTime(physical?1:0,at,.0033);
  this.roomGain.gain.setTargetAtTime(mode==='room'?1:0,at,.0033);
  this.focusGain.gain.setTargetAtTime(mode==='focus'?1:0,at,.0033);
  clearTimeout(this.hrtfTimer);
  if(!physical&&!this.headphoneConnected){
   this.dry.connect(this.headphone);
   this.headphoneConnected=true;
  }
  if(mode==='focus'&&!this.focusConnected){
   this.headphone.connect(this.focusFilter);
   this.focusConnected=true;
  }
  if(!physical&&!this.hrtfConnected){
   this.speakerGates.forEach((gate,ch)=>gate.connect(this.hrtf[ch]));
   this.hrtfConnected=true;
  }
  this.hrtfTimer=setTimeout(()=>{
   if(this.monitoring!=='focus'&&this.focusConnected){
    this.headphone.disconnect(this.focusFilter);
    this.focusConnected=false;
   }
   if(this.monitoring==='physical'&&this.hrtfConnected){
    this.speakerGates.forEach((gate,ch)=>gate.disconnect(this.hrtf[ch]));
    this.dry.disconnect(this.headphone);
    this.hrtfConnected=false;
    this.headphoneConnected=false;
   }
  },28);
 }
 set(u,p,v){if(!Number.isFinite(v))return;if(p==='power'){this.setPower(u,!!v);return}if(u==='interface'&&p==='channel'&&this.preampDb){
  this.state[u].preamp=this.preampDb[v];
 }
 if(u==='interface'&&p==='preamp'&&this.preampDb){
  const {channel,linked}=this.state[u];
  this.preampDb[channel]=v;
  if(linked)this.preampDb[1-channel]=v;
 }
 this.state[u][p]=v;this.apply(u);if((p==='in'&&u==='pultec')||(p==='bypass'&&u==='fusion'))this.patch();
 if(u==='aux')this.apply('fusion');
 if(u==='fusion'&&['drive','density','driveIn','insert','transformer'].includes(p))this.updateParallel()}
 setPower(u,on){if(!this.state[u])return;this.power[u]=!!on;if('power' in this.state[u])this.state[u].power=+!!on;this.patch();this.apply(u)}
 isPowered(id){return this.racksOn&&!!this.power[id]}
 setMainPower(on){
  this.racksOn=!!on;
  this.apply('interface');
  this.patch();
 }
 setSpeakerPower(ch,on){
  if(ch!==0&&ch!==1)return;
  this.speakers[ch]=!!on;
  if(this.speakerGates)this.speakerGates[ch].gain.setTargetAtTime(Number(on),this.ctx.currentTime,.012);
 }
 patchBank(id){
  const rack=this.fx?.[id];
  if(!rack?.modules)return;
  let source=rack.i;
  source.disconnect();
  // Keep the rack's input meters and omit every DSP node in a bypassed module.
  if(this.inputTap?.[id])source.connect(this.inputTap[id]);
  for(const module of rack.modules){
   for(const node of module.nodes){
    node.disconnect();
    if(!this.modulePower[module.id])continue;
    source.connect(node);
    source=node;
   }
  }
  source.connect(rack.o);
 }
 setModulePower(id,on){
  const rack=BANKS.find(unit=>unit.modules.some(module=>module.id===id));
  if(!rack)return false;
  this.modulePower[id]=!!on;
  this.patchBank(rack.id);
  return true;
 }
 setRackPower(on){for(const u of UNITS)if(u.id!=='interface'){this.power[u.id]=!!on;if('power' in this.state[u.id])this.state[u.id].power=+!!on;this.apply(u.id)}this.patch()}
 curve(a){a=clamp(0,a,1);const c=new Float32Array(1024),d=1+a*4;for(let i=0;i<1024;i++){const x=i/511.5-1;c[i]=a?Math.tanh(x*d)/Math.tanh(d):x}return c}
 apply(id){if(!this.ctx)return;const s=this.state[id],t=this.ctx.currentTime,P=(a,v)=>{if(a&&Number.isFinite(v)){a.cancelScheduledValues(t);if(this.offline)a.setValueAtTime(v,0);else a.setTargetAtTime(v,t,.025)}},sat=(n,v)=>{if(!n)return;const value=Math.round(clamp(0,v,1)*64)/64;if(n._amount!==value){n._amount=value;n.curve=value?this.curve(value):null}};
 if(id==='interface'){
  for(let ch=0;ch<2;ch++){
   const selected=s.linked||s.channel===ch;
   const trim=this.preampDb[ch];
   P(this.inputGain[ch].gain,db(trim-(selected&&s.pad?20:0))*(selected&&s.polarity?-1:1));
  }
  const level=s.listen===1?s.hp1:s.listen===2?s.hp2:s.monitor*(1-s.dim*.85)*(1-s.mute)*(s.alt?.7:1);
  P(this.master.gain,this.isPowered('interface')?level:0);return
 }
 const n=this.fx[id]?.n;if(!n)return;const comp=(c,th,ra,at,re)=>{P(c.threshold,Math.min(0,th+this.referenceDb+18));P(c.ratio,ra);P(c.attack,at/1000);P(c.release,Math.min(1,re/1000));P(c.knee,3)};
 if(id==='fusion'){P(n.g.gain,db(s.input));P(n.hp.frequency,s.hpf||30);P(n.hpWet.gain,Number(s.hpf>0));P(n.hpDry.gain,Number(!s.hpf));sat(n.sh,(s.driveIn?s.drive*.6+s.density*.4:0)+(s.transformer?.06:0));P(n.low.frequency,s.lowFreq);P(n.low.gain,s.eqIn?s.lowGain:0);P(n.air.frequency,s.airFreq);P(n.air.gain,s.eqIn?s.airGain:0);P(n.hf.frequency,s.xover);P(n.hf.gain,s.hfIn?s.threshold/4:0);P(n.og.gain,db(s.output));
 const insertGain=db(this.state.aux.gain);
 P(n.preInsert.gain,s.insert&&s.preEq?insertGain:1);
 P(n.postInsert.gain,s.insert&&!s.preEq?insertGain:1);
 const w=s.imageIn?clamp(0,s.width+s.space*.3,2):1;P(n.widthMatrix.directL.gain,(1+w)/2);P(n.widthMatrix.directR.gain,(1+w)/2);P(n.widthMatrix.crossL.gain,(1-w)/2);P(n.widthMatrix.crossR.gain,(1-w)/2)}
 else if(id==='pultec'){const on=s.in&&s.power;P(n.lb.frequency,s.cps);P(n.lb.gain,on?s.lowBoost*1.35:0);P(n.la.frequency,s.cps*2.5);P(n.la.gain,on?-s.lowAtten*1.75:0);P(n.hb.frequency,s.kcs);P(n.hb.Q,3-s.bw*.25);P(n.hb.gain,on?s.highBoost*1.8:0);P(n.ha.frequency,s.attenFreq);P(n.ha.gain,on?-s.highAtten*1.6:0)}
 else if(id==='fet'){P(n.g.gain,db(s.input));comp(n.comp,-4,s.ratio,s.attack,s.release);P(n.og.gain,db(s.output))}
 else if(id==='opto'){comp(n.comp,s.power?s.threshold:0,s.power?s.ratio:1,s.fixed===2?s.attack:1,s.fixed?s.release:50);P(n.hp.frequency,s.sidechain);P(n.lp.frequency,s.sidechain);P(n.og.gain,db(s.power?s.gain:0))}
 else if(id==='zener'){const avg=(a,b)=>(a+b)/2;P(n.linked.gain,s.link?1:0);P(n.unlinked.gain,s.link?0:1);P(n.g.gain,db(avg(s.inL+6*s.gainHighL,s.inR+6*s.gainHighR)));comp(n.comp,-4,avg(s.modeL,s.modeR),avg(s.attL,s.attR),avg(s.relL,s.relR));P(n.og.gain,db(avg(s.outL,s.outR)));P(n.hp.frequency,avg(s.sideL,s.sideR));P(n.lp.frequency,avg(s.sideL,s.sideR));for(let ch=0;ch<2;ch++){const d=n.dual[ch],k=ch?'R':'L',gate=n.channelGates[ch];
 const on=ch?s.inRight:s.inLeft,thd=s['thd'+k];
 P(gate.wet.gain,on);P(gate.dry.gain,1-on);
 P(gate.clean.gain,1-thd);P(gate.colored.gain,thd);sat(gate.thd,thd?.35:0);
 P(d.g.gain,db(s['in'+k]+(s['gainHigh'+k]?6:0)));P(d.og.gain,db(s['out'+k]));P(d.hp.frequency,s['side'+k]);P(d.lp.frequency,s['side'+k]);comp(d.comp,-4,s['mode'+k],s['att'+k],s['rel'+k])}}
 else if(['api','ssl500'].includes(id)){const controls=UNITS.find(u=>u.id===id).params;
  for(const [index,p] of controls.entries()){
   const value=s[p.id],node=n[p.id];
   if(p.bankControl===0)P(node.gain,value);
   if(p.bankControl===1)P(n[controls[index-1].id].frequency,value);
   if(p.bankControl===2)P(node.gain,db(value));
   if(p.bankControl===3)comp(node,-18,value,10,180);
   if(p.bankControl===4)sat(node,value);
  }}
 else if(id==='limiter')comp(n.comp,s.threshold,20,.1,s.release);
 else P(n.g.gain,db(s.gain))}
 buffer(){const c=this.ctx,sr=c.sampleRate,b=c.createBuffer(2,sr*4,sr);for(let ch=0;ch<2;ch++){const a=b.getChannelData(ch);for(let i=0;i<a.length;i++){const t=i/sr,beat=t*2%1;a[i]=.22*Math.sin(2*Math.PI*55*t)*Math.exp(-beat*7)+.1*Math.sin(2*Math.PI*(ch?330:220)*t)+.07*Math.sin(2*Math.PI*880*t)}}return b}
 async load(file){this.init();this.enableReturnProcessor();const raw=await file.arrayBuffer();const result=await this.ctx.decodeAudioData(raw);if(this.node){this.node.stop();this.node=null}this.track=result;this.trackName=file.name;this.offset=0;return result}
 toggle(){this.init();this.ctx.resume();if(this.node){this.offset=(this.ctx.currentTime-this.started+this.offset)%this.track.duration;this.node.stop();this.node=null;return false}this.enableReturnProcessor();const n=this.ctx.createBufferSource();n.buffer=this.track||(this.track=this.buffer());n.loop=true;n.connect(this.src);this.offset=this.offset||0;this.started=this.ctx.currentTime;n.start(0,this.offset);this.node=n;return true}
 listen(pos,dir,up,amount){
  if(!this.ctx||this.offline||this.monitoring==='physical')return;
  const c=this.ctx,l=c.listener,t=c.currentTime;
  const pose=[pos.x,pos.y,pos.z,dir.x,dir.y,dir.z,up.x,up.y,up.z,amount];
  if(this.listenerPose?.every((value,i)=>value===pose[i]))return;
  this.listenerPose=pose;
  const track=(param,value)=>param.setTargetAtTime(value,t,.032);
  const axes=[l.positionX,l.positionY,l.positionZ,l.forwardX,l.forwardY,l.forwardZ,l.upX,l.upY,l.upZ];
  if(l.positionX){
   axes.forEach((param,i)=>track(param,pose[i]));
  }else{
   l.setPosition(pos.x,pos.y,pos.z);
   l.setOrientation(dir.x,dir.y,dir.z,up.x,up.y,up.z);
  }
  track(this.dry.gain,1-amount);
  track(this.wet.gain,amount);
 }
 peak(a){if(!a)return 0;const d=a._sample||(a._sample=new Float32Array(a.fftSize));a.getFloatTimeDomainData(d);let m=0;for(const v of d)m=Math.max(m,Math.abs(v));return m}
 rms(a){if(!a)return 0;const d=a._sample||(a._sample=new Float32Array(a.fftSize));a.getFloatTimeDomainData(d);let energy=0;for(const v of d)energy+=v*v;return Math.sqrt(energy/d.length)}
 coneDrive(ch,band){
  if(!this.node||!this.isPowered('interface')||!this.speakers[ch]||(band===0&&this.monitoring==='focus'))return 0;
  const tap=this.coneTaps?.[ch]?.[band];
  if(!tap)return 0;
  const {analysis,wave,sampleRate}=tap;
  analysis.getFloatTimeDomainData(wave);
  // Each screen frame shows the recent excursion of the filtered time-domain
  // waveform. Use its short envelope so carriers above the refresh rate
  // don't alias into visible reverse motion or flicker.
  const count=Math.min(wave.length,Math.round((sampleRate||48000)*.016));
  let peak=0,energy=0;
  for(let i=wave.length-count;i<wave.length;i++){
   const x=wave[i];
   peak=Math.max(peak,Math.abs(x));
   energy+=x*x;
  }
  const excursion=.7*peak+.3*Math.sqrt(energy/count);
  return clamp(0,(excursion-.002)*(band===0?6:5),1);
 }
 async exportWav({bits=24,sampleRate=48000}={}){
  if(!this.track)throw Error('Cargá un archivo de audio');
  if(!this.route().ok)throw Error('Revisá el ruteo');
  const sr=+sampleRate;
  if(![44100,48000,88200,96000,176400,192000].includes(sr))throw Error('Sample rate no válido');
  const ctx=new OfflineAudioContext(2,Math.ceil(this.track.duration*sr),sr),e=new Engine();
  e.state=structuredClone(this.state);e.preampDb=[...(this.preampDb||[0,0])];e.power={...this.power};e.modulePower={...this.modulePower};
  e.racksOn=this.racksOn;e.cables=new Map(this.cables);e.modes=[...this.modes];
  e.profile=this.profile;e.referenceDb=this.referenceDb;e.parallel=this.parallel;e.init(ctx,true);
  if(e.parallel){
   if(!await e.enableReturnProcessor())throw Error('El navegador no puede renderizar la mezcla paralela sin conexión al dispositivo');
   if(e.parallelUnavailable)throw Error('La ruta incluye un módulo con latencia pendiente de calibrar');
  }
  const protect=e.profile==='mastering'?await masterReturn():null;
  const n=ctx.createBufferSource();n.buffer=this.track;n.connect(e.src);n.start();
  return encodeWav(await ctx.startRendering(),bits,protect);
 }
}
