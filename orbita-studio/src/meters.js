// Coordinates refer to the supplied, rectified hardware face photographs.
// LEDs are painted in the actual face texture (no floating rectangles).
export const LED_SPECS={
 interface:{size:[719,66],banks:[
  ...Array.from({length:8},(_,i)=>({x:315+11.55*i,y:55,dy:4.25,count:10,w:7.2,h:2.6,source:i<2?'input'+i:'unused'})),
  ...Array.from({length:2},(_,i)=>({x:455.7+12.1*i,y:55,dy:4.25,count:10,w:7.2,h:2.6,source:'out'+i}))]},
 fusion:{size:[1425,266],banks:[{x:1251,y:165,dy:9.2,count:15,w:5.4,h:3.9,source:'out0'},{x:1288,y:165,dy:9.2,count:15,w:5.4,h:3.9,source:'out1'}]},
 api:{size:[736,238],banks:[...([177.5,384.5,452].flatMap((x,i)=>[
  {x,y:137,dy:8.5,count:5,w:4.5,h:4.5,round:true,source:'gr',module:[2,5,6][i]},
  {x:x+9.5,y:137,dy:8.5,count:5,w:3.5,h:3.5,round:true,source:'out'+(i%2),module:[2,5,6][i]}]))]},
 ssl500:{size:[736,243],banks:[{x:501,y:116,dy:7.8,count:5,w:3.5,h:3.5,round:true,source:'out0',module:7}]}
};
export const dbfs=peak=>Math.max(-96,20*Math.log10(Math.max(1e-8,peak)));
export function ledCount(peak,count){const db=dbfs(peak);if(db< -48)return 0;const limits=count===10?[-48,-36,-30,-24,-18,-12,-9,-6,-3,-.1]:count===15?[-48,-42,-36,-30,-24,-18,-15,-12,-9,-6,-4,-3,-2,-1,-.1]:[-36,-24,-15,-6,-.1];return limits.filter(v=>db>=v).length}
