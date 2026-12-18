// Coordinates refer to the supplied, rectified hardware face photographs.
// LEDs are painted in the actual face texture (no floating rectangles).
export const LED_SPECS={
 interface:{size:[1527,167],banks:
  Array.from({length:5},(_,i)=>({x:788+27.8*i,y:137,dy:10.3,count:10,w:12,h:5,
   source:['input0','input1','unused','out0','out1'][i]}))},
 fusion:{size:[1634,195],banks:[{x:868,y:146,dy:10,count:10,w:9,h:5,source:'out0'},
  {x:902,y:146,dy:10,count:10,w:9,h:5,source:'out1'}]}
};
export const dbfs=peak=>Math.max(-96,20*Math.log10(Math.max(1e-8,peak)));
export function ledCount(peak,count){const db=dbfs(peak);if(db< -48)return 0;const limits=count===10?[-48,-36,-30,-24,-18,-12,-9,-6,-3,-.1]:count===15?[-48,-42,-36,-30,-24,-18,-15,-12,-9,-6,-4,-3,-2,-1,-.1]:[-36,-24,-15,-6,-.1];return limits.filter(v=>db>=v).length}
export function vuDeflection(rms,reference){
 const vu=dbfs(rms*Math.SQRT2)-reference;
 if(vu<=-20)return 0;
 if(vu<=-10)return (vu+20)*.023;
 if(vu<=0)return .23+(vu+10)*.051;
 return Math.min(1,.74+vu*.08667);
}
