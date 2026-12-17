export function buildRoom(T,S,resolveAsset,onTexture){
 const standard=(color,roughness=.7,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const box=(w,h,d,x,y,z,material,parent=S)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);parent.add(mesh);return mesh};
 const canvasTexture=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
 let seed=12345;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 // ORBITA CINEMA — extracted photographic material maps from approved reference images.

 const photo=(key,srgb,repeatX=1,repeatY=1,placeholder='#808080')=>{const c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('2d');g.fillStyle=placeholder;g.fillRect(0,0,1,1);const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeatX,repeatY);t.anisotropy=8;const im=new Image();im.onload=()=>{c.width=im.width;c.height=im.height;g.drawImage(im,0,0);t.needsUpdate=true;onTexture()};im.onerror=onTexture;im.src=resolveAsset('assets/v58-room/'+key+'.webp');return t;};
 const fabric=photo('fabric',true,1,1,'#302d2a'),fabricHeight=photo('fabric-height',false,1,1),plaster=photo('wall-height',false,3,2),micro=photo('desk-height',false,2,2),brushed=photo('metal-height',false,1,1);
 const acoustic=new T.MeshStandardMaterial({map:fabric,roughness:.93,bumpMap:fabricHeight,bumpScale:.008});
 const wallmat=standard(0xffffff,.88),trim=standard(0x161412,.63),frame=standard(0x76716b,.37,.56),ceiling=standard(0x211d19,.94);
 wallmat.map=photo('wall',true,3,2,'#51453b');wallmat.bumpMap=plaster;wallmat.bumpScale=.007;ceiling.bumpMap=plaster;ceiling.bumpScale=.003;frame.bumpMap=brushed;frame.bumpScale=.001;
 const wood=photo('wood',true,1.1,2.8,'#795039'),height=photo('wood-height',false,1.1,2.8);
 const floor=new T.Mesh(new T.PlaneGeometry(6,5),new T.MeshStandardMaterial({map:wood,roughness:.48,bumpMap:height,bumpScale:.004}));floor.rotation.x=-Math.PI/2;floor.position.set(0,.003,1.2);S.add(floor);
 box(6,.1,5,0,3.25,1.2,ceiling);box(.1,3.25,5,-2.95,1.6,1.2,wallmat);box(6,3.25,.1,0,1.6,-1.16,wallmat);box(6,3.25,.1,0,1.6,3.7,wallmat);
 // Right wall interrupted by actual framed opening, with adjoining room geometry behind it.
 box(.1,3.25,2.45,2.95,1.6,.025,wallmat);box(.1,3.25,1.46,2.95,1.6,2.97,wallmat);box(.1,1.05,.98,2.95,2.72,1.75,wallmat);
 for(const x of [-2.87,2.87])for(const z of [-.62,.06,.74,2.68,3.34]){if(x>0&&z>.7&&z<2.5)continue;box(.105,1.65,.48,x,1.68,z,acoustic)}
 for(const x of [-2.55,2.55])box(.35,2.45,.22,x,1.45,-.99,acoustic);
 for(const x of [-1.55,-.52,.52,1.55]){box(.92,.11,1.75,x,2.97,.40,acoustic);for(const z of[-.35,1.15])box(.013,.19,.013,x,3.10,z,frame)}
 // Suspended absorptive cloud: shallow curved, closed fabric-covered shell, not a flat plane.
 const cloudGeo=new T.BufferGeometry(),verts=[],uv=[],idx=[],segments=40;
 for(let i=0;i<=segments;i++){const u=i/segments,x=(u-.5)*2.85,y=2.72+.15*Math.pow(2*u-1,2);for(const [dy,z] of [[0,-.29],[0,1.05],[.075,1.05],[.075,-.29]]){verts.push(x,y+dy,z);uv.push(u,z+.29)}}
 for(let i=0;i<segments;i++)for(let j=0;j<4;j++){const a=i*4+j,b=i*4+(j+1)%4,c=a+4,d=b+4;idx.push(a,b,c,b,d,c)}
 idx.push(0,3,2,0,2,1,segments*4,segments*4+1,segments*4+2,segments*4,segments*4+2,segments*4+3);
 cloudGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));cloudGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));cloudGeo.setIndex(idx.map((v,i)=>i%3===1?idx[i+1]:i%3===2?idx[i-1]:v));cloudGeo.computeVertexNormals();const cloudMat=acoustic.clone();cloudMat.color.setHex(0x717171);const cloud=new T.Mesh(cloudGeo,cloudMat);cloud.userData.cloud=true;S.add(cloud);
 for(const x of [-1.12,1.12])for(const z of [-.22,.98])box(.012,.30,.012,x,2.99,z,frame);
 // ceiling pin lights, single indexed points draw; subtle and static
 const stars=[];for(let i=0;i<260;i++){const x=(rand()-.5)*5.5,z=-1+rand()*4.5;if(Math.abs(x)<2.05&&z>-.5&&z<1.3)continue;stars.push(x,3.185,z)}
 const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(stars,3));const sky=new T.Points(sg,new T.PointsMaterial({color:0xcdd9eb,size:.009,transparent:true,opacity:.42}));S.add(sky);
 const lights=[];const lenses=[];
 for(const [x,z] of [[-2.25,-.45],[2.25,-.45],[-1.35,1.75],[1.35,1.75]]){const ring=box(.14,.035,.14,x,3.17,z,frame);const lens=box(.108,.011,.108,x,3.145,z,new T.MeshBasicMaterial({color:0xffebcc}));lens.userData.light=true;ring.userData.light=true;lenses.push(lens);const p=new T.PointLight(0xffdbb6,7.5,5.4,2);p.position.set(x,3.03,z);S.add(p);lights.push([p,7.5]);}
 // Diffuse cove bounce: low-cost, shadowless fill, linked to original dimmer.
 // Architectural cove strips and restrained diffuse wash.
 const coves=[];
 for(const x of [-2.86,2.86]){const cove=box(.023,.018,4.72,x,3.10,1.16,new T.MeshBasicMaterial({color:0xffdfb5,toneMapped:false}));coves.push(cove);
 for(const z of [-.15,2.22]){const fill=new T.PointLight(0xffdfbb,1.55,3.1,2);fill.position.set(x*.91,2.86,z);S.add(fill);lights.push([fill,1.55]);}}
 // Baked wall contact shadow decals: placed directly against the wall, behind each absorber.
 const oc=document.createElement('canvas');oc.width=oc.height=256;const og=oc.getContext('2d');const od=og.createImageData(256,256);
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){const dx=Math.max(0,Math.abs(x/255-.5)-.30),dy=Math.max(0,Math.abs(y/255-.5)-.35),d=Math.hypot(dx/.20,dy/.15),i=4*(y*256+x);od.data[i+3]=Math.round(155*Math.max(0,1-d)**2)}og.putImageData(od,0,0);const wallAO=new T.CanvasTexture(oc);
 for(const x of [-2.896,2.896])for(const z of [-.62,.06,.74,2.68,3.34]){if(x>0&&z>.7&&z<2.5)continue;const ao=new T.Mesh(new T.PlaneGeometry(.68,1.89),new T.MeshBasicMaterial({map:wallAO,transparent:true,depthWrite:false,toneMapped:false}));ao.rotation.y=x<0?Math.PI/2:-Math.PI/2;ao.position.set(x,1.64,z);S.add(ao);}
 // Add a discreet baseboard in the reference's neutral black finish.
 for(const x of [-2.892,2.892]){if(x<0)box(.014,.042,4.78,x,.022,1.20,trim);else{box(.014,.042,2.45,x,.022,.025,trim);box(.014,.042,1.46,x,.022,2.97,trim)}}
 // actual neon placed on the side wall, never over the display.
 const neon=canvasTexture(1024,180,(g,w,h)=>{g.font='600 128px system-ui';g.textAlign='center';g.textBaseline='middle';g.shadowColor='#b047ff';for(const b of[32,12]){g.shadowBlur=b;g.strokeStyle='#bd5cff';g.lineWidth=7;g.strokeText('ZATHURA',w/2,h/2)}g.shadowBlur=2;g.strokeStyle='#f2d8ff';g.lineWidth=2;g.strokeText('ZATHURA',w/2,h/2)});
 const sign=new T.Mesh(new T.PlaneGeometry(1.32,.25),new T.MeshBasicMaterial({map:neon,transparent:true,toneMapped:false,depthWrite:false}));sign.position.set(-2.885,1.75,1.71);sign.rotation.y=Math.PI/2;S.add(sign);
 const glow=new T.PointLight(0xb040ff,2,2.8);glow.position.set(-2.62,1.75,1.71);S.add(glow);lights.push([glow,2]);
 const door=new T.Group();door.position.set(2.88,0,1.75);S.add(door);
 for(const z of[-.49,.49])box(.1,2.22,.055,0,1.11,z,frame,door);
 for(const y of[.025,2.2])box(.1,.055,1.03,0,y,0,frame,door);
 const glass=box(.024,2.10,.91,0,1.11,0,new T.MeshPhysicalMaterial({color:0xc5d8df,metalness:.1,roughness:.12,transparent:true,opacity:.12,depthWrite:false}),door);glass.userData.door=true;
 const handle=box(.095,.035,.13,-.072,1.04,.33,trim,door);handle.userData.door=true;
 for(const o of door.children)o.userData.door=true;
 // Adjacent room seen through glass. Separate room navigation hook; does not pretend to be a playable second suite.
 box(3.1,.1,2.7,4.55,-.06,1.75,standard(0x624636,.5));box(.1,3.2,2.7,6.05,1.6,1.75,wallmat);box(3.1,3.2,.1,4.55,1.6,.4,wallmat);box(3.1,3.2,.1,4.55,1.6,3.1,wallmat);box(3.1,.1,2.7,4.55,3.2,1.75,ceiling);
 box(.63,.10,1.7,5.42,1.02,1.75,frame);box(.5,.9,.13,5.42,.49,1.0,trim);box(.5,.9,.13,5.42,.49,2.5,trim);
 for(const z of[1.17,2.33]){box(.28,.38,.24,5.68,1.28,z,trim);box(.035,.23,.18,5.52,1.28,z,frame)}
 box(.08,.60,.93,5.72,1.49,1.75,standard(0x080a10,.39));for(const z of[.85,1.45,2.05,2.65])box(.10,1.48,.42,5.98,1.8,z,acoustic);
 const nextLight=new T.PointLight(0x9bc4e9,10,4);nextLight.position.set(4.8,2.9,1.75);S.add(nextLight);
 const setLight=v=>{for(const [l,p] of lights)l.intensity=p*v;for(const lens of lenses)lens.material.color.setRGB(v*.95,v*.83,v*.65);glow.visible=v>0;sky.material.opacity=.22+.18*Math.min(1,v);S.environmentIntensity=.06+.28*v;for(const c of coves)c.material.color.setRGB(v*.95,v*.76,v*.52);};
 const coneDetail=photo('cone-detail',false,5,5),baffleDetail=photo('baffle-detail',false,5,3),rackDetail=photo('rack-detail',false,3,2),blueDetail=photo('blue-detail',false,4,3);
 return{setLight,door,sky,fabric,fabricHeight,micro,brushed,acoustic,coneDetail,baffleDetail,rackDetail,blueDetail};
}
