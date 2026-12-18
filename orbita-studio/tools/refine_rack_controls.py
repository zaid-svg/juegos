"""Apply the Apollo product photograph to the existing optimized studio GLB."""
import copy
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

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
for x, y, radius in ((205, 216, 23), (526, 216, 23), (573, 199, 8), (600, 199, 8)):
    draw.ellipse((x-12-radius, y-185-radius, x-12+radius, y-185+radius), fill='#242323')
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
    button('dim', 488, 233), button('mute', 526, 216, 12, 12),
    button('listen', 572, 229, 14, 14, 1), button('listen', 608, 229, 14, 14, 2),
]
def place(node, uv, factor=1):
    node['translation'] = (np.array([*uv, 1]) @ basis + PANEL * .003).tolist()
    node['scale'] = [s * factor for s in node.get('scale',[1,1,1])]

# The large orange and green dials have fixed rings. Both headphone caps
# share one small rotor mesh and have their own physical pivot.
for idx, (x, y, factor) in enumerate(((205, 216, .88), (526, 216, .88),
                                      (573, 199, 1), (600, 199, 1))):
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
for idx, (x,y) in enumerate(positions):
    seal_hole(front,x-1,y-18,34 if idx in (0,1,7,8) else 32,.10)
    _, node = nodes[f'{zener} control {idx:02} single relief']
    place(node, point_uv((x,y),crop),.96)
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

# Center each right-rack module switch below its own controls; keep the
# paired columns symmetric and stagger large rotary caps away from switches.
for family in ('API Lunchbox 500 Series', 'SSL 500 Series'):
    _, face = nodes[family + ' original faceplate']
    _, basis = section(model, face)
    for _, node in nodes.values():
        if not node['name'].startswith(family + ' control '):
            continue
        u, v, _ = np.linalg.solve(basis.T, np.array(node['translation']) - PANEL*.003)
        slot = min(7, max(0, round((u*1250-96)/135)))
        center = (96+slot*135)/1250
        place(node, (center + (u-center)*.78, v), .91)
model.compact()
model.write(Path(sys.argv[2]))

