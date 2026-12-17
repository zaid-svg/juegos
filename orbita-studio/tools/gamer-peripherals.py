"""V5.3: upgrade desktop peripherals without changing console or rack geometry."""
import bpy,math,os
from mathutils import Vector
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def mat(n,c,metal=0,rough=.4,em=0):
 m=bpy.data.materials.get(n) or bpy.data.materials.new(n);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=em;return m
shell=mat('Gaming mouse microtextured graphite',(.023,.027,.034),.10,.38)
button=mat('Gaming mouse black tactile buttons',(.012,.015,.021),.05,.46)
wheelmat=mat('Gaming mouse wheel rubber',(.008,.009,.011),0,.60)
ind=mat('Gaming RGB cyan',(.015,.42,.85),.05,.24,2.3)
violet=mat('Gaming RGB violet',(.47,.035,.82),.03,.26,2.2)
colors=[(.035,.75,.30),(.32,.035,.96),(.90,.045,.14),(.015,.34,.95),(.95,.33,.025)]
led=[mat('Mechanical RGB zone '+str(i),c,0,.32,2.3) for i,c in enumerate(colors)]
for o in list(bpy.data.objects):
 if o.type=='MESH' and o.name.startswith('Key RGB backlight'):
  index={'Knob 0':0,'Knob 1':1,'Knob 2':2,'Knob 3':3,'Knob 4':4}.get(o.data.materials[0].name,0);o.data.materials.clear();o.data.materials.append(led[index])
 if o.name=='Mouse' or o.name=='Mouse RGB accent' or o.name.startswith('Gaming mouse '):bpy.data.objects.remove(o,do_unlink=True)
def box(n,loc,dim,m,b=.001):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=n;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if b:
  ob=o.modifiers.new('Soft manufactured edges','BEVEL');ob.width=b;ob.segments=3;o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o
def tube(n,points,r,m):
 cu=bpy.data.curves.new(n,'CURVE');cu.dimensions='3D';cu.resolution_u=12;cu.bevel_depth=r;cu.bevel_resolution=3;sp=cu.splines.new('POLY');sp.points.add(len(points)-1)
 for p,co in zip(sp.points,points):p.co=(*co,1)
 o=bpy.data.objects.new(n,cu);bpy.context.collection.objects.link(o);cu.materials.append(m);return o
# Five restrained RGB rails at front edge. Existing 67 black caps and LED inserts stay in place.
for i,m in enumerate(led):box('Mechanical RGB front rail '+str(i),(-.184+i*.092,-.200,.953),(.087,.0023,.0035),m,.0007)
# Rounded ergonomic mouse, front toward display; raised palm arch, narrow waist and flared buttons.
cx,cy=.365,-.13;z0=.938
sections=[(-.057,.010,.002),(-.051,.023,.018),(-.038,.031,.034),(-.026,.033,.040),(-.010,.030,.039),(.010,.027,.031),(.031,.032,.025),(.050,.029,.019),(.057,.018,.011)]
verts=[];faces=[];count=28
for y,w,h in sections:
 for j in range(count):
  a=2*math.pi*j/count;x=w*math.cos(a);z=.004+max(0,math.sin(a))*h+min(0,math.sin(a))*.003;verts.append((cx+x,cy+y,z0+z))
for i in range(len(sections)-1):
 for j in range(count):
  k=(j+1)%count;faces.append((i*count+j,i*count+k,(i+1)*count+k,(i+1)*count+j))
faces.extend([tuple(reversed(range(count))),tuple(range((len(sections)-1)*count,len(sections)*count))])
me=bpy.data.meshes.new('Gaming mouse ergonomic shell');me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new('Mouse',me);bpy.context.collection.objects.link(o);me.materials.append(shell)
for f in me.polygons:f.use_smooth=True
import bmesh
bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
# Separate click panels and central groove with real ridged wheel.
for x in [-.014,.014]:
 o=box('Gaming mouse click '+str(x),(cx+x,cy+.031,z0+.026),(.025,.046,.006),button,.003);o.rotation_euler.x=-.12
box('Gaming mouse central switch',(cx,cy+.002,z0+.037),(.010,.012,.004),button,.002)
bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.008,depth=.009,location=(cx,cy+.031,z0+.031),rotation=(0,math.pi/2,0));o=bpy.context.object;o.name='Gaming mouse scroll wheel';o.data.materials.append(wheelmat)
for f in o.data.polygons:f.use_smooth=True
for i in range(16):
 a=2*math.pi*i/16;ob=box('Gaming mouse scroll grip '+str(i),(cx,cy+.031+.008*math.cos(a),z0+.031+.008*math.sin(a)),(.009,.0012,.0013),button,.00025);ob.rotation_euler.x=a
# RGB chassis edge, rear accent emblem, DPI light and side buttons.
points=[(cx+w*.94,cy+y,z0+.007) for y,w,h in sections]+[(cx-w*.94,cy+y,z0+.007) for y,w,h in reversed(sections)]
tube('Gaming mouse RGB edge',points+[points[0]],.0013,ind)
tube('Gaming mouse RGB crest',[(cx-.009,cy-.033,z0+.035),(cx,cy-.025,z0+.044),(cx+.009,cy-.033,z0+.035)],.0013,violet)
for y in [-.006,.010]:box('Gaming mouse thumb button',(cx-.029,cy+y,z0+.018),(.005,.013,.006),button,.0018)
box('Gaming mouse DPI RGB',(cx,cy+.002,z0+.04),(.006,.004,.0014),ind,.0005)
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets/studio-editable.blend')
exec(compile(open(root+'/tools/optimize.py').read(),root+'/tools/optimize.py','exec'),{'__file__':root+'/tools/optimize.py'})
