"""Apply the Apollo product photograph to the existing optimized studio GLB."""
import copy
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from replace_rack_hardware import material_for, point_uv, section, seal_hole, rectangular_uv
from rebuild_photographic_model import Model, PANEL

model = Model(Path(sys.argv[1]))
doc = model.doc
scene = doc['scenes'][doc.get('scene', 0)]['nodes']
nodes = {n['name']: (i, n) for i, n in enumerate(doc['nodes'])}
apollo = 'Universal Audio Apollo x8'
_, panel = nodes[apollo + ' original faceplate']
mesh, basis = section(model, panel)
crop = (12, 185, 690, 247)
photo = Image.open(Path(__file__).resolve().parents[1] /
                   'references/despieces/x8_x700.jpg').convert('RGB')
front = photo.crop(crop)
draw = ImageDraw.Draw(front)
for x in (205,526):
    draw.ellipse((x-35,8,x+11,54),fill='#242323')
# The product photo is oblique: the silver cap is to the right of
# the mounting axis. Use the corresponding jack center as the axis.
hp_axes=(571,598)
for x in hp_axes:
    for yy in range(7,35):
        fade=min(1,(yy-7)/3,(34-yy)/5)
        for xx in range(x-22,x+2):
            edge=min(1,(xx-(x-22))/3,(x+1-xx)/3)
            amount=max(0,fade*edge)
            a=np.array(front.getpixel((x-22,yy)))
            b=np.array(front.getpixel((x+2,yy)))
            mix=a+(b-a)*(xx-(x-22))/24
            old=np.array(front.getpixel((xx,yy)))
            front.putpixel((xx,yy),tuple(np.uint8(old*(1-amount)+mix*amount)))
for x in [*range(305, 388, 10), 447, 456]:
    draw.rectangle((x-15, 13, x-9, 54), fill='#151914')
mesh['primitives'][0]['material'] = material_for(
    model, front.resize((1356, 124), Image.Resampling.LANCZOS), apollo + ' · frontal x8', .12, .51)
detail = panel['extras']['hardware']
detail['power'] = [*point_uv((633, 216), crop), 13/678]
def button(param, x, y, width=10, height=10, value=None):
    return [param, *point_uv((x, y), crop), value, width/678, height/62, True]
detail['buttons'] = [
    button('input', 242, 198), button('phantom', 242, 215),
    button('pad', 242, 233), button('meter', 488, 199),
    button('linked', 260, 233), button('polarity', 260, 215),
    button('channel', 260, 198), button('alt', 488, 216),
    button('dim', 488, 233),
    button('listen', hp_axes[0], 229, 12, 12, 1),
    button('listen', hp_axes[1], 229, 12, 12, 2),
]
def place(node, uv, factor=1):
    node['translation'] = (np.array([*uv, 1]) @ basis + PANEL * .003).tolist()
    node['scale'] = [s * factor for s in node.get('scale',[1,1,1])]

# The large orange and green dials have fixed rings. Both headphone caps
# share one small rotor mesh and have their own physical pivot.
for idx, (x, y, factor) in enumerate(((205, 216, .88), (526, 216, .88),
                                      (hp_axes[0], 201, 1), (hp_axes[1], 201, 1))):
    label = f'{apollo} control {idx:02} single relief'
    _, node = nodes[label]
    uv = point_uv((x, y), crop)
    place(node, uv, factor)
    fixed = nodes.get(label + ' stationary bezel')
    if fixed:
        if idx >= 2:
            if fixed[0] in scene:
                scene.remove(fixed[0])
        else:
            place(fixed[1], uv, factor)
nodes[apollo + ' control 02 single relief'][1].update({
    key: copy.deepcopy(nodes[apollo + ' control 03 single relief'][1][key])
    for key in ('mesh', 'scale', 'extras')
})
for idx in (2,3):
    # Millimetre model supplied in APOLLO_headphone.glb, 13.65 mm diameter.
    nodes[f'{apollo} control {idx:02} single relief'][1]['scale']=[1,1,1]
fusion = 'Solid State Logic Fusion'
_, ssl = nodes[fusion + ' original faceplate']
_, basis = section(model, ssl)
ssl_crop = (169, 866, 3358, 1447)
photo = Image.open(Path(__file__).resolve().parents[1] /
                   'references/despieces/ssl-fusion-product.jpg').convert('RGB')
front = photo.crop(ssl_crop)
left, top, right, bottom = ssl_crop
knobs = [(498,1155,77),(740,1155,55),(958,1152,55),(1143,1153,55),
         (1428,1041,55),(1625,1041,55),(1364,1252,55),(1692,1252,55),
         (1911,1152,55),(2093,1152,55),(2311,1152,55),(2501,1152,55),(2713,1150,77)]
for idx, (x,y,radius) in enumerate(knobs):
    seal_hole(front,x-left,y-top,radius,.04)
    _, node = nodes[f'{fusion} control {idx:02} single relief']
    place(node, point_uv((x,y), ssl_crop), 1.03 if idx in (0,12) else .98)
draw = ImageDraw.Draw(front)
for x in (2985, 3040):
    for y in range(938,1230,21):
        draw.rectangle((x-left-14,y-top-5,x-left+14,y-top+5),fill='#151514')
mesh, _ = section(model, ssl)
mesh['primitives'][0]['material']=material_for(model,
    front.resize((2126,387), Image.Resampling.LANCZOS), fusion+' · frontal comercial', .12,.51)
detail = ssl['extras']['hardware']
detail.pop('power',None)
detail['meters']=[]
detail['buttons'] = [
    [param, *point_uv((x,1326),ssl_crop), None, .029, .156, True]
    for param,x in [('driveIn',1053),('eqIn',1527),('hfIn',2001),('imageIn',2403),
                    ('transformer',2590),('insert',2707),('preEq',2827),('bypass',3014)]
]
zener = 'Chandler Limited TG12413 Zener Limiter'
_, face = nodes[zener + ' original faceplate']
mesh, basis = section(model, face)
crop = (1,18,1023,296)
photo = Image.open(Path(__file__).resolve().parents[1] /
                   'references/despieces/tg12413-product.jpg').convert('RGB')
front = photo.crop(crop)
positions = [(160,159),(160,245),(237,246),(320,246),(400,159),(400,246),
             (509,245),(618,159),(618,245),(702,246),(785,246),(861,159),(861,246)]
pixels=np.asarray(front,dtype=np.float32)
yy,xx=np.indices(pixels.shape[:2])
mask=np.zeros(xx.shape,dtype=bool)
for idx,(x,y) in enumerate(positions):
    # Include the photographed handle, its contact shadow and the offset
    # grey halo. Protect the gold scales beneath the replacement mesh.
    dx=xx-(x-1)
    dy=yy-(y-18)
    footprint=(dx/27)**2+(dy/32)**2<1
    if idx in (2,3,4,5,6,9,10,11,12):
        footprint|=((dx-8)/30)**2+((dy-17)/20)**2<1
    mask|=footprint
red,green,blue=pixels.transpose(2,0,1)
print_ink=(red>123)&(green>86)&(red>blue+30)&(green>blue+15)
mask&=~print_ink
# Inpaint the photographed shadow without changing any GLB rotor.
# The surrounding anodized panel provides both tone and grain.
value=pixels.copy()
value[mask]=np.median(pixels[~mask],axis=0)
for _ in range(200):
    neighbors=(np.roll(value,1,0)+np.roll(value,-1,0)+np.roll(value,1,1)+np.roll(value,-1,1))*.25
    value[mask]=neighbors[mask]
front=Image.fromarray(np.uint8(np.clip(value,0,255)))
for idx, (x,y) in enumerate(positions):
    _, node = nodes[f'{zener} control {idx:02} single relief']
    place(node, point_uv((x,y),crop))
    # TG12413_red/blue use metres in the ZIP. Keep their original depth
    # and profile; only the sidechain selectors are slightly smaller.
    physical_scale=.91 if idx in (3,10) else 1.05 if idx in (0,1,7,8) else 1
    node['scale']=[physical_scale]*3
detail = face['extras']['hardware']
detail['power']=[*point_uv((510,53),crop),.027]
detail['buttons']=[
    [param,*point_uv((x,y),crop),None,width/1022,height/278,True]
    for param,x,y,width,height in [
        ('inLeft',488,159,25,25),('inRight',532,159,25,25),
        ('gainHighL',160,85,15,22),('gainHighR',618,85,15,22),
        ('thdL',400,85,15,22),('thdR',861,85,15,22)]]
draw = ImageDraw.Draw(front)
draw.rounded_rectangle((496,22,521,47),radius=3,fill='#292720')
detail['meters'] = [
    [name,*rectangular_uv(rect,crop),'gr']
    for name,rect in [('zener',(229,51,327,153)),('zener2',(688,51,789,153))]
]
mesh['primitives'][0]['material'] = material_for(model,front,zener+' · frontal comercial',.12,.51)

# Positions within each series 500 strip, in logical control order.
# Use a staggered Maag row and paired SSL rows, leaving names at the
# top and the original status indicator at the bottom.
single=lambda count: [(0, (i+.22)/(count-.56)) for i in range(count)]
# The EQ4 in the rack reference has seven staggered controls, including
# its lower black pair. Keep each cap on its own horizontal level.
maag=[(-.04,.02),(-.19,.155),(.15,.29),(-.18,.425),(.10,.56),(-.19,.695),(.06,.83)]
dyn=[(dx,dy) for dy in (.30,.53,.76) for dx in (-.23,.19)]
pre=[(-.23,.14),(.18,.29),(-.23,.48),(.17,.74)]
eq=[(dx,.07+row*.20) for row in range(5) for dx in (-.23,.19)]
pair=[(0,.22),(.05,.56)]
layouts={
    'API Lunchbox 500 Series':[maag,dyn,pre,eq,dyn,dyn,pre,pair],
    'SSL 500 Series':[single(7),maag,single(7),eq,pair,single(4),single(5),single(3)],
}
legend=ImageFont.load_default(size=12)
for family,strips in layouts.items():
    _,face=nodes[family+' original faceplate']
    mesh,basis=section(model,face)
    primitive=mesh['primitives'][0]
    front=model.texture(primitive['material'])
    draw=ImageDraw.Draw(front)
    nodes_by_number=sorted((node for _,node in nodes.values()
                           if node['name'].startswith(family+' control ')),
                           key=lambda node:node['name'])
    assert len(nodes_by_number)==sum(map(len,strips))
    i=0
    for slot,points in enumerate(strips):
        left=30+slot*135
        # The teardown template includes holes and labels from a different
        # module. Keep the photographed borders and meter on dynamic strips,
        # then print legends for the controls installed in this simulator.
        first=112 if points is dyn else 45
        metal=np.asarray(front.crop((left+6,first,left+10,277))).copy()
        for y in range(first,277):
            color=tuple(np.uint8(np.median(metal[y-first],axis=0)))
            draw.line((left+7,y,left+124,y),fill=color)
        for j,(dx,dy) in enumerate(points):
            x=96+135*(slot+dx)
            y=65+207*dy
            place(nodes_by_number[i],(x/1250,y/320),.88 if len(points)>=6 else .95)
            label=('GAIN','FREQ','LEVEL','RATIO','COLOR')[j%5]
            if points is maag:
                draw.text((x+22,y),label,font=legend,anchor='lm',fill='#eae6da')
            elif all(abs(off)<.06 for off,_ in points):
                draw.text((x+24,y),label,font=legend,anchor='lm',fill='#eae6da')
            else:
                draw.text((x,y+16),label,font=legend,anchor='mt',fill='#eae6da')
            i+=1
    primitive['material']=material_for(model,front,family+' · leyendas del rack',.12,.51)
model.compact()
model.write(Path(sys.argv[2]))

