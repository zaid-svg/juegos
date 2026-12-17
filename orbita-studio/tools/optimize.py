import bpy,os,collections
base=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for o in list(bpy.context.scene.objects):
 if o.name.startswith(('Walnut floor plank','Rear charcoal wall','Side wall','Patch plug','PX3000 patch cable')):bpy.data.objects.remove(o,do_unlink=True)
groups=collections.defaultdict(list)
for o in bpy.context.scene.objects:
 if o.type=='MESH' and o.name.startswith(('Mechanical keycap','Key RGB','Rack screw','Printed jack','PX3000 A ','PX3000 B ')):
  # jack rim must remain independently pickable; only merge recesses and non-interactive keycaps
  if ('PX3000' in o.name and 'inner dark recess' not in o.name):continue
  groups[(o.name.split('.')[0].split(' inner dark recess')[0] if 'PX3000' in o.name else o.name.split('.')[0],tuple(m.name for m in o.data.materials))].append(o)
for k,obs in groups.items():
 if len(obs)<2:continue
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath=base+'/assets/studio.glb',export_format='GLB',export_apply=True,export_lights=False,export_cameras=False,export_image_format='WEBP')
