"""Rebuild the rack controls from the frontal and side views of the supplied teardowns."""
from pathlib import Path
import argparse
import math
import re

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from rebuild_photographic_model import Model, PANEL, UP

CELL = 128
COLS = 8
TAU = math.tau

# Frontal center and inner-face radius, in source pixels. The side views set
# the depth and grip profile below. The surrounding photo background is excluded.
SURFACES = {
    'apollo': ('*Apollo*', (128, 495, 54), 'ribbed', (.9, .93, 1), 'line'),
    'apollo-small': ('*Apollo*', (980, 485, 41), 'ribbed', (.9, .93, 1), 'dot'),
    '1176': ('*1176*', (144, 585, 55), 'ribbed', (1, .96, .94), 'line'),
    '1176-small': ('*1176*', (1019, 582, 39), 'ribbed', (1, .96, .94), 'dot'),
    'pultec': ('*Pultec*', (138, 385, 43), 'scalloped', (1, 1, 1), 'rim'),
    'pultec-selector': ('*Pultec*', (136, 558, 18), 'pointer', (1, 1, 1), 'line'),
    'pultec-power': ('*Pultec*', (136, 692, 36), 'ribbed', (1, 1, 1), 'rim'),
    'cl1b': ('cl1.png', (111, 583, 39), 'scalloped', (1, 1, 1), 'line'),
    'cl1b-select': ('cl1.png', (94, 786, 19), 'pointer', (1, 1, 1), 'line'),
    'zener-red': ('*vintage con*', (111, 438, 24), 'wing', (1, 1, 1), 'line'),
    'zener-blue': ('*vintage con*', (1017, 438, 23), 'wing', (1, 1, 1), 'line'),
    '500-blue': ('*500 y*', (53, 773, 22), 'ribbed', (1, 1, 1), 'line'),
    '500-yellow': ('*500 y*', (137, 773, 22), 'ribbed', (1, 1, 1), 'line'),
    '500-orange': ('*500 y*', (217, 773, 21), 'ribbed', (1, 1, 1), 'line'),
    '500-green': ('*500 y*', (299, 773, 20), 'ribbed', (1, 1, 1), 'line'),
    '500-red': ('*500 y*', (378, 773, 21), 'ribbed', (1, 1, 1), 'line'),
    '500-metal': ('*500 y*', (476, 771, 20), 'ribbed', (1, 1, 1), 'dot'),
    '500-neve': ('*500 y*', (654, 772, 27), 'scalloped', (1, 1, 1), 'line'),
    '500-kush': ('*500 y*', (757, 778, 22), 'pointer', (1, 1, 1), 'line'),
    '500-black': ('*500 y*', (940, 771, 23), 'ribbed', (1, 1, 1), 'line'),
}
for index, color in enumerate(('black', 'green', 'purple', 'pink', 'orange', 'blue')):
    SURFACES['fusion-'+color] = ('*Fusion*', (87+144*index, 480, 37), 'aluminum', (1, 1, 1), 'line')

FAMILIES = {
    'Universal Audio Apollo x8': ['apollo']*2+['apollo-small']*2,
    'Solid State Logic Fusion': ['fusion-'+c for c in
        ('black','black','green','green','purple','pink','purple','pink','orange','orange','blue','blue','black')],
    'Pultec EQP-1A': ['pultec']*4+['pultec-selector',None,'pultec-selector','pultec','pultec-selector','pultec-power'],
    'Universal Audio 1176LN': ['1176']*2+['1176-small']*2,
    'Tube-Tech CL 1B': ['cl1b']*3+['cl1b-select']+['cl1b']*2+['cl1b-select']*2,
    'Chandler Limited TG12413 Zener Limiter': ['zener-red','zener-blue','zener-blue','zener-blue','zener-red','zener-blue',None]
        +['zener-red','zener-blue','zener-blue','zener-blue','zener-red','zener-blue'],
}
UPPER = [
    ('blue yellow orange red green blue black',7),
    ('metal metal metal green metal green',6), ('black red black black',4),
    ('red green green blue blue orange blue orange metal metal',10),
    ('metal metal metal green metal green',6), ('metal metal metal green metal green',6),
    ('black red black black',4), ('neve metal',2),
]
LOWER = [
    ('black black black black black black black',7), ('blue yellow orange red green blue black',7),
    ('metal black black black black black metal',7),
    ('red green green blue blue orange blue orange metal metal',10),
    ('kush kush',2), ('metal metal metal metal',4), ('red red red red red',5), ('metal metal metal',3),
]
for name, bank in (('API Lunchbox 500 Series', UPPER), ('SSL 500 Series', LOWER)):
    assert all(len(colors.split()) == length for colors, length in bank)
    FAMILIES[name] = ['500-'+c for colors, _ in bank for c in colors.split()]


def atlas(reference):
    rows = math.ceil(len(SURFACES)/COLS)
    texture = Image.new('RGB', (CELL*COLS, CELL*rows))
    locations = {}
    photos = {}
    for i, (key, (pattern, (x,y,r), shape, tint, marker)) in enumerate(SURFACES.items()):
        if pattern not in photos:
            photos[pattern] = Image.open(next(reference.glob(pattern))).convert('RGB')
        src = photos[pattern].crop((x-r,y-r,x+r,y+r))
        # Suppress directional lighting baked into the crop while retaining grain.
        pixels = np.asarray(src, dtype=np.float32)
        smooth = np.asarray(src.filter(ImageFilter.GaussianBlur(r*.19)), dtype=np.float32)
        median = np.median(pixels[r//2:3*r//2,r//2:3*r//2], axis=(0,1))
        local = pixels-smooth
        strength = .63 if key.startswith(('apollo','1176','500-metal')) else .30
        base = np.clip((median + (smooth-median)*strength + local*.72)*tint, 0, 255)
        if key.startswith(('pultec','cl1b')) or key in ('500-black','fusion-black'):
            base *= .66
        face = Image.fromarray(base.astype(np.uint8)).resize((96,96), Image.Resampling.LANCZOS)
        draw = ImageDraw.Draw(face)
        if marker == 'line':
            draw.rounded_rectangle((46, 3, 49, 27 if shape == 'pointer' else 20), radius=1, fill=(214,212,200))
        elif marker == 'dot':
            draw.ellipse((44, 7, 51, 14), fill=(29,27,25), outline=(89,88,82))
        elif marker == 'rim':
            draw.rounded_rectangle((46, 2, 49, 11), radius=1, fill=(173,167,156))
        left, top = i%COLS*CELL, i//COLS*CELL
        texture.paste(face, (left+16,top+7))
        if shape == 'aluminum':
            skirt = (128,128,122)
        elif shape == 'wing':
            skirt = tuple(np.clip(median*.79, 0, 255).astype(int))
        elif key == '500-kush':
            skirt = (137,116,84)
        elif shape in ('scalloped','pointer'):
            skirt = tuple(np.clip(median*.89+15, 0, 255).astype(int))
        else:
            skirt = (34,33,30)
        draw = ImageDraw.Draw(texture)
        draw.rectangle((left,top+105,left+127,top+127), fill=skirt)
        draw.rectangle((left,top+105,left+127,top+110), fill=tuple(int(v*.58) for v in skirt))
        locations[key] = (left,top)
    return texture,locations


# These two photographs retain visibly lit rims outside the earlier inpainting
# masks. Coordinates use the 930-pixel-wide reference used for inspection.
PAINT_REGIONS = {
    'Pultec EQP-1A': [(267,67,56,51),(385,67,56,51),(541,67,56,51),(660,67,56,51),
        (777,72,44,37),(328,195,46,43),(468,192,55,48),(602,194,53,28),(794,199,35,33)],
    'Tube-Tech CL 1B': [(210,67,35,37),(346,67,35,37),(480,65,36,37),
        (617,69,22,28),(209,190,37,38),(347,190,37,37),(477,188,27,32),(615,188,29,32)],
}


def clean_faceplate(model, panel, regions, title):
    primitive = model.doc['meshes'][panel['mesh']]['primitives'][0]
    material = primitive['material']
    source = model.texture(material)
    pixels = np.asarray(source,dtype=np.float32).copy()
    scale = source.width/930
    numeric_scales = []
    is_pultec = title.startswith('Pultec')
    if is_pultec:
        # One continuous surface avoids a separate paint halo per control.
        left,right,top,bottom = (round(v*scale) for v in (198,726,19,123))
        xs = np.linspace(0,1,right-left)
        ys = np.linspace(0,1,bottom-top)
        border = max(1,round(5*scale))
        left_paint = np.median(pixels[top:bottom,left-border:left],axis=(0,1))
        right_paint = np.median(pixels[top:bottom,right:right+border],axis=(0,1))
        paint = (1-xs[:,None])*left_paint+xs[:,None]*right_paint
        horizontal = np.clip(np.minimum(xs,1-xs)*34,0,1)
        vertical = np.clip(np.minimum(ys,1-ys)*9,0,1)
        weight = vertical[:,None]*horizontal
        grain = np.random.default_rng(87).normal(0,.85,weight.shape)
        crop = pixels[top:bottom,left:right]
        crop[:] = crop*(1-weight[...,None])+(paint[None,:,:]+grain[...,None])*weight[...,None]
    for index,(cx,cy,rx,ry) in enumerate(regions):
        x,y,rx,ry = (v*scale for v in (cx,cy,rx,ry))
        if is_pultec and index<4:
            numeric_scales.append((x,y,False))
            continue
        left,right = max(0,int(x-rx-4)),min(source.width,math.ceil(x+rx+4))
        top,bottom = max(0,int(y-ry-4)),min(source.height,math.ceil(y+ry+4))
        ys,xs = np.ogrid[top:bottom,left:right]
        radial = np.sqrt(((xs-x)/rx)**2+((ys-y)/ry)**2)
        crop = pixels[top:bottom,left:right]
        blue_paint = (crop[...,2]-crop[...,0]>32)&(crop[...,1]-crop[...,0]>18)
        edge = crop[(radial>1.02)&blue_paint]
        if len(edge)==0:
            continue
        paint = np.median(edge,axis=0)
        texture = np.random.default_rng(int(x+y)).normal(0,.65,radial.shape)
        blend = np.clip((1.06-radial)/.10,0,1)
        # Keep bright printed scales at the edge. Inside the footprint the
        # white fragments belong to the removed control and must disappear.
        white_legend = (radial>.73)&(crop.min(axis=2)>153)&(crop.max(axis=2)-crop.min(axis=2)<62)
        pultec_scale = is_pultec and index==6
        if pultec_scale:
            numeric_scales.append((x,y,index==6))
        else:
            # A pointer mark and its shadow are often the brightest parts of
            # the old control. Preserve just the narrow outer printed band.
            blend[white_legend&(radial>.91)] *= .12
        crop[:] = crop*(1-blend[...,None])+(paint+texture[...,None])*blend[...,None]
    new = Image.fromarray(np.clip(pixels,0,255).astype(np.uint8))
    draw = ImageDraw.Draw(new)
    font = ImageFont.load_default(size=8*scale)
    for x,y,bandwidth in numeric_scales:
        for value in range(11):
            angle = math.radians(-135 + value*27)
            vx,vy = math.sin(angle),-math.cos(angle)
            distance = (37 if bandwidth else 39)*scale
            draw.text((x+vx*distance,y+vy*distance),str(value),fill=(220,229,223),font=font,anchor='mm')
    model.doc['materials'][material]['pbrMetallicRoughness']['baseColorTexture']['index'] = model.photograph(
        new,title+' · placa limpia')


def profile(shape, depth):
    # Radius, depth and UV region. A shallow dark collar replaces the
    # photographed cast shadow without projecting an obsolete shadow map.
    return [(r,z*depth,t,v) for r,z,t,v in {
        'ribbed': [( .86,0,'side',108),(.97,.12,'side',110),(1,.24,'side',114),(1,.72,'side',118),(.94,.92,'side',122),(.81,1,'top',1),(.05,1,'top',.06)],
        'aluminum': [(.89,0,'side',108),(.97,.11,'side',110),(1,.23,'side',114),(1,.77,'side',118),(.96,.94,'side',123),(.88,1,'top',1),(.05,1,'top',.06)],
        'scalloped': [(.84,0,'side',108),(.93,.14,'side',111),(1,.27,'side',114),(.99,.71,'side',118),(.88,.93,'side',123),(.73,1,'top',1),(.05,1,'top',.07)],
        'pointer': [(.70,0,'side',108),(.80,.12,'side',110),(.99,.28,'side',114),(.94,.67,'side',118),(.86,.89,'side',123),(.77,1,'top',1),(.05,1,'top',.06)],
        'wing': [(.80,0,'side',108),(.91,.14,'side',110),(1,.24,'side',114),(1,.69,'side',119),(.93,.91,'side',122),(.80,1,'top',1),(.05,1,'top',.06)],
    }[shape]]


def control_mesh(model, shape, radius, depth, tile, size, material, count):
    rings = profile(shape, depth)
    angles = np.arange(count)*TAU/count
    a, b = np.cos(angles), np.sin(angles)
    direction = a[:,None]*[1,0,0] + b[:,None]*UP
    if shape in ('ribbed','aluminum'):
        grip = np.where(np.arange(count)%2, .969, 1)
    elif shape == 'scalloped':
        grip = .94+.06*np.cos(8*(angles-math.pi/2))
    elif shape == 'pointer':
        grip = .69+.31*np.maximum(0,b)**8+.14*np.maximum(0,-b)**4
    else:
        grip = .76+.24*abs(b)**9
    ring_points = [direction*radius*r*(grip[:,None] if 0<j<5 else 1)+PANEL*(z+.0006)
                   for j,(r,z,_,_) in enumerate(rings)]
    xyz, normals, uv, indices = [], [], [], []
    left,top = tile
    w,h = size
    # Split before the cap so the side never interpolates into the face crop.
    for j in range(len(rings)-1):
        top_face = j == len(rings)-2
        start = len(xyz)
        for ring in (j,j+1):
            points = ring_points[ring]
            other_lo = ring_points[max(0,ring-1)]
            other_hi = ring_points[min(len(rings)-1,ring+1)]
            tangent = np.roll(points,-1,axis=0)-np.roll(points,1,axis=0)
            normal = np.cross(tangent,other_hi-other_lo)
            normal /= np.maximum(1e-9,np.linalg.norm(normal,axis=1)[:,None])
            xyz.extend(points)
            normals.extend(np.broadcast_to(PANEL,points.shape) if top_face else normal)
            if top_face:
                t = rings[ring][3]
                uv.extend(zip((left+64+a*t*46)/w,(top+55-b*t*46)/h))
            else:
                v = rings[ring][3] if rings[ring][2] == 'side' else 124
                uv.extend(zip((left+64+a*30)/w,np.full(count,(top+v)/h)))
        for i in range(count):
            x = start+i
            y = start+(i+1)%count
            indices.extend((x,y,x+count,y,y+count,x+count))
    cap = len(xyz)
    xyz.append(PANEL*(depth+.0006))
    normals.append(PANEL)
    uv.append(((left+64)/w,(top+55)/h))
    for i in range(count):
        indices.extend((start+count+i,start+count+(i+1)%count,cap))
    return model.geometry(xyz,normals,uv,indices,material)


def rebuild(source, reference, output, shared, polish):
    model = Model(source)
    texture, tiles = atlas(reference)
    texture_id = model.photograph(texture, 'Despieces · frontal y virola')
    materials = {}
    for name, metal, rough in (('covered',.12,.43),('machined',.27,.43),('phenolic',.04,.36)):
        material = {'name':'ÓRBITA · '+name,'pbrMetallicRoughness':{
            'baseColorTexture':{'index':texture_id},'metallicFactor':metal,'roughnessFactor':rough}}
        if name == 'phenolic':
            material['extensions'] = {'KHR_materials_specular':{'specularFactor':.34}}
            extensions = model.doc.setdefault('extensionsUsed',[])
            if 'KHR_materials_specular' not in extensions:
                extensions.append('KHR_materials_specular')
        materials[name] = model.add('materials',material)
    groups = {}
    for node in model.doc['nodes']:
        match = re.fullmatch(r'(.*) control (\d+) single relief',node['name'])
        if match:
            groups.setdefault(match[1],[]).append((int(match[2]),node))
        title = node['name'].removesuffix(' original faceplate')
        if polish and title in PAINT_REGIONS and title != node['name']:
            clean_faceplate(model,node,PAINT_REGIONS[title],title)
    assert set(groups) == set(FAMILIES)
    rebuilt = 0
    shared_meshes = {}
    for name, nodes in groups.items():
        assert len(nodes) == len(FAMILIES[name])
        for index, node in nodes:
            key = FAMILIES[name][index]
            if key is None:
                continue
            mesh = model.doc['meshes'][node['mesh']]
            points = model.values(mesh['primitives'][0]['attributes']['POSITION'])
            rx,ry = max(abs(points[:,0])), max(abs(points@UP))
            center = np.array(node['translation'])
            # Reserve room for the complete swept radius, including sideways
            # selectors, and keep each cap mounted at its existing axis.
            nearest = min(np.linalg.norm(center-np.array(other['translation']))
                          for _,other in nodes if other is not node)
            shape = SURFACES[key][2]
            radius = float(min(max(rx,ry)*(.90 if shape in ('pointer','wing') else .96),nearest*.45))
            if polish and shape=='scalloped' and name.startswith(('Pultec','Tube-Tech')):
                radius = float(min(radius*1.13,nearest*.45))
            depth = radius*{'ribbed':.74,'aluminum':.80,'scalloped':.68,'pointer':.85,'wing':.82}[shape]
            finish = 'machined' if re.match(r'apollo|1176|fusion|500-metal',key) else (
                'phenolic' if shape in ('scalloped','pointer','wing') else 'covered')
            count = 48 if radius>.012 and shape in ('ribbed','aluminum','scalloped') else 32
            if shared:
                if key not in shared_meshes:
                    mesh['primitives'] = [control_mesh(model,shape,.01,depth*.01/radius,tiles[key],
                                                       texture.size,materials[finish],count)]
                    shared_meshes[key] = node['mesh']
                node['mesh'] = shared_meshes[key]
                node['scale'] = [radius/.01]*3
            else:
                mesh['primitives'] = [control_mesh(model,shape,radius,depth,tiles[key],texture.size,materials[finish],count)]
            node.setdefault('extras',{})['teardownControl'] = key
            rebuilt += 1
    meshes = sorted({n['mesh'] for n in model.doc['nodes'] if 'mesh' in n})
    model.doc['meshes'] = [model.doc['meshes'][i] for i in meshes]
    mesh_map = {old:new for new,old in enumerate(meshes)}
    for node in model.doc['nodes']:
        if 'mesh' in node:
            node['mesh'] = mesh_map[node['mesh']]
    primitives = [p for mesh in model.doc['meshes'] for p in mesh['primitives']]
    used = sorted({p['material'] for p in primitives})
    model.doc['materials'] = [model.doc['materials'][i] for i in used]
    material_map = {old:new for new,old in enumerate(used)}
    for p in primitives:
        p['material'] = material_map[p['material']]
    model.compact()
    model.write(output)
    print(f'{rebuilt} mandos reconstruidos en {len(groups)} equipos y racks')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base',type=Path)
    parser.add_argument('despieces',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--shared',action='store_true')
    parser.add_argument('--polish',action='store_true')
    args = parser.parse_args()
    rebuild(args.base,args.despieces,args.output,args.shared,args.polish)
