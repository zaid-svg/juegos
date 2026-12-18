"""Mount the supplied hardware photos on component meshes in the live rack."""

import argparse
import io
import math
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

from rebuild_photographic_model import Model, PANEL

# Rectified front crop, then control centers in parameter order. Every point
# is measured in the supplied sheet, so model pivots and print share a basis.
LAYOUT = {
    'Universal Audio Apollo x8': ('*Apollo*',(112,10,1639,177),
        [(480,99),(1239,99),(619,99),(1433,100)]),
    'Solid State Logic Fusion': ('*Fusion*',(72,15,1706,210),
        [(255,115),(366,115),(482,115),(598,115),(1025,115),(1123,115),
         (1065,115),(1172,115),(1234,115),(1280,115),(1344,115),(1390,115),(1481,115)]),
    'Pultec EQP-1A': ('*Pultec*',(16,47,633,260),
        [(175,113),(263,113),(352,113),(439,113),(458,219),(531,220),
         (174,222),(268,220),(368,222),(609,221)]),
    'Universal Audio 1176LN': ('*1176*',(177,11,1575,232),
        [(408,117),(650,117),(842,73),(843,173)]),
    'Tube-Tech CL 1B': ('cl1.png',(16,29,1520,243),
        [(298,139),(444,139),(594,139),(1039,214),(746,139),(891,139),
         (1287,139),(1193,214)]),
    'Chandler Limited TG12413 Zener Limiter': ('*vintage con*',(20,68,694,309),
        [(135,193),(300,266),(310,193),(182,266),(135,266),(223,266),(354,198),
         (434,193),(587,266),(596,193),(477,266),(438,266),(523,266)]),
}

# The middle photographs provide the material and perforation pattern in
# perspective. A quad rectification leaves the lights in their true positions.
COVERS = {
    '*Apollo*': ((112,226),(66,248),(785,245),(695,216)),
    '*Fusion*': ((105,245),(97,270),(733,247),(578,226)),
    '*Pultec*': ((652,123),(657,251),(681,243),(683,108)),
    '*1176*': ((45,288),(81,315),(759,291),(726,272)),
    'cl1.png': ((28,300),(98,331),(709,290),(597,271)),
    '*vintage con*': ((714,98),(715,305),(760,310),(757,80)),
    '*500 y*': ((1491,101),(1464,331),(1522,349),(1525,117)),
}

BANKS = {
    'API Lunchbox 500 Series': [
        ('Maag EQ4',7,0),('SSL 611DYN',6,4),('SSL VHD PRE',4,1),('SSL 611EQ',10,3),
        ('SSL 611DYN',6,4),('SSL 611DYN',6,4),('SSL VHD PRE',4,1),('Neve 1073LB',2,1),
    ],
    'SSL 500 Series': [
        ('Procesador 500',7,4),('Maag EQ4',7,0),('Elysia',7,4),('SSL 611EQ',10,3),
        ('Kush Clariphonic',2,2),('Módulo EQ',4,3),('Módulo dinámico',5,4),('Neve',3,1),
    ],
}

# Dynamic pieces get their own location on each photographed face.
POWER = {
    '*Apollo*': (1483,99,29,57), '*Fusion*': (1662,163,27,43),
    '*Pultec*': (609,221,21,24), '*1176*': (1532,181,30,32),
    'cl1.png': (1413,183,55,77), '*vintage con*': (661,169,25,33),
}
ROCKERS = {
    '*Apollo*': (710,782,773,883), '*Fusion*': (1423,744,1500,856),
    '*Pultec*': (1210,770,1302,875), '*1176*': (1021,747,1103,858),
    'cl1.png': (759,884,849,999), '*vintage con*': (1034,738,1105,849),
    '*500 y*': (1103,942,1156,1000),
}
LAMPS = {'*Pultec*':[(575,217,15,15)],'cl1.png':[(1413,97,22,22)]}
METERS = {
    '*Pultec*': [('pultec',(504,86,591,138),'vu')],
    '*Fusion*': [('fusion',(691,34,876,123),'vu')],
    '*1176*': [('fet',(1155,63,1341,157),'vu')],
    'cl1.png': [('opto',(1003,84,1193,174),'vu')],
    '*vintage con*': [('zener',(188,103,272,211),'gr'),('zener',(478,102,561,210),'gr')],
}
PRINTED_NEEDLES = {
    'fet':((.141,.49),(.351,.991)),
    'fusion':((.163,.632),(.360,1.005)),
    'pultec':((.088,.562),(.332,1.01)),
}
LEGENDS = {
    '*Apollo*': [(1433,131,'DIM')],
    '*Fusion*': [(1025,151,'FREQ'),(1065,151,'GAIN'),(1123,151,'FREQ'),(1172,151,'GAIN'),
                 (1234,151,'THRESH'),(1280,151,'X-OVER'),(1344,151,'SPACE'),(1390,151,'WIDTH')],
    'cl1.png': [(1040,202,'METER'),(1189,202,'SIDECHAIN')],
    '*vintage con*': [(182,290,'SC'),(477,290,'SC')],
}


def material_for(model, image, name, metal=.25, rough=.55):
    stream = io.BytesIO()
    image.convert('RGB').save(stream,'JPEG',quality=92,subsampling=0)
    image_id = model.add('images',{'name':name,'mimeType':'image/jpeg','bufferView':model.view(stream.getvalue())})
    texture = model.add('textures',{'source':image_id,'name':name})
    return model.add('materials',{'name':name,'pbrMetallicRoughness':{
        'baseColorTexture':{'index':texture},'metallicFactor':metal,'roughnessFactor':rough}})


def seal_hole(image, x, y, radius, feather=.23):
    """Remove a photographed hole or cap now represented by a real object."""
    x,y,radius = map(round,(x,y,radius))
    box = (x-radius,y-radius,x+radius+1,y+radius+1)
    old = np.asarray(image.crop(box),dtype=np.float32)
    yy,xx = np.mgrid[-radius:radius+1,-radius:radius+1]
    distance = np.hypot(xx,yy)/radius
    ring = old[(distance>.83)&(distance<1.2)]
    fill = np.median(ring,axis=0)
    amount = np.clip((1-distance)/feather,0,1)[...,None]
    image.paste(Image.fromarray(np.uint8(old*(1-amount)+fill*amount)),(box[0],box[1]))


def point_uv(point, crop):
    x,y = point
    l,t,r,b = crop
    return [(x-l)/(r-l),(y-t)/(b-t)]


def rectangular_uv(rect,crop):
    return point_uv(rect[:2],crop)+point_uv(rect[2:],crop)


def meter_card(image, layout):
    if layout not in PRINTED_NEEDLES:
        return image
    pixels=np.asarray(image,dtype=np.float32).copy()
    h,w=pixels.shape[:2]
    a,b=[np.array(p)*[w,h] for p in PRINTED_NEEDLES[layout]]
    direction=b-a
    length=np.linalg.norm(direction)
    tangent=direction/length
    normal=np.array([-tangent[1],tangent[0]])
    band=max(2.3,h*.036)
    ys,xs=np.mgrid[:h,:w]
    rel=np.stack((xs,ys),axis=-1)-a
    along=rel@tangent
    offset=rel@normal
    target=(along>=1)&(along<=length+3)&(np.abs(offset)<band)
    at=np.argwhere(target)
    raw=pixels.copy()
    for y,x in at:
        center=np.array([x,y])-normal*offset[y,x]
        xy=np.round(center+np.array([-1.45,1.45])[:,None]*band*normal).astype(int)
        xy=np.clip(xy,[0,0],[w-1,h-1])
        left,right=raw[xy[:,1],xy[:,0]]
        level=(offset[y,x]/band+1)*.5
        colour=left*(1-level)+right*level
        alpha=float(np.clip((band-abs(offset[y,x]))/(band*.4),0,1))
        pixels[y,x]=raw[y,x]*(1-alpha)+colour*alpha
    return Image.fromarray(np.uint8(np.clip(pixels,0,255)))


def section(model, panel):
    mesh = model.doc['meshes'][panel['mesh']]
    primitive = mesh['primitives'][0]
    uv = model.values(primitive['attributes']['TEXCOORD_0'])
    xy = model.values(primitive['attributes']['POSITION'])
    return mesh,np.linalg.lstsq(np.c_[uv,np.ones(len(uv))],xy,rcond=None)[0]


def shell(model, chassis, source, pattern, depth):
    mesh = model.doc['meshes'][chassis['mesh']]
    prim=mesh['primitives'][0]
    points=model.values(prim['attributes']['POSITION'])
    lo,hi=points.min(axis=0),points.max(axis=0)
    lo[0]*=.98
    hi[0]*=.98
    lo[2]=-depth
    if pattern=='cl1.png':
        lo[1]*=.67
        hi[1]*=.67
    cover=source.transform((512,128),Image.Transform.QUAD,
        tuple(v for point in COVERS[pattern] for v in point),Image.Resampling.BICUBIC)
    if pattern in ('*Pultec*','*vintage con*'):
        cover=cover.rotate(90,expand=True).resize((512,128))
    side=cover.resize((256,96)).filter(ImageFilter.GaussianBlur(.65))
    back=Image.new('RGB',(512,110),('#292929' if pattern=='*500 y*' else '#68625a'))
    pixels=np.asarray(back,dtype=np.float32).copy()
    pixels+=np.random.default_rng(9).normal(0,2.25,(110,512,1))
    back=Image.fromarray(np.uint8(np.clip(pixels,0,255)))
    d=ImageDraw.Draw(back)
    for x in (18,493):
        for y in (12,96):
            d.ellipse((x-4,y-4,x+4,y+4),fill='#33343a',outline='#96948b')
    for x in range(175,269,8):
        d.rounded_rectangle((x,19,x+4,31),radius=2,fill='#292a2c')
    materials=[material_for(model,im,chassis['name']+suffix) for im,suffix in
        ((cover,' · tapa'),(side,' · laterales'),(back,' · trasera'))]
    lx,ly,lz=lo
    hx,hy,hz=hi
    faces=[
        ([(lx,hy,hz),(hx,hy,hz),(hx,hy,lz),(lx,hy,lz)],(0,1,0),0),
        ([(lx,ly,lz),(hx,ly,lz),(hx,ly,hz),(lx,ly,hz)],(0,-1,0),1),
        ([(lx,hy,lz),(lx,hy,hz),(lx,ly,hz),(lx,ly,lz)],(-1,0,0),1),
        ([(hx,hy,hz),(hx,hy,lz),(hx,ly,lz),(hx,ly,hz)],(1,0,0),1),
        ([(hx,hy,lz),(lx,hy,lz),(lx,ly,lz),(hx,ly,lz)],(0,0,-1),2),
    ]
    # Use the stated outward normal to keep every side visible from outside.
    mesh['primitives']=[]
    for pts,n,index in faces:
        cross=np.cross(np.subtract(pts[1],pts[0]),np.subtract(pts[2],pts[0]))
        order=[0,1,2,0,2,3] if np.dot(cross,n)>0 else [0,2,1,0,3,2]
        mesh['primitives'].append(model.geometry(pts,[n]*4,[(0,0),(1,0),(1,1),(0,1)],order,materials[index]))
    if pattern=='cl1.png':
        # The XLR socket and sidechain jack faces are the isolated components
        # from the sheet. Their housings project out of the angled rack case.
        parts=[((392,891,506,997),-.185,.030),((32,901,121,989),-.094,.022)]
        for rect,x,size in parts:
            mat=material_for(model,source.crop(rect),chassis['name']+' · conector',.35,.47)
            z=lz-.007
            face=[(x+size/2,size/2,z),(x-size/2,size/2,z),(x-size/2,-size/2,z),(x+size/2,-size/2,z)]
            mesh['primitives'].append(model.geometry(face,[(0,0,-1)]*4,
                [(0,0),(1,0),(1,1),(0,1)],[0,2,1,0,3,2],mat))
    chassis.setdefault('extras',{})['rearDepth']=depth


def bank_front(photo, modules):
    image=Image.new('RGB',(1250,320),'#1b1b1d')
    draw=ImageDraw.Draw(image)
    font=ImageFont.load_default(size=12)
    strips=[(30,426,96,695),(129,426,195,695),(224,426,290,695),
            (324,426,392,695),(419,426,496,695)]
    positions, module_switches, module_lamps = [], [], []
    for slot,(label,count,template) in enumerate(modules):
        x=30+slot*135
        strip=photo.crop(strips[template]).resize((132,302),Image.Resampling.LANCZOS)
        # Keep the photographed paint, edges, screws and lower legends.
        for sx,sy in ((65,92),(65,126),(65,161),(65,197),(65,233),(65,265)):
            seal_hole(strip,sx,sy,15)
        image.paste(strip,(x,8))
        draw.rounded_rectangle((x+13,22,x+118,44),radius=3,fill='#13161c')
        draw.text((x+65,33),label,font=font,anchor='mm',fill='#f0ece0')
        columns=2 if count>=7 else 1
        rows=math.ceil(count/columns)
        for k in range(count):
            xx=x+(39+k%2*53 if columns==2 else 66)
            yy=87+(k//columns)*(170/max(1,rows-1))
            positions.append((xx/1250,yy/320))
        module_switches.append((x+66)/1250)
        draw.ellipse((x+43,284,x+51,292),fill='#abdf66',outline='#354431')
        module_lamps.append([(x+47)/1250,.9,.006,.027,slot+1])
        draw.line((x+133,7,x+133,311),fill='#09090a',width=2)
    power=photo.crop((415,58,505,358)).resize((112,300),Image.Resampling.LANCZOS)
    seal_hole(power,43,237,26)
    image.paste(power,(1115,9))
    return image,positions,{'power':[.927,.766,.019], 'moduleSwitches':module_switches,
        'lamps':[[.927,.56,.014,.034],[.927,.64,.014,.034],*module_lamps]}


def rebuild(model, references, assets):
    sources={pattern:Image.open(next(references.glob(pattern))).convert('RGB') for pattern in COVERS}
    nodes={n['name']:n for n in model.doc['nodes']}
    for name in [*LAYOUT,*BANKS]:
        panel=nodes[name+' original faceplate']
        body=nodes[name+' solid steel chassis']
        mesh,basis=section(model,panel)
        if name in BANKS:
            pattern='*500 y*'
            image,positions,detail=bank_front(sources[pattern],BANKS[name])
        else:
            pattern,crop,points=LAYOUT[name]
            l,t,r,b=crop
            source=sources[pattern]
            image=source.crop(crop)
            positions=[point_uv(pt,crop) for pt in points]
            for x,y in points:
                is_apollo_ring=pattern=='*Apollo*' and x in (480,619,1239)
                seal_hole(image,x-l,y-t,60 if is_apollo_ring else round((r-l)*.013),
                          .11 if is_apollo_ring else .23)
            draw=ImageDraw.Draw(image)
            if pattern=='*Apollo*':
                draw.rectangle((891-l,53-t,1021-l,154-t),fill=(15,17,16))
            if pattern=='*Fusion*':
                for x in (934,969):
                    draw.rectangle((x-1-l,66-t,x+13-l,180-t),fill=(12,15,13))
                # This strip carries the individual labels for the extra
                # controls. Reuse adjacent brushed metal without overprinting.
                for x in range(1009-l,1414-l):
                    column=image.crop((x,173-t,x+1,189-t)).resize((1,30))
                    image.paste(column,(x,137-t))
            x,y,w,h=POWER[pattern]
            seal_hole(image,x-l,y-t,max(w,h)*.54)
            detail={'power':[*point_uv((x,y),crop),w/(r-l)]}
            detail['lamps']=[[*point_uv((x,y),crop),rx/(r-l),ry/(b-t)]
                             for x,y,rx,ry in LAMPS.get(pattern,[])]
            detail['meters']=[]
            for i,(asset,rect,kind) in enumerate(METERS.get(pattern,[])):
                label=asset+str(i+1) if i else asset
                meter_card(source.crop(rect),label).save(assets/'meters'/f'{label}.webp',quality=94)
                detail['meters'].append([label,*rectangular_uv(rect,crop),kind])
            font=ImageFont.load_default(size=11 if pattern=='*Fusion*' else max(8,round((r-l)*.0095)))
            for x,y,label in LEGENDS.get(pattern,[]):
                draw.text((x-l,y-t),label,font=font,anchor='mm',fill='#ece8da',stroke_width=1,stroke_fill='#292827')
            if pattern=='*1176*':
                detail['buttons']=[['ratio',*point_uv((986,78+i*37),crop),value] for i,value in enumerate((20,12,8,4))]
                detail['buttons'] += [['meter',*point_uv((1402,76+i*37),crop),value] for i,value in enumerate((0,1,3))]
        rocker_name='rocker-'+pattern.replace('*','').replace('.png','').replace(' ','-').lower()
        sources[pattern].crop(ROCKERS[pattern]).save(assets/'meters'/f'{rocker_name}.webp',quality=94)
        detail['powerFace']=rocker_name
        primitive=mesh['primitives'][0]
        primitive['material']=material_for(model,image,name+' · frontal del despiece',.12,.51)
        panel.setdefault('extras',{})['hardware']=detail
        if pattern=='cl1.png':
            from rebuild_photographic_model import UP
            center=np.array([.5,.5,1])@basis
            pos=model.values(primitive['attributes']['POSITION'])
            corrected=pos-.37*((pos-center)@UP)[:,None]*UP
            primitive['attributes']['POSITION']=model.accessor(corrected,3)
            mesh,basis=section(model,panel)
            # A recessed blank covers the existing opening around the shorter face.
            blank=model.add('materials',{'name':'CL 1B · relleno negro de rack',
                'pbrMetallicRoughness':{'baseColorFactor':[.019,.020,.022,1],'roughnessFactor':.76}})
            back=pos-PANEL*.005
            mesh['primitives'].append(model.geometry(back,[PANEL]*4,
                model.values(primitive['attributes']['TEXCOORD_0']),[0,1,2,0,2,3],blank))
            # The backdrop belongs to a separate node so controls and meter UVs
            # continue to follow the dimensions of the real blue face.
            rear=model.add('meshes',{'primitives':[mesh['primitives'].pop()]})
            extra=model.add('nodes',{'name':'Relleno del rack · CL 1B','mesh':rear})
            scene=model.doc['scenes'][model.doc.get('scene',0)]
            scene['nodes'].append(extra)
        shell(model,body,sources[pattern],pattern,.126 if name in BANKS else .177)
        controls=sorted((n for n in nodes.values() if n['name'].startswith(name+' control ') and
             n['name'].endswith('single relief')),key=lambda n:int(re.search(r'control (\d+)',n['name'])[1]))
        assert len(controls)==len(positions),(name,len(controls),len(positions))
        for idx,(control,uv) in enumerate(zip(controls,positions)):
            lift=.003
            center=np.array([*uv,1])@basis+PANEL*lift
            control['translation']=center.tolist()
            factor=.79 if name in BANKS else .81 if name.startswith('Chandler') else .85
            if name.startswith('Tube-Tech') and idx in (3,7):
                factor=.57
            if name.startswith('Pultec') and idx==9:
                control.setdefault('extras',{})['hiddenByHardware']=True
            if 'scale' in control:
                control['scale']=[round(s*factor,8) for s in control['scale']]
    primitives=[p for mesh in model.doc['meshes'] for p in mesh['primitives']]
    used=sorted({p['material'] for p in primitives})
    model.doc['materials']=[model.doc['materials'][i] for i in used]
    remap={old:new for new,old in enumerate(used)}
    for p in primitives:
        p['material']=remap[p['material']]
    model.compact()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    for name in ('base','references','output'):
        parser.add_argument(name,type=Path)
    parser.add_argument('--assets',type=Path)
    args=parser.parse_args()
    model=Model(args.base)
    rebuild(model,args.references,args.assets or args.output.parent)
    model.write(args.output)
    print('Ocho frontales con chasis y mandos alineados sobre los despieces')
