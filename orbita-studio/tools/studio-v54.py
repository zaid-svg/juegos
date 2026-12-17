"""V5.4: editable furniture, optional laptop, optical cable and corrected Focal UV texture."""
import bpy,math,os
from mathutils import Vector
from array import array
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def mat(n,c,m=0,r=.45,e=0):
 a=bpy.data.materials.new(n);a.use_nodes=True;p=a.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=m;p.inputs['Roughness'].default_value=r;p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=e;return a
def box(n,loc,dim,m,b=.008):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=n;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if b:
  ob=o.modifiers.new('Rounded manufactured edges','BEVEL');ob.width=b;ob.segments=4;o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o
def tube(n,pts,r,m):
 cu=bpy.data.curves.new(n,'CURVE');cu.dimensions='3D';cu.resolution_u=16;cu.bevel_depth=r;cu.bevel_resolution=4;sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
 for p,co in zip(sp.bezier_points,pts):p.co=co;p.handle_left_type=p.handle_right_type='AUTO'
 o=bpy.data.objects.new(n,cu);bpy.context.collection.objects.link(o);cu.materials.append(m);return o
for o in list(bpy.data.objects):
 if o.name.startswith(('Focal correct brand mask','FOCAL logo','Lounge sofa','Optional laptop','OS2 SM optical')):bpy.data.objects.remove(o,do_unlink=True)
# Correct the lettering within the original photograph rather than floating text over a mask.
o=bpy.data.objects['Focal actual baffle 1'];m=o.data.materials[0].copy();m.name='Focal right photographic baffle corrected';o.data.materials[0]=m
node=next(n for n in m.node_tree.nodes if n.type=='TEX_IMAGE');im=node.image.copy();im.name='Focal right baffle correct natural logo';w,h=im.size;print('FOCAL PHOTO SIZE',w,h,flush=True)
p=array('f',[0])* (w*h*4);im.pixels.foreach_get(p);q=array('f',p)
x0,x1=round(902*w/1500),round(980*w/1500);y0,y1=round((1500-699)*h/1500),round((1500-671)*h/1500)
for y in range(y0,y1):
 for x in range(x0,x1):
  a=min(1,(x-x0)/4,(x1-1-x)/4,(y-y0)/4,(y1-1-y)/4);i=(y*w+x)*4;j=(y*w+x0+x1-1-x)*4
  for k in range(3):q[i+k]=p[i+k]*(1-a)+p[j+k]*a
im.pixels.foreach_set(q);im.update();im.pack();node.image=im
# Compact optional laptop, positioned to the left of the existing keyboard.
alloy=mat('Laptop anodized charcoal',(.065,.072,.083),.72,.34);key=mat('Laptop tactile black keys',(.013,.016,.021),.05,.48);glass=mat('Laptop anti-glare display',(.017,.025,.042),.16,.24,.12);edge=mat('Laptop polished hinge',(.17,.18,.20),.8,.31)
cx=-.49;cy=.09;z=.949
box('Optional laptop base',(cx,cy,z),(.35,.235,.017),alloy,.006)
box('Optional laptop palm rest touchpad',(cx,cy-.065,z+.009),(.112,.072,.0013),edge,.002)
keys=[]
for j in range(5):
 for i in range(13):
  keys.append(box('Optional laptop keyboard',(cx+(i-6)*.023,cy+.012+j*.017,z+.0105),(.020,.014,.003),key,.001))
bpy.ops.object.select_all(action='DESELECT')
for k in keys:k.select_set(True)
bpy.context.view_layer.objects.active=keys[0];bpy.ops.object.join();keys[0].name='Optional laptop keyboard'
for modifier in keys[0].modifiers:
 if modifier.type=='BEVEL':modifier.segments=1
a=math.radians(105);hinge=Vector((cx,cy+.105,z+.016));v=Vector((0,math.cos(a),math.sin(a)));normal=Vector((0,-math.sin(a),math.cos(a)))
# screen opens away from the user (toward back wall).
v.y=abs(v.y);normal=Vector((0,-v.z,v.y))
for name,loc,dim,ma,b in [('lid',hinge+v*.11,(.35,.22,.012),alloy,.005),('screen',hinge+v*.113+normal*.007,(.329,.193,.002),glass,.002)]:
 o=box('Optional laptop '+name,loc,dim,ma,b);o.rotation_euler.x=math.atan2(v.z,v.y)
box('Optional laptop hinge',hinge,(.30,.012,.012),edge,.005)
# Rear lounge sofa; segmented seats, recessed plinth and subtle welt seams.
cloth=mat('Sofa charcoal upholstery',(.046,.052,.061),0,.91);cushion=mat('Sofa cushion charcoal',(.062,.068,.078),0,.94);seam=mat('Sofa stitched piping',(.027,.030,.035),0,.98);feet=mat('Sofa dark metal feet',(.038,.04,.046),.68,.43)
box('Lounge sofa base',(0,-3.05,.28),(1.91,.77,.26),cloth,.075)
box('Lounge sofa back',(0,-3.39,.61),(1.86,.20,.70),cloth,.085)
for x in [-.95,.95]:
 box('Lounge sofa arm',(x,-3.06,.53),(.22,.78,.42),cloth,.077)
for x in [-.445,.445]:
 box('Lounge sofa seat cushion',(x,-3.02,.435),(.86,.60,.155),cushion,.065)
 o=box('Lounge sofa back cushion',(x,-3.27,.70),(.86,.19,.47),cushion,.073);o.rotation_euler.x=-.12
 tube('Lounge sofa seat seam',[(x-.39,-2.75,.43),(x-.32,-2.72,.43),(x+.32,-2.72,.43),(x+.39,-2.75,.43)],.0025,seam)
for x in [-.76,.76]:
 for y in [-2.77,-3.34]:box('Lounge sofa foot',(x,y,.105),(.092,.082,.17),feet,.012)
# Thick, muted yellow single-mode protective jacket, not a signal processor.
fibre=mat('OS2 SM yellow optical protective jacket',(.56,.40,.065),0,.53);boot=mat('OS2 SM dark strain relief',(.034,.038,.045),.06,.66)
tube('OS2 SM optical rear cable',[(-1.19,.29,1.30),(-1.15,.47,1.19),(-.93,.49,1.05),(-.65,.50,.96),(-.38,.47,.91),(-.13,.47,.90),(.10,.50,.85),(.14,.61,.61),(.15,.68,.17),(.25,.77,.045),(.65,.86,.031)],.006,fibre)
box('OS2 SM optical connector',(-1.19,.29,1.30),(.021,.032,.017),boot,.003)
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets/studio-editable.blend')
exec(compile(open(root+'/tools/optimize.py').read(),root+'/tools/optimize.py','exec'),{'__file__':root+'/tools/optimize.py'})
