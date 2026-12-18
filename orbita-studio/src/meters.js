// Coordinates refer to the supplied, rectified hardware face photographs.
// LEDs are painted in the actual face texture (no floating rectangles).
export const LED_SPECS={
 interface:{size:[678,62],banks:[
  ...Array.from({length:8},(_,i)=>({x:293+10*i,y:52,dy:2.6,count:16,w:4.5,h:1.45,
   source:i<2?'input'+i:'unused'})),
  {x:435,y:52,dy:2.6,count:16,w:4.5,h:1.45,source:'out0'},
  {x:444,y:52,dy:2.6,count:16,w:4.5,h:1.45,source:'out1'}]},
 fusion:{size:[3189,581],banks:[{x:2816,y:362,dy:20.6,count:15,w:25,h:9,source:'out0'},
  {x:2871,y:362,dy:20.6,count:15,w:25,h:9,source:'out1'}]}
};
export const dbfs=peak=>Math.max(-96,20*Math.log10(Math.max(1e-8,peak)));
export function ledCount(peak,count){const db=dbfs(peak);if(db< -48)return 0;const limits=count===10?[-48,-36,-30,-24,-18,-12,-9,-6,-3,-.1]:count===16?[-54,-48,-42,-36,-30,-24,-18,-15,-12,-9,-6,-4,-3,-2,-1,-.1]:count===15?[-48,-42,-36,-30,-24,-18,-15,-12,-9,-6,-4,-3,-2,-1,-.1]:[-36,-24,-15,-6,-.1];return limits.filter(v=>db>=v).length}
export function vuDeflection(rms,reference){
 const vu=dbfs(rms*Math.SQRT2)-reference;
 if(vu<=-20)return 0;
 if(vu<=-10)return (vu+20)*.023;
 if(vu<=0)return .23+(vu+10)*.051;
 return Math.min(1,.74+vu*.08667);
}
