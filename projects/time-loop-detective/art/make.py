"""Run from the project root with blender -b -t 2 -P art/make.py"""
import bpy,os,sys,time,gzip
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rooms import architecture
from post import mechanics
from interior import interior
from forms import *
start()
timer=time.time()
architecture();mechanics();interior()
if os.path.isfile(os.path.join(here,'people.py')):
    from people import cast
    cast()
print('Authored in %.2fs' % (time.time()-timer))
objs=build()
from bake import passAO
passAO(objs)
print('Mesh datablocks in %.2fs' % (time.time()-timer))
os.makedirs(os.path.join(root,'assets'),exist_ok=True)
os.makedirs(os.path.join(root,'build'),exist_ok=True)
model=os.path.join(root,'assets','hall.glb')
glb(objs,model)
with open(model,'rb') as source,open(model+'.gz','wb') as target:
    with gzip.GzipFile(fileobj=target,filename='',mode='wb',mtime=0) as packed:
        packed.write(source.read())
# Keep the working file convenient for artists opening it in Blender.
for name,location,color,power,size in [
    ('Storm at sea',(0,6.8,5),(.25,.57,1),1200,7),
    ('Counter lights',(2,-3,4.2),(1,.58,.26),700,4),
    ('West lamps',(-4,-2,4.8),(1,.47,.21),620,3),
    ('Vault skylight',(0,0,7),(.53,.73,1),650,5)]:
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.size=size;d.color=color
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=location
    o.rotation_euler=(V((0,0,1.6))-o.location).to_track_quat('-Z','Y').to_euler()
c=bpy.data.cameras.new('Hall camera');o=bpy.data.objects.new('Hall camera',c);bpy.context.collection.objects.link(o)
o.location=(2.35,-5.98,2.637);o.rotation_euler=(V((0,0,2.501))-o.location).to_track_quat('-Z','Y').to_euler()
c.lens=21
bpy.context.scene.camera=o
bpy.context.scene.world=bpy.data.worlds.new('Harbour blue')
bpy.context.scene.world.color=(.075,.169,.256)
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.shading.color_type='VERTEX'
        a.spaces.active.region_3d.view_distance=11
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'build','SeventhHall.blend'),compress=True)
print('Complete %.2fs' % (time.time()-timer))
