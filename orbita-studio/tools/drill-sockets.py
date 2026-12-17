import bpy,math,os,re
from mathutils import Vector
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N=Vector((0,-math.cos(.78),math.sin(.78)))
plate=bpy.data.objects['PX3000 brushed front'];cut=[]
for o in list(bpy.data.objects):
 if re.fullmatch(r'PX3000 [AB] \d\d',o.name):
  bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.0047,depth=.035,location=o.location)
  c=bpy.context.object;c.rotation_mode='QUATERNION';c.rotation_quaternion=Vector((0,0,1)).rotation_difference(N);cut.append(c)
bpy.ops.object.select_all(action='DESELECT')
for c in cut:c.select_set(True)
bpy.context.view_layer.objects.active=cut[0];bpy.ops.object.join()
c=bpy.context.object;c.name='48 physical jack apertures'
bpy.ops.object.select_all(action='DESELECT');plate.select_set(True);bpy.context.view_layer.objects.active=plate
m=plate.modifiers.new('48 bored 1/4 inch socket apertures','BOOLEAN');m.operation='DIFFERENCE';m.solver='EXACT';m.object=c
bpy.ops.object.modifier_apply(modifier=m.name);bpy.data.objects.remove(c,do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets/studio-editable.blend')
exec(compile(open(root+'/tools/optimize.py').read(),root+'/tools/optimize.py','exec'),{'__file__':root+'/tools/optimize.py'})
