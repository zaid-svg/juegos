import bpy,os
from mathutils import Vector
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for name in ['A row','B row']:
 o=bpy.data.objects[name];o.data.size=.011;o.location.x=1.489
f=bpy.data.objects['SSL 500 Series original faceplate'];vs=[f.matrix_world@v.co for v in f.data.vertices]
x0,x1=min(v.x for v in vs),max(v.x for v in vs);y0,y1=min(v.y for v in vs),max(v.y for v in vs);z0,z1=min(v.z for v in vs),max(v.z for v in vs)
for i,x,y in [(1,187,145),(2,251,200),(3,187,240),(4,251,280),(5,187,325),(6,251,371),(16,473,148),(17,473,245),(18,473,347),(20,473,421)]:
 o=bpy.data.objects[f'SSL 500 Series control {i:02d} single relief'];v=y/486;u=x/1472;o.location=Vector((x0+(x1-x0)*u,y1+(y0-y1)*v,z1+(z0-z1)*v))
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets/studio-editable.blend')
exec(compile(open(root+'/tools/optimize.py').read(),root+'/tools/optimize.py','exec'),{'__file__':root+'/tools/optimize.py'})
