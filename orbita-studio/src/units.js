// Cada perilla del modelo (por índice) controla un parámetro. [id, etiqueta, min, max, inicial, tipo]
const k=(id,label,min,max,def,type='knob')=>({id,label,min,max,def,type});
const detent=(id,label,steps,def)=>({...k(id,label,steps[0],steps.at(-1),def,'selector'),steps});
const sw=(id,label,def=1)=>k(id,label,0,1,def,'switch');
export const UNITS=[
{id:'interface',name:'Interfaz / monitoreo',model:'Universal Audio Apollo x8',params:[k('preamp','Preamp dB',-12,12,0),k('monitor','Volumen monitor',0,1,.7),k('hp1','Volumen HP 1',0,1,.7),k('hp2','Volumen HP 2',0,1,.7),
 sw('input','Entrada LINE / MIC virtual',0),sw('phantom','+48 V virtual',0),
 sw('pad','PAD −20 dB',0),sw('polarity','Invertir polaridad',0),sw('linked','Vincular preamps',0),
 sw('channel','Seleccionar preamp 1 / 2',0),sw('meter','Medidor INPUT / OUTPUT',0),
 sw('alt','Monitor alternativo virtual',0),sw('dim','FCN · DIM',0),sw('mute','Silenciar monitores',0),
 detent('listen','Escucha Monitores / HP 1 / HP 2',[0,1,2],0)]},
{id:'fusion',name:'Procesador de bus',model:'Solid State Logic Fusion',params:[k('input','Entrada dB',-12,12,0),detent('hpf','Filtro pasa altos Hz',[0,30,40,50],0),k('drive','Drive',0,1,0),k('density','Densidad',0,1,0),detent('lowFreq','Violet EQ · Graves Hz',[30,50,70,90],90),detent('airFreq','Violet EQ · Aire Hz',[8000,12000,16000,20000],12000),k('lowGain','Graves dB',-9,9,0),k('airGain','Aire dB',-9,9,0),k('threshold','Umbral HF dB',-40,0,0),k('xover','Cruce Hz',3000,16000,8000),k('space','Espacio',0,1,0),k('width','Ancho estéreo',0,2,1),k('output','Salida dB',-12,12,0),
 sw('driveIn','VINTAGE DRIVE IN'),sw('insert','INSERT virtual · Utility Aux',0),sw('preEq','INSERT PRE EQ',0),
 sw('bypass','BYPASS',0),sw('eqIn','VIOLET EQ IN'),sw('hfIn','HF COMP IN'),
 sw('imageIn','STEREO IMAGE IN'),sw('transformer','TRANSFORMER',0)]},
{id:'pultec',name:'EQ pasivo',model:'Pultec EQP-1A',params:[k('lowBoost','Realce graves',0,10,0),k('lowAtten','Atenuación graves',0,10,0),k('highBoost','Realce agudos',0,10,0),k('highAtten','Atenuación agudos',0,10,0),detent('attenFreq','Frecuencia de atenuación Hz',[5000,10000,20000],10000),sw('in','EQ In'),detent('cps','Frecuencia graves',[20,30,60,100],60),k('bw','Ancho de banda',0,10,5),detent('kcs','Frecuencia agudos',[3000,4000,5000,8000,10000,12000,16000],8000),sw('power','Encendido')]},
{id:'fet',name:'Limitador FET',model:'Universal Audio 1176LN',params:[k('input','Input dB',0,30,0),k('output','Output dB',-18,12,0),{...k('attack','Ataque ms',.02,.8,.8),reverse:true},{...k('release','Release ms',50,1100,200),reverse:true},k('ratio','Ratio',4,20,4,'selector'),k('meter','Medidor: GR / +8 / +4 / OFF',0,3,0,'selector')]},
{id:'opto',name:'Compresor valvular',model:'Tube-Tech CL 1B',params:[k('gain','Ganancia dB',0,20,0),k('ratio','Ratio',2,10,3),k('threshold','Umbral dB',-40,0,0),k('meter','Medidor: INPUT / COMP / OUTPUT',0,2,1,'selector'),k('attack','Ataque ms',.5,300,30),k('release','Release ms',50,1000,300),detent('fixed','Ataque y release · fijo / mixto / manual',[0,1,2],2),k('sidechain','Sidechain: filtro de graves (aprox.) Hz',20,200,20),sw('power','Encendido')]},
 {id:'zener',name:'Limitador estéreo',model:'Chandler Limited TG12413',params:[k('inL','Entrada L dB',-12,12,0),k('outL','Salida L dB',-12,12,0),k('modeL','Modo L',1,4,1),k('sideL','Sidechain L Hz',20,300,20),k('attL','Ataque L ms',1,60,10),k('relL','Release L ms',50,1000,250),sw('link','Link estéreo'),k('inR','Entrada R dB',-12,12,0),k('outR','Salida R dB',-12,12,0),k('modeR','Modo R',1,4,1),k('sideR','Sidechain R Hz',20,300,20),k('attR','Ataque R ms',1,60,10),k('relR','Release R ms',50,1000,250),sw('inLeft','IN LEFT'),sw('inRight','IN RIGHT'),
 sw('gainHighL','INPUT GAIN HIGH L',0),sw('gainHighR','INPUT GAIN HIGH R',0),
 sw('thdL','THD izquierdo',0),sw('thdR','THD derecho',0)]},
 {id:'api',name:'500 A · Maag / SSL / Neve',model:'API Lunchbox 500',params:[]},
{id:'ssl500',name:'500 B · SSL / Maag / Kush / Neve',model:'SSL 500',params:[]},
{id:'aux',name:'Auxiliar (virtual)',model:'Utility Aux',params:[k('gain','Nivel dB',-18,12,0)]},
{id:'trim',name:'Trim stereo',model:'Utility Trim',params:[k('gain','Nivel dB',-18,12,0)]},
{id:'limiter',name:'Limiter de salida',model:'Utility Limiter',params:[k('threshold','Umbral dB',-24,0,0),k('release','Release ms',20,1000,150)]},
{id:'reference',name:'Referencia / retorno',model:'Utility Reference',params:[k('gain','Nivel dB',-18,6,0)]}];
const bank=(id,definitions)=>{
 const u=UNITS.find(unit=>unit.id===id);
 u.modules=definitions.map(([name,count],index)=>{
  const first=u.params.length;
  for(let j=0;j<count;j++){
   const type=j%5;
   u.params.push({...k('c'+u.params.length,name+' · '+['Ganancia dB','Frecuencia Hz','Nivel dB','Ratio','Color'][type],
    [-12,40,-12,1,0][type],[12,16000,12,12,1][type],[0,1000,0,1,0][type]),bankControl:type});
  }
  return {id:id+':'+(index+1),name,first,count};
 });
};
bank('api',[['Maag EQ4',7],['SSL 611DYN',6],['SSL VHD PRE',4],['SSL 611EQ',10],['SSL 611DYN',6],['SSL 611DYN',6],['SSL VHD PRE',4],['Neve 1073LB',2]]);
bank('ssl500',[['Procesador 500',7],['Maag EQ4',7],['Elysia',7],['SSL 611EQ',10],['Kush Clariphonic',2],['Módulo EQ',4],['Módulo dinámico',5],['Neve',3]]);


export const BANKS=UNITS.filter(unit=>unit.modules);
