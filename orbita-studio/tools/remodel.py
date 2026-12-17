import bpy,math,os
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from math import pi,sin,cos
base=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Coordinates taken from the new rectified images in a normalized 1000 x 220 grid.
spec={
'interface':('Universal Audio Apollo x8',[(286,110,29,78),(760,111,30,78),(831,60,13,30),(872,60,13,30)]),
'fusion':('Solid State Logic Fusion',[(100,111,27,30),(177,111,17,23),(246,111,17,23),(305,111,17,23),(394,67,19,22),(452,67,19,22),(374,145,18,22),(477,145,18,22),(548,111,18,22),(605,111,18,22),(675,111,18,22),(732,111,18,22),(798,111,25,30)]),
'pultec':('Pultec EQP-1A',[(285,57,38,31),(413,57,38,31),(584,57,38,31),(714,57,38,31),(840,56,24,27),(226,165,14,14),(348,164,33,26),(499,164,38,31),(649,163,43,14),(854,163,20,19)]),
'fet':('Universal Audio 1176LN',[(140,108,44,50),(340,108,44,50),(498,67,20,25),(498,162,20,25)]),
'opto':('Tube-Tech CL 1B',[(225,58,33,27),(371,58,33,27),(516,58,33,27),(662,58,16,23),(225,161,33,27),(371,161,33,27),(514,161,23,26),(662,161,23,26)]),
'zener':('Chandler Limited TG12413 Zener Limiter',[(155,108,22,28),(155,180,22,28),(236,180,21,23),(317,180,26,18),(393,108,22,28),(393,180,22,28),(498,180,21,25),(606,108,22,28),(606,180,22,28),(687,180,21,23),(768,180,26,18),(842,108,22,28),(842,180,22,28)]),
'api':('API Lunchbox 500 Series',[(135,32,12,12),(130,65,12,12),(154,91,12,12),(131,119,12,12),(153,143,12,12),(130,170,12,12),(154,192,12,12),(215,26,12,12),(247,50,12,12),(215,75,12,12),(215,140,12,12),(247,165,12,12),(215,189,12,12),(310,50,12,12),(345,75,12,12),(310,94,12,12),(345,123,12,12),(404,25,12,12),(440,42,12,12),(403,61,12,12),(440,79,12,12),(403,97,12,12),(403,124,12,12),(438,143,12,12),(404,153,12,12),(438,177,12,12),(404,195,12,12),(497,25,12,12),(530,50,12,12),(497,75,12,12),(497,140,12,12),(530,165,12,12),(497,189,12,12),(590,25,12,12),(623,50,12,12),(590,75,12,12),(590,140,12,12),(623,165,12,12),(590,189,12,12),(681,50,12,12),(713,75,12,12),(681,94,12,12),(713,123,12,12),(790,55,24,24),(807,110,15,15)]),
'ssl500':('SSL 500 Series',[(130,28,12,12),(126,64,12,12),(166,91,12,12),(126,117,12,12),(169,132,12,12),(126,156,12,12),(169,191,12,12),(236,32,12,12),(230,64,12,12),(254,91,12,12),(232,117,12,12),(254,143,12,12),(230,170,12,12),(254,191,12,12),(316,20,12,12),(337,48,12,12),(323,76,12,12),(335,110,12,12),(316,149,12,12),(345,169,12,12),(315,195,12,12),(404,27,12,12),(441,43,12,12),(403,61,12,12),(440,79,12,12),(403,94,12,12),(404,124,12,12),(438,143,12,12),(404,153,12,12),(438,177,12,12),(404,195,12,12),(506,92,22,25),(503,183,23,24),(598,25,23,17),(598,67,23,17),(598,109,23,17),(598,183,23,17),(716,23,15,15),(716,64,15,15),(716,106,15,15),(716,148,15,15),(693,178,15,15),(809,51,22,22),(789,100,22,22),(789,151,22,22)])}
# Third API lunchbox row grows into an adjacent small sidecar, preserving full-height existing racks.
source=bpy.data.objects.get('API Lunchbox 500 Series original faceplate')
if source:
 o=source.copy();o.data=source.data.copy();o.name='API Middle 500 original faceplate';bpy.context.collection.objects.link(o);o.location.x+=.84;o.location.z-=.08
 def bx(n,loc,dim,mat):
  bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=n;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mat);be=o.modifiers.new('soft metal edge','BEVEL');be.width=.009;be.segments=2;return o
 dark=bpy.data.materials.get('Graphite powder coat') or bpy.data.materials[0]
 o=bx('API Middle 500 housing',(2.04,-.075,1.05),(.70,.15,.19),dark);o.rotation_euler.x=-.78
 bx('500 sidecar support',(2.04,.015,.55),(.63,.36,.93),dark)
 spec['api2']=('API Middle 500',[(130,104,35,33),(231,52,25,22),(255,110,13,16),(333,24,16,18),(334,60,16,18),(334,97,16,18),(333,155,16,18),(333,190,16,18),(401,55,12,12),(439,76,12,12),(403,95,12,12),(439,130,12,12),(511,100,23,23),(516,155,15,18),(606,115,20,23),(606,175,30,25),(688,44,22,21),(688,154,21,21),(789,40,25,25),(789,171,17,18)])
normal=Vector((0,-cos(.78),sin(.78)))
for key,(name,coords) in spec.items():
 old=next((o for o in bpy.context.scene.objects if o.name.startswith(name+' original faceplate')),None)
 if not old: print('missing',name);continue
 pts=[old.matrix_world@v.co for v in old.data.vertices]; x0,x1=min(p.x for p in pts),max(p.x for p in pts); z0,z1=min(p.z for p in pts),max(p.z for p in pts); y0,y1=min(p.y for p in pts),max(p.y for p in pts)
 # plane is exactly the original rack inclination
 bl=Vector((x0,y0,z0));br=Vector((x1,y0,z0));tl=Vector((x0,y1,z1));tr=Vector((x1,y1,z1))
 for o in list(bpy.context.scene.objects):
  if o==old or o.name.startswith(name+' control '):bpy.data.objects.remove(o,do_unlink=True)
 m=bpy.data.materials.new(name+' high resolution original photo');m.use_nodes=True;nd=m.node_tree.nodes;p=nd.get('Principled BSDF');p.inputs['Roughness'].default_value=.56;p.inputs['Specular IOR Level'].default_value=.18
 tx=nd.new('ShaderNodeTexImage');tx.image=bpy.data.images.load(base+'/assets/panels/'+key+'.webp');tx.image.pack();m.node_tree.links.new(tx.outputs['Color'],p.inputs['Base Color'])
 def point(x,y,d=0):return (1-y)*(tl+(tr-tl)*x)+y*(bl+(br-bl)*x)+normal*d
 def obj(n,pts,fs,uv,center=Vector((0,0,0))):
  me=bpy.data.meshes.new(n);me.from_pydata([p-center for p in pts],[],fs);me.update();o=bpy.data.objects.new(n,me);bpy.context.collection.objects.link(o);o.location=center;me.materials.append(m);l=me.uv_layers.new()
  for f in me.polygons:
   for i in f.loop_indices:l.data[i].uv=uv[me.loops[i].vertex_index]
  return o
 N=24;vs=[Vector((0,0)),Vector((1,0)),Vector((1,1)),Vector((0,1))];ed=[(0,1),(1,2),(2,3),(3,0)];rings=[]
 for j,(cx,cy,rx,ry) in enumerate(coords):
  x,y,a,b=cx/1000,cy/220,rx/1000*.85,ry/220*.85
  if min(x-a,y-b,1-x-a,1-y-b)<0 or any(((x-X)/(a+A))**2+((y-Y)/(b+B))**2<1 for _,X,Y,A,B in rings):continue
  rings.append((j,x,y,a,b));i=len(vs)
  for k in range(N):t=k*2*pi/N;vs.append(Vector((x+a*cos(t),y+b*sin(t))));ed.append((i+k,i+(k+1)%N))
 out,_,fs,*_=delaunay_2d_cdt(vs,ed,[],0,1e-7)
 fs=[tuple(reversed(f)) for f in fs if not any(((sum(out[i].x for i in f)/len(f)-x)/a)**2+((sum(out[i].y for i in f)/len(f)-y)/b)**2<.999 for _,x,y,a,b in rings)]
 obj(name+' original faceplate',[point(v.x,v.y) for v in out],fs,[(v.x,1-v.y) for v in out])
 for j,x,y,a,b in rings:
  h=min(.0045,a*(x1-x0)*.24,b*(tl-bl).length*.25);p=[];uv=[];f=[]
  for rad,d in [(1,0),(.87,h*.55),(.66,h),(.25,h)]:
   for k in range(N):
    t=2*pi*k/N;xx=x+a*rad*cos(t);yy=y+b*rad*sin(t);p.append(point(xx,yy,d));uv.append((xx,1-yy))
  for k in range(N):
   q=(k+1)%N
   for l in range(3):f.append((l*N+k,(l+1)*N+k,(l+1)*N+q,l*N+q))
   f.append((3*N+k,4*N,3*N+q))
  p.append(point(x,y,h));uv.append((x,1-y));o=obj(name+f' control {j:02d} single relief',p,f,uv,point(x,y,0))
  for f in o.data.polygons:f.use_smooth=True
 print(key,len(rings))
# more metallic patchbay brushed finish; sidewalls physically darker
for m in bpy.data.materials:
 if m.use_nodes and ('silver' in m.name.lower() or 'brushed' in m.name.lower()):
  p=m.node_tree.nodes.get('Principled BSDF')
  if p:p.inputs['Metallic'].default_value=.78;p.inputs['Roughness'].default_value=.39
bpy.ops.wm.save_as_mainfile(filepath=base+'/assets/studio-editable.blend')
bpy.ops.export_scene.gltf(filepath=base+'/assets/studio.glb',export_format='GLB',export_apply=True,export_lights=False,export_cameras=False,export_image_format='WEBP')
