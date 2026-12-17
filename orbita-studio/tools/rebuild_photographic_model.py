"""Build separated photographic panels and editable 3D controls from the original GLB."""
from pathlib import Path
import argparse
import copy
import io
import json
import math
import re
import struct

from PIL import Image, ImageFilter
import numpy as np

PANEL = np.array([0, math.sin(.78), math.cos(.78)])
UP = np.array([0, PANEL[2], -PANEL[1]])
AXIS = np.array([1, 0, 0])

class Model:
    def __init__(self, path):
        raw = path.read_bytes()
        json_size = struct.unpack_from('<I', raw, 12)[0]
        self.doc = json.loads(raw[20:20 + json_size])
        self.data = bytearray(raw[28 + json_size:])

    def values(self, index):
        a = self.doc['accessors'][index]
        v = self.doc['bufferViews'][a['bufferView']]
        dtype = {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']]
        columns = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
        start = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(self.data, dtype, a['count'] * columns, start).copy().reshape(-1, columns)

    def view(self, payload, target=None):
        self.data.extend(bytes(-len(self.data) % 4))
        view = dict(buffer=0, byteOffset=len(self.data), byteLength=len(payload))
        if target:
            view['target'] = target
        self.data.extend(payload)
        return self.add('bufferViews', view)

    def add(self, table, value):
        values = self.doc[table]
        values.append(value)
        return len(values) - 1

    def accessor(self, values, columns, indices=False):
        data = np.asarray(values, dtype='<u2' if indices else '<f4').reshape(-1, columns)
        accessor = {'bufferView': self.view(data.tobytes(), 34963 if indices else 34962),
                    'componentType': 5123 if indices else 5126,
                    'count': len(data), 'type': {1:'SCALAR', 2:'VEC2', 3:'VEC3'}[columns]}
        if columns == 3:
            accessor['min'] = data.min(axis=0).tolist()
            accessor['max'] = data.max(axis=0).tolist()
        return self.add('accessors', accessor)

    def geometry(self, points, normals, uv, indices, material):
        return {'attributes': {'POSITION':self.accessor(points,3), 'NORMAL':self.accessor(normals,3),
                               'TEXCOORD_0':self.accessor(uv,2)},
                'indices':self.accessor(indices,1,True), 'material':material}

    def texture(self, material):
        t=self.doc['textures'][self.doc['materials'][material]['pbrMetallicRoughness']['baseColorTexture']['index']]
        image_index=t['source'] if 'source' in t else t['extensions']['EXT_texture_webp']['source']
        v=self.doc['bufferViews'][self.doc['images'][image_index]['bufferView']]
        start=v.get('byteOffset',0)
        return Image.open(io.BytesIO(self.data[start:start+v['byteLength']])).convert('RGB')

    def photograph(self, image, name):
        stream=io.BytesIO()
        image.save(stream,format='PNG',optimize=True)
        idx=self.add('images',{'name':name,'mimeType':'image/png','bufferView':self.view(stream.getvalue())})
        return self.add('textures',{'source':idx,'name':name})

    def compact(self):
        # This static source has one embedded buffer and no animations, skins or morph targets.
        primitives=[p for mesh in self.doc['meshes'] for p in mesh['primitives']]
        used=sorted({i for p in primitives for i in [p['indices'],*p['attributes'].values()]})
        lookup={old:new for new,old in enumerate(used)}
        self.doc['accessors']=[self.doc['accessors'][i] for i in used]
        for p in primitives:
            p['indices']=lookup[p['indices']]
            p['attributes']={k:lookup[i] for k,i in p['attributes'].items()}
        def slots(item):
            for key,value in item.items():
                if isinstance(value,dict):
                    if key.endswith('Texture') and 'index' in value:
                        yield value
                    yield from slots(value)
        texture_slots=[s for m in self.doc['materials'] for s in slots(m)]
        texture_ids=sorted({s['index'] for s in texture_slots})
        lookup={old:new for new,old in enumerate(texture_ids)}
        self.doc['textures']=[self.doc['textures'][i] for i in texture_ids]
        for slot in texture_slots:
            slot['index']=lookup[slot['index']]
        sources=[]
        for t in self.doc['textures']:
            sources.extend(o for o in (t,*t.get('extensions',{}).values()) if 'source' in o)
        image_ids=sorted({s['source'] for s in sources})
        lookup={old:new for new,old in enumerate(image_ids)}
        self.doc['images']=[self.doc['images'][i] for i in image_ids]
        for slot in sources:
            slot['source']=lookup[slot['source']]
        view_users=self.doc['images']+self.doc['accessors']
        view_ids=sorted({entry['bufferView'] for entry in view_users})
        lookup={}
        previous=self.doc['bufferViews']
        old_data=self.data
        self.doc['bufferViews']=[]
        self.data=bytearray()
        for i in view_ids:
            entry=previous[i]
            start=entry.get('byteOffset',0)
            lookup[i]=self.view(old_data[start:start+entry['byteLength']],entry.get('target'))
            if 'byteStride' in entry:
                self.doc['bufferViews'][-1]['byteStride']=entry['byteStride']
        for entry in view_users:
            entry['bufferView']=lookup[entry['bufferView']]

    def write(self,path):
        self.data.extend(bytes(-len(self.data) % 4))
        self.doc['buffers'][0]['byteLength']=len(self.data)
        metadata=json.dumps(self.doc,separators=(',',':')).encode()
        metadata+=b' '*(-len(metadata)%4)
        path.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(metadata)+len(self.data))+
                         struct.pack('<I4s',len(metadata),b'JSON')+metadata+
                         struct.pack('<I4s',len(self.data),b'BIN\0')+self.data)

def neutralize(image, knobs):
    """Reconstruct paint under each control from its surrounding photograph."""
    pixels=np.asarray(image,dtype=np.float32).copy()
    h,w=pixels.shape[:2]
    for cx,cy,rx,ry in knobs:
        x,y=cx*w,cy*h
        rx,ry=rx*w,ry*h
        left,top=max(0,int(x-rx-4)),max(0,int(y-ry-4))
        right,bottom=min(w,int(x+rx+6)),min(h,int(y+ry+6))
        crop=pixels[top:bottom,left:right]
        yy,xx=np.ogrid[top:bottom,left:right]
        radial=((xx-x)/rx)**2+((yy-y)/ry)**2
        mask=radial<1
        border=(radial>=1.05)&(radial<1.40)
        if not np.any(mask) or not np.any(border):
            continue
        reconstructed=crop.copy()
        reconstructed[mask]=np.median(crop[border],axis=0)
        for _ in range(55):
            old=reconstructed
            softened=(np.roll(old,1,0)+np.roll(old,-1,0)+np.roll(old,1,1)+np.roll(old,-1,1))*.25
            reconstructed[mask]=softened[mask]
        blend=np.clip((1-radial)*8,0,1)[...,None]
        crop[:]=crop*(1-blend)+reconstructed*blend
    return Image.fromarray(np.clip(pixels,0,255).astype('uint8'))

def cap(model, radii, uv_center, uv_radius, material, lever, lobes, hd=False):
    rx,ry=radii
    h=min(.017,max(.004,rx*(.64 if lever else .72)))
    # Every row has shared UV direction. The photographed top is preserved, with a real bevel and skirt.
    profile=((.83,.001,.87),(.99,.002,.91),(1,h*.40,.93),(.93,h*.78,.92),
             (.80,h,.81),(.36,h,.36),(.001,h,.001))
    if hd:
        h=min(.013,max(.0047,max(rx,ry)*.60))
        profile=((.97,.0008,.995),(.97,h*.25,.97),(.91,h*.34,.91),(.87,h*.76,.83),
                 (.73,h,.70),(.21,h,.23),(.001,h,.001))
    segments=40 if rx>.011 else 28
    points,normals,uv,indices=[],[],[],[]
    for row,(r,z,t) in enumerate(profile):
        if row==0:
            delta_r,dz=0,1
        else:
            low=max(0,row-1)
            high=min(len(profile)-1,row+1)
            delta_r=(profile[high][0]-profile[low][0])*min(rx,ry)
            dz=profile[high][1]-profile[low][1]
        for i in range(segments):
            angle=i*2*math.pi/segments
            a,b=math.cos(angle),math.sin(angle)
            grip=1
            if 1<=row<=4 and lobes:
                grip-=.047*(1-math.cos(lobes*angle))
            tangent=a*AXIS+b*UP
            points.append([r*grip*rx*a,0,0]+UP*(r*grip*ry*b)+PANEL*z)
            n=tangent*dz-PANEL*delta_r
            normals.append(n/max(1e-9,np.linalg.norm(n)))
            uv.append((uv_center[0]+uv_radius[0]*t*a,uv_center[1]-uv_radius[1]*t*b))
    for row in range(len(profile)-1):
        for i in range(segments):
            a=row*segments+i
            b=row*segments+(i+1)%segments
            indices.extend((a,b,a+segments,b,b+segments,a+segments))
    return model.geometry(points,normals,uv,indices,material)

# Centers and semi-axes measured in the supplied 1672 × 941 rack views.
# The 500 banks keep the matching module photographs from the source GLB.
RACK_CROPS = {
    'Universal Audio Apollo x8': [(645,150,17,16),(1005,145,17,15),(1062,130,9,8),(1092,130,9,8)],
    'Solid State Logic Fusion': [(474,241,16,14),(548,240,12,11),(606,241,13,11),(652,238,13,11),
        (736,215,12,11),(789,215,12,11),(715,260,12,11),(805,258,12,11),(866,237,12,11),
        (918,236,12,11),(973,239,12,11),(1021,238,12,11),(1080,241,15,14)],
    'Pultec EQP-1A': [(635,341,25,24),(751,343,24,24),(905,342,25,24),(1020,338,24,24),
        (1132,343,17,20),(572,426,11,10),(683,427,27,19),(817,425,24,23),(968,427,29,10),(1153,424,13,12)],
    'Universal Audio 1176LN': [(469,551,30,27),(674,548,29,26),(828,523,14,13),(828,594,14,13)],
    'Tube-Tech CL 1B': [(544,704,27,25),(693,700,27,25),(850,696,28,25),(998,700,14,16),
        (531,818,29,26),(689,814,28,26),(875,810,18,20),(1018,805,18,19)],
    'Chandler Limited TG12413 Zener Limiter': [(550,301,18,20),(532,358,18,20),(612,362,16,18),
        (691,360,19,15),(764,301,16,18),(753,358,16,18),(855,361,16,17),
        (950,300,17,19),(933,359,17,19),(1014,361,16,17),(1092,361,19,15),(1172,301,15,17),(1185,357,15,18)],
}

def control_atlas(original, knobs, rack_view, crops):
    cell=72
    columns=min(7,len(knobs))
    atlas=Image.new('RGB',(cell*columns,cell*math.ceil(len(knobs)/columns)),(30,28,27))
    mapping=[]
    ow,oh=original.size
    for i,(_,_,site,footprint) in enumerate(knobs):
        if rack_view is not None:
            x,y,rx,ry=crops[i]
            sample=rack_view
        else:
            x,y=site*np.array([ow,oh])
            rx,ry=footprint*np.array([ow,oh])
            sample=original
        x0=(i%columns)*cell
        y0=(i//columns)*cell
        # Work inside the crop, keeping a border between cells for texture filtering.
        crop=sample.transform((cell,cell),Image.Transform.EXTENT,
            (x-rx*1.12,y-ry*1.12,x+rx*1.12,y+ry*1.12),Image.Resampling.BICUBIC)
        atlas.paste(crop,(x0,y0))
        mapping.append((((x0+cell/2)/atlas.width,(y0+cell/2)/atlas.height),
                        (cell/(2.24*atlas.width),cell/(2.24*atlas.height))))
    return atlas,mapping

def rebuild_panel(model, node, knob_nodes, reference_folder, hd=False):
    mesh=model.doc['meshes'][node['mesh']]
    prim=mesh['primitives'][0]
    orig_material=prim['material']
    original=model.texture(orig_material)
    vertices=model.values(prim['attributes']['POSITION'])
    uvs=model.values(prim['attributes']['TEXCOORD_0'])
    maps=np.linalg.lstsq(np.c_[uvs,np.ones(len(uvs))],vertices,rcond=None)[0]
    inverse=np.linalg.pinv(maps[:2])
    knobs=[]
    for knob in knob_nodes:
        pieces=model.doc['meshes'][knob['mesh']]['primitives']
        local=np.concatenate([model.values(p['attributes']['POSITION']) for p in pieces])
        radii=np.array((max(abs(local[:,0])),max(abs(local@UP))))
        pivot=np.array(knob.get('translation',(0,0,0)))
        site=(pivot-maps[2])@inverse
        if min(radii)<.001 or min(site)<.015 or max(site)>.985:
            raise ValueError(knob['name'])
        footprint=np.abs(np.array((radii[0]*AXIS@inverse,radii[1]*UP@inverse))).sum(axis=0)
        knobs.append((knob,radii,site,footprint))
    cleaned=neutralize(original,[(site[0],site[1],footprint[0]*1.18,footprint[1]*1.18)
                              for _,_,site,footprint in knobs])
    # Reduce blue/cyan washout on the original painted faces while leaving legends white.
    clean=cleaned
    name=node['name']
    if not hd and name.startswith(('Pultec','Tube-Tech')):
        px=np.asarray(cleaned,dtype=np.float32).copy()
        r,g,b=px.transpose(2,0,1)
        saturation=np.clip((np.minimum(g,b)-r-12)/75,0,1)
        strength=.34 if name.startswith('Pultec') else .27
        clean=Image.fromarray(np.uint8(px*(1-strength*saturation[...,None])))
    title=node['name'].removesuffix(' original faceplate')
    keep_hd=hd and "500 Series" not in title
    crops=None if keep_hd else RACK_CROPS.get(title)
    rack_view=None
    if crops:
        reference_name=('Rack de estudio con cables coloridos.png' if title.startswith('Chandler')
                        else 'Rack de estudio con cinco módulos-2.png')
        rack_view=Image.open(reference_folder/reference_name).convert('RGB').resize((1672,941),Image.Resampling.LANCZOS)
        assert len(crops)==len(knobs), title
    atlas,mapping=control_atlas(original,knobs,rack_view,crops)
    mats=model.doc['materials']
    panel=mats[orig_material]
    cap_material=copy.deepcopy(panel)
    cap_material['name']=panel['name'].split(' high resolution')[0]+' · perillas fotográficas'
    if not keep_hd:
        cap_material['pbrMetallicRoughness'].update(roughnessFactor=.45,metallicFactor=.045)
    cap_material['pbrMetallicRoughness'].update(
                                               baseColorTexture={'index':model.photograph(atlas,title+' · recortes')})
    cap_id=model.add('materials',cap_material)
    panel['pbrMetallicRoughness']['baseColorTexture']['index']=model.photograph(clean,panel['name']+' · placa limpia')
    corners=np.float32([[0,0],[0,1],[1,1],[1,0]])
    xy=np.c_[corners,np.ones(4)]@maps
    mesh['primitives']=[model.geometry(xy,[PANEL]*4,corners,[0,1,2,0,2,3],orig_material)]
    for (knob,radii,site,_),(center_uv,crop_uv) in zip(knobs,mapping):
        name=knob['name']
        index=int(re.search(r'control (\d+)',name).group(1))
        lever=(name.startswith('Pultec') and index in (4,5,6,8,9)) or ('Tube-Tech' in name and index in (3,6,7)) or (radii[0]/radii[1]>1.38)
        r=radii.copy()
        if not lever:
            r[:]=min(radii[0],radii[1])*.99
        else:
            r*=.92
        for other,other_r,other_site,_ in knobs:
            if other is knob:
                continue
            separation=np.linalg.norm((site-other_site)@maps[:2])
            sweep=max(r)+max(other_r)
            if separation<sweep+.001:
                r*=min(1,max(.64,(separation-.001)/sweep))
        lobes=6 if 'Tube-Tech' in name and not lever else 0
        # Left-to-right and top-to-bottom UV axes share the source panel basis.
        model.doc['meshes'][knob['mesh']]['primitives']=[cap(model,r,center_uv,crop_uv,cap_id,lever,0 if keep_hd else lobes,keep_hd)]
        knob.setdefault('extras',{})['photographicControl']=True
    return len(knobs)

def project_driver(product, reference, target, source, mix):
    size=product.size
    a=[]; b=[]
    for (x,y),(u,v) in zip(target,source):
        a.append([x,y,1,0,0,0,-u*x,-u*y]);b.append(u)
        a.append([0,0,0,x,y,1,-v*x,-v*y]);b.append(v)
    p=np.linalg.solve(np.asarray(a), np.asarray(b))
    projected=reference.transform(size,Image.Transform.PERSPECTIVE,p,Image.Resampling.BICUBIC)
    (lx,cy),(cx,ty),(rx,_),(_,by)=target
    yy,xx=np.ogrid[:size[1],:size[0]]
    dist=((xx-cx)/((rx-lx)*.5))**2+((yy-cy)/((by-ty)*.5))**2
    mask=Image.fromarray(np.uint8(np.clip((.74-dist)*6,0,1)*np.clip((dist-.43)*11,0,1)*255*mix))
    return Image.composite(projected,product,mask)

def project_focal(model, reference_path):
    reference=Image.open(reference_path).convert('RGB').resize((1672,941),Image.Resampling.LANCZOS)
    left_id,right_id=[next(i for i,m in enumerate(model.doc['materials']) if name in m['name'])
                      for name in ('Focal Trio11 Be actual baffle','Focal right photographic')]
    original=model.texture(left_id)
    result=project_driver(original,reference,
        [(420,758),(612,567),(804,758),(612,949)],
        [(521,493),(791,255),(994,566),(829,801)],.57)
    result=project_driver(result,reference,
        [(947,805),(1028,724),(1109,805),(1028,886)],
        [(1132,586),(1208,520),(1281,622),(1212,686)],.46)
    right=model.texture(right_id)
    # Copy just the two driver areas onto the mirrored baffle, keeping its printed logo and lamp.
    import PIL.ImageOps
    flipped=PIL.ImageOps.mirror(result)
    mask=Image.new('L',result.size)
    from PIL import ImageDraw
    d=ImageDraw.Draw(mask)
    d.ellipse((1500-779,597,1500-445,919),fill=255)
    d.ellipse((1500-1101,733,1500-955,877),fill=255)
    right=Image.composite(flipped,right,mask.filter(ImageFilter.GaussianBlur(8)))
    for material,image in ((left_id,result),(right_id,right)):
        model.doc['materials'][material]['pbrMetallicRoughness']['baseColorTexture']['index']=model.photograph(image,'Focal · fotografía reproyectada')

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('base',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('reference',type=Path)
    parser.add_argument('--only-controls',action='store_true')
    parser.add_argument('--cinema-hd',action='store_true')
    args=parser.parse_args()
    model=Model(args.base)
    panels=[n for n in model.doc['nodes'] if n['name'].endswith(' original faceplate')]
    count=0
    for face in panels:
        name=face['name'].removesuffix(' original faceplate')
        controls=[n for n in model.doc['nodes'] if n['name'].startswith(name+' control ') and n['name'].endswith('single relief')]
        if controls:
            count+=rebuild_panel(model,face,controls,args.reference.parent,args.cinema_hd)
    if not args.only_controls:
        project_focal(model,args.reference)
    model.compact()
    model.write(args.output)
    print(f'{len(panels)} frontales y {count} controles fotográficos')
if __name__=='__main__':
    main()
