"""V5.2: real knob geometry, brushed metal sockets and desk finishes.
Start with the V5.1 Blender model. No changes to rack positions or audio IDs."""
import bpy, math, os, re, numpy as np
from mathutils import Vector
from math import sin,cos,pi
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N=Vector((0,-cos(.78),sin(.78))); U=Vector((1,0,0)); V=Vector((0,sin(.78),cos(.78)))
def mat(name,c,metal=0,rough=.4,coat=0):
 m=bpy.data.materials.get(name) or bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;p.inputs['Coat Weight'].default_value=coat;p.inputs['Coat Roughness'].default_value=.28;return m
black=mat('500 black phenolic skirt',(.012,.014,.017),.08,.46)
white=mat('500 ivory index',(.79,.8,.76),0,.34)
darkline=mat('500 charcoal index',(.018,.02,.022),0,.35)
# Exact centers in 2x photograph coordinates, radii in 2x photograph pixels.
# Last two elements of each entry: cap style (color code) and indicator orientation.
colors={'blue':(.035,.22,.37),'yellow':(.78,.64,.035),'orange':(.67,.24,.08),'red':(.50,.045,.04),'green':(.06,.30,.20),'cyan':(.07,.27,.40),'brown':(.26,.12,.06),'silver':(.48,.50,.52),'grey':(.48,.49,.46),'black':(.030,.033,.035),'ivory':(.69,.65,.52)}
cm={c:mat('500 machined cap '+c,v,.60 if c=='silver' else .06,.28 if c=='silver' else .39,.12) for c,v in colors.items()}
# Preserve all existing control numbers and bank routing. Each reference knob gets a real cylindrical cap.
A=[
(196,68,17,'blue',-35),(191,142,17,'yellow',-90),(226,197,17,'orange',0),(193,249,17,'red',10),(225,305,17,'green',0),(190,365,17,'cyan',85),(226,416,17,'black',40),
(317,59,18,'grey',30),(365,109,18,'grey',205),(317,163,18,'grey',20),(316,303,18,'green',-10),(364,358,18,'green',-75),(316,410,18,'green',20),
(457,109,17,'black',-15),(509,161,17,'red',-35),(457,205,18,'grey',20),(510,266,17,'black',30),
(594,56,17,'red',0),(650,94,17,'red',40),(595,132,17,'green',0),(649,169,17,'green',15),(594,205,17,'green',20),(595,264,17,'cyan',0),(647,308,17,'cyan',15),(595,334,17,'cyan',0),(646,380,17,'brown',-30),(594,419,17,'brown',0),
(732,59,18,'grey',30),(781,109,18,'grey',200),(731,163,18,'grey',20),(731,303,18,'green',-10),(781,358,18,'green',-80),(732,410,18,'green',0),
(868,59,18,'grey',30),(919,109,18,'grey',190),(868,163,18,'grey',20),(868,303,18,'green',0),(918,358,18,'green',-80),(868,410,18,'green',0),
(1003,109,17,'black',-15),(1050,161,17,'red',-35),(1003,205,18,'grey',20),(1050,266,17,'black',30),(1163,120,35,'red',0),(1185,237,22,'silver',0)]
B=[
(190,61,21,'black',25),(187,143,21,'black',0),(248,199,21,'black',15),(187,244,21,'black',0),(248,290,21,'black',0),(187,343,21,'black',30),(248,366,21,'black',75),
(347,73,19,'blue',65),(340,143,18,'yellow',-100),(375,198,18,'orange',10),(341,251,18,'red',-90),(375,306,18,'green',0),(339,365,18,'cyan',90),(375,418,18,'black',0),
(469,54,20,'black',0),(500,105,11,'grey',0),(469,163,21,'black',0),(469,247,21,'black',70),(469,344,21,'black',-40),(500,300,11,'grey',0),(469,417,20,'black',-140),
(596,57,18,'red',0),(650,93,18,'red',35),(596,134,18,'green',0),(650,171,18,'green',15),(596,204,18,'green',0),(596,269,18,'cyan',0),(649,309,18,'cyan',15),(596,339,18,'cyan',0),(649,379,18,'brown',-30),(596,421,18,'brown',0),
(744,202,31,'ivory',0),(740,406,31,'ivory',50),
(886,62,31,'silver',0),(886,157,31,'silver',25),(886,248,31,'silver',60),(886,405,31,'silver',0),
(1053,52,23,'red',0),(1054,145,23,'red',45),(1055,238,23,'red',65),(1054,330,23,'red',20),(1021,395,23,'red',20),(1173,110,25,'silver',0),(1167,217,25,'silver',0),(1167,320,25,'silver',0)]
def profile_object(name,center,profile,mats,segments=40,marker=None,flutes=False):
 # concentric lathe profile (r,d,material index,knurl amplitude), with one joined position/pivot.
 verts=[];faces=[];mi=[]
 for r,z,mi0,amp in profile:
  for k in range(segments):
   a=2*pi*k/segments;rr=r*(1+(amp if k%2 else -amp));verts.append(tuple(U*(rr*cos(a))+V*(rr*sin(a))+N*z))
 for l in range(len(profile)-1):
  for k in range(segments):
   j=(k+1)%segments;faces.append((l*segments+k,l*segments+j,(l+1)*segments+j,(l+1)*segments+k));mi.append(profile[l][2])
 if marker:
  r,h,a,ink=marker; a=math.radians(a);t=U*sin(a)+V*cos(a);w=U*cos(a)-V*sin(a);idx=len(verts)
  for pt in (t*r*.12-w*r*.065,t*r*.82-w*r*.065,t*r*.82+w*r*.065,t*r*.12+w*r*.065):verts.append(tuple(pt+N*h))
  faces.append((idx,idx+1,idx+2,idx+3));mi.append(ink)
 me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);o.location=center
 for m in mats:me.materials.append(m)
 for f,k in zip(me.polygons,mi):f.material_index=k;f.use_smooth=(k<2 and len(f.vertices)==4 and not (marker and f.index==len(mi)-1))
 # Orient polygons outward so highlights are physically correct.
 import bmesh
 bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free()
 return o
for name,arr in [('API Lunchbox 500 Series',A),('SSL 500 Series',B)]:
 face=bpy.data.objects[name+' original faceplate'];vs=[face.matrix_world@v.co for v in face.data.vertices];x0,x1=min(v.x for v in vs),max(v.x for v in vs);y0,y1=min(v.y for v in vs),max(v.y for v in vs);z0,z1=min(v.z for v in vs),max(v.z for v in vs)
 tl=Vector((x0,y1,z1));tr=Vector((x1,y1,z1));bl=Vector((x0,y0,z0));br=Vector((x1,y0,z0));mh=476 if name.startswith('API') else 486
 # Close the original cutouts; old elliptical reliefs are replaced by opaque real caps.
 materials=list(face.data.materials);me=bpy.data.meshes.new(name+' continuous face');me.from_pydata([tl,tr,br,bl],[],[(3,2,1,0)]);me.update();uv=me.uv_layers.new()
 for loop in me.loops:uv.data[loop.index].uv=[(0,1),(1,1),(1,0),(0,0)][loop.vertex_index]
 face.data=me
 for m in materials:me.materials.append(m)
 for o in list(bpy.data.objects):
  if o.name.startswith(name+' control '):bpy.data.objects.remove(o,do_unlink=True)
 for i,(x,y,r,c,a) in enumerate(arr):
  u=x/1472;v=y/mh;center=(1-v)*(tl+(tr-tl)*u)+v*(bl+(br-bl)*u)
  radius=r/1472*(x1-x0)*.96;h=min(.012,max(.005,radius*.85))
  profile=[(radius*1.05,.0004,0,0),(radius*1.05,.0014,0,0),(radius*.88,.002,0,0),(radius*.86,.0022,1,.035),(radius*.82,h*.83,1,.035),(radius*.73,h,1,0),(radius*.08,h+.00025,1,0),(0,h+.00025,1,0)]
  profile_object(name+f' control {i:02d} single relief',center,profile,[black,cm[c],white,darkline],48,(radius*.83,h+.00035,a,3 if c in ('silver','grey','ivory','yellow') else 2))
# Hairline metal texture: physically tiny directional relief, generated rather than painted reflections.
def grain_texture(name,brush):
 rng=np.random.default_rng(320 if brush else 704);s=512
 if brush:
  row=rng.normal(0,.55,(s,1));noise=row+rng.normal(0,.15,(s,s));noise=(noise-noise.mean())/noise.std()
 else:noise=rng.normal(0,1,(s,s))
 dx=(np.roll(noise,-1,1)-np.roll(noise,1,1))*(.018 if brush else .013);dy=(np.roll(noise,-1,0)-np.roll(noise,1,0))*(.038 if brush else .013)
 arr=np.zeros((s,s,4),np.float32);arr[:,:,0]=np.clip(.5-dx,0,1);arr[:,:,1]=np.clip(.5-dy,0,1);arr[:,:,2]=1;arr[:,:,3]=1
 im=bpy.data.images.new(name,width=s,height=s,alpha=False);im.colorspace_settings.name='Non-Color';im.pixels.foreach_set(arr.ravel());im.pack();return im
def attach_normal(m,im,strength):
 n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF');t=n.new('ShaderNodeTexImage');t.image=im;normal=n.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=strength;l.new(t.outputs['Color'],normal.inputs['Color']);l.new(normal.outputs['Normal'],p.inputs['Normal'])
brushed=mat('PX3000 satin brushed aluminum',(.54,.56,.59),.86,.31);attach_normal(brushed,grain_texture('Brushed alloy micrograin',True),.36)
nickel=mat('PX3000 polished nickel collar',(.60,.63,.67),.94,.21)
inner=mat('PX3000 dark internal nickel',(.10,.11,.12),.83,.33)
deep=mat('PX3000 insulated dark socket',(.006,.007,.008),0,.61)
plate=bpy.data.objects['PX3000 brushed front'];plate.data.materials.clear();plate.data.materials.append(brushed)
for o in list(bpy.data.objects):
 if re.fullmatch(r'PX3000 [AB] \d\d',o.name):
  name=o.name;pts=[o.matrix_world@v.co for v in o.data.vertices];center=sum(pts,Vector())/len(pts);bpy.data.objects.remove(o,do_unlink=True)
  # flange, chamfer, shiny lip, dark recessed sleeve and deep closed well.
  profile=[(.0082,-.002,0,0),(.0082,.000,0,0),(.0071,.0023,0,0),(.00535,.0026,0,0),(.00465,.0015,1,0),(.00445,-.0048,1,0),(.00430,-.0050,2,0),(0,-.0050,2,0)]
  profile_object(name,center,profile,[nickel,inner,deep],48)
 elif 'inner dark recess' in o.name or o.name.startswith('Printed jack'):bpy.data.objects.remove(o,do_unlink=True)
# Place contrasting row legends on the right perimeter (one per row), preserving face dimensions.
for name,label in [('A row','Input'),('B row','Output')]:
 o=bpy.data.objects.get(name);o.data.body=label;o.data.align_x='CENTER';o.data.size=.0092;o.location.x=1.487
# Desk materials applied exclusively to furniture, not other equipment.
paint=mat('Desk pearl satin enamel',(.62,.64,.68),.20,.28,.26)
graph=mat('Desk graphite fine powder coat',(.012,.014,.017),.13,.38,.07)
attach_normal(graph,grain_texture('Powder coat micrograin',False),.25)
attach_normal(paint,grain_texture('Satin enamel micrograin',False),.11)
for o in bpy.data.objects:
 if o.type!='MESH':continue
 if o.name.startswith(('Console white wing','Angular white leg','Central white front')):o.data.materials.clear();o.data.materials.append(paint)
 elif o.name.startswith(('Central work surface','Speaker platform','Rear elevated bridge','Bridge support','Rack angled shell','Monitor platform structural bridge','Foot')):o.data.materials.clear();o.data.materials.append(graph)
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets/studio-editable.blend')
exec(compile(open(root+'/tools/optimize.py').read(),root+'/tools/optimize.py','exec'),{'__file__':root+'/tools/optimize.py'})
