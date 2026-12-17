import bpy, os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for o in list(bpy.data.objects):
 if o.name.startswith(('API Middle 500','500 sidecar support')):
  bpy.data.objects.remove(o,do_unlink=True)
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets/studio-editable.blend')
exec(compile(open(root+'/tools/optimize.py').read(),root+'/tools/optimize.py','exec'),{'__file__':root+'/tools/optimize.py'})
