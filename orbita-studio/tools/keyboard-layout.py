"""Replace uniform square keys with a compact ANSI-inspired RGB mechanical layout."""
import bpy,os
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cap=bpy.data.materials.get('Black rubber.002') or bpy.data.materials.get('Black rubber')
led=[bpy.data.materials['Mechanical RGB zone '+str(i)] for i in range(5)]
for o in list(bpy.data.objects):
 if o.name.startswith(('Mechanical keycap','Key RGB backlight','Mechanical RGB legend')):bpy.data.objects.remove(o,do_unlink=True)
rows=[
 [('Esc',1),('1',1),('2',1),('3',1),('4',1),('5',1),('6',1),('7',1),('8',1),('9',1),('0',1),('-',1),('=',1),('Back',2)],
 [('Tab',1.5),('Q',1),('W',1),('E',1),('R',1),('T',1),('Y',1),('U',1),('I',1),('O',1),('P',1),('[',1),(']',1),('\\',1.5)],
 [('Caps',1.75),('A',1),('S',1),('D',1),('F',1),('G',1),('H',1),('J',1),('K',1),('L',1),(';',1),("'",1),('Enter',2.25)],
 [('Shift',2.25),('Z',1),('X',1),('C',1),('V',1),('B',1),('N',1),('M',1),(',',1),('.',1),('/',1),('Shift',2.75)],
 [('Ctrl',1.25),('Win',1.25),('Alt',1.25),('',6.25),('Alt',1.25),('Fn',1.25),('Menu',1.25),('Ctrl',1.25)]
]
def box(n,loc,dim,mat,b):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=n;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mat)
 if b:
  m=o.modifiers.new('Rounded key edges','BEVEL');m.width=b;m.segments=2;o.modifiers.new('Key normals','WEIGHTED_NORMAL')
 return o
legends=[[]for _ in range(5)]
for row,data in enumerate(rows):
 x=-.216;y=-.066-row*.027
 for label,u in data:
  w=.0288*u;xx=x+w/2;zone=min(4,max(0,int((xx+.216)/.432*5)));x+=w
  box('Key RGB backlight',(xx,y,.970),(w-.0015,.0255,.003),led[zone],.0005)
  box('Mechanical keycap',(xx,y,.979),(w-.0037,.023,.013),cap,.0016)
  if label:
   cu=bpy.data.curves.new('Mechanical RGB legend','FONT');cu.body=label;cu.size=.0053 if len(label)==1 else .0043;cu.align_x='CENTER';cu.align_y='CENTER';o=bpy.data.objects.new('Mechanical RGB legend',cu);bpy.context.collection.objects.link(o);o.location=(xx,y,.9857);cu.materials.append(led[zone]);legends[zone].append(o)
for zone,obs in enumerate(legends):
 if not obs:continue
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.convert(target='MESH');bpy.ops.object.join();bpy.context.object.name='Mechanical RGB legends zone '+str(zone)
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets/studio-editable.blend')
exec(compile(open(root+'/tools/optimize.py').read(),root+'/tools/optimize.py','exec'),{'__file__':root+'/tools/optimize.py'})
