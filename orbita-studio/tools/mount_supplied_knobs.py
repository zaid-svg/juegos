"""Mount the supplied metric GLBs on the panel pivots using shared indexed geometry."""

import argparse
import copy
from pathlib import Path
import struct
import json
import zipfile
import re

import numpy as np
from rebuild_photographic_model import Model, PANEL, UP
from controls_from_teardowns import FAMILIES

FUSION = {key: 'SSL_FUSION_'+color for key,color in zip(
    ('black','green','purple','pink','orange','blue'),('black','green','purple','pink','orange','cyan'))}
SERIES = dict(zip(('black','blue','yellow','orange','red','green','metal','neve','kush'),
    ('API_maag_black','API_maag_blue','API_maag_yellow','API_maag_orange','API_maag_red',
     'API_maag_green','API_silver','API_neve_red','API_cream')))
PARTS = {
    '1176':'1176_input_output','1176-small':'1176_attack_release',
    'pultec':'PULTEC_boost_atten','pultec-selector':'PULTEC_frequency','pultec-power':'PULTEC_power',
    'cl1b':'CL1B_gain_ratio','cl1b-select':'CL1B_selector',
    'zener-red':'TG12413_red','zener-blue':'TG12413_blue',
    **{'fusion-'+k:v for k,v in FUSION.items()},
    **{'500-'+k:v for k,v in SERIES.items()}
}


def read_glb(raw):
    size=struct.unpack_from('<I',raw,12)[0]
    return json.loads(raw[20:20+size]),raw[28+size:]


def array(doc, data, index):
    a=doc['accessors'][index]
    v=doc['bufferViews'][a['bufferView']]
    start=v.get('byteOffset',0)+a.get('byteOffset',0)
    dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
    width={'VEC3':3,'SCALAR':1}[a['type']]
    return np.frombuffer(data,dtype,count=a['count']*width,offset=start).reshape(-1,width)


def load_part(destination, raw, name, used_materials):
    source,data=read_glb(raw)
    meshes={}
    basis=np.array([[1,0,0],UP,PANEL])
    radius=max(abs(v) for a in source['accessors'] if 'min' in a and a['type']=='VEC3'
               for bounds in (a['min'],a['max']) for v in bounds[:2])
    for node in source['nodes']:
        if 'mesh' not in node:
            continue
        primitives=[]
        for p in source['meshes'][node['mesh']]['primitives']:
            xyz=array(source,data,p['attributes']['POSITION'])@basis
            normals=array(source,data,p['attributes']['NORMAL'])@basis
            if 'indices' in p:
                order=array(source,data,p['indices']).ravel()
                xyz,normals=xyz[order],normals[order]
            combined=np.c_[xyz,normals]
            _,first,indices=np.unique(np.round(combined,5),axis=0,return_index=True,return_inverse=True)
            values=combined[first]
            triangles=indices.reshape(-1,3)
            triangles=triangles[np.all(triangles!=np.roll(triangles,1,axis=1),axis=1)]
            material=copy.deepcopy(source['materials'][p['material']])
            material.pop('doubleSided',None)
            material['name']='GLB · '+material['name']
            material_key=json.dumps(material,sort_keys=True)
            if material_key not in used_materials:
                used_materials[material_key]=destination.add('materials',material)
            primitives.append({'attributes':{
                'POSITION':destination.accessor(values[:,:3],3),
                'NORMAL':destination.accessor(values[:,3:],3)},
                'indices':destination.accessor(triangles,1,True),
                'material':used_materials[material_key]})
        meshes[node['name']]=destination.add('meshes',{'name':name+' '+node['name'],'primitives':primitives})
    return meshes,radius


def mount(base, archive, output):
    model=Model(base)
    materials,cache={},{}
    graphics=model.doc['scenes'][model.doc.get('scene',0)]['nodes']
    with zipfile.ZipFile(archive) as z:
        source={Path(f).stem:f for f in z.namelist() if f.endswith('.glb')}
        for node in list(model.doc['nodes']):
            match=re.fullmatch(r'(.*) control (\d+) single relief',node['name'])
            if not match:
                continue
            family,index=match[1],int(match[2])
            key=FAMILIES[family][index]
            if key is None:
                continue
            name=PARTS.get(key)
            if family.startswith('Universal Audio Apollo'):
                name=['APOLLO_preamp','APOLLO_monitor','APOLLO_monitor','APOLLO_headphone'][index]
            if family.startswith('Tube-Tech'):
                name='CL1B_selector' if index in (3,6,7) else 'CL1B_gain_ratio'
            if (family.startswith('API Lunchbox') and index==44) or (family.startswith('SSL 500') and index>=42):
                name='API_neve_gray'
            if name not in cache:
                cache[name]=load_part(model,z.read(source[name]),name,materials)
            meshes,r=cache[name]
            size=.0103
            if family.startswith('Universal Audio Apollo'):
                size=.021 if index<3 else .006
            elif family.startswith('Solid State Logic'):
                size={0:.0106,1:.0075,12:.0106}.get(index,.00725)
            elif family.startswith('Tube-Tech'):
                size=.0058 if index in (3,7) else .0083 if index==6 else .0128
            elif family.startswith('Universal Audio 1176'):
                size=.0185 if index<2 else .009
            elif family.startswith('Pultec'):
                size=.0068 if index==9 else .0105 if index in (4,6,8) else .015
            elif family.startswith('Chandler'):
                size=.008 if index in (3,10) else .0103
            elif '500 Series' in family:
                size=.0098 if key=='500-neve' else .00725
            node['mesh']=meshes['Rotor']
            node['scale']=[size/r]*3
            node['extras'].update({'suppliedKnob':name})
            node['extras'].pop('hiddenByHardware',None)
            if 'Fixed' in meshes:
                fixed={'name':node['name']+' stationary bezel','mesh':meshes['Fixed'],
                    'translation':node['translation'],'scale':node['scale'],'extras':{'apolloBezel':True}}
                graphics.append(model.add('nodes',fixed))
    used=sorted({n['mesh'] for n in model.doc['nodes'] if 'mesh' in n})
    model.doc['meshes']=[model.doc['meshes'][i] for i in used]
    convert={old:new for new,old in enumerate(used)}
    for node in model.doc['nodes']:
        if 'mesh' in node:
            node['mesh']=convert[node['mesh']]
    prims=[p for m in model.doc['meshes'] for p in m['primitives']]
    used=sorted({p['material'] for p in prims})
    model.doc['materials']=[model.doc['materials'][i] for i in used]
    convert={old:new for new,old in enumerate(used)}
    for p in prims:
        p['material']=convert[p['material']]
    model.compact()
    model.write(output)
    print('Montadas',sum('suppliedKnob' in n.get('extras',{}) for n in model.doc['nodes']),
          'perillas de',len(cache),'modelos GLB con geometría compartida')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    for name in ('base','archive','output'):
        parser.add_argument(name,type=Path)
    args=parser.parse_args()
    mount(args.base,args.archive,args.output)
