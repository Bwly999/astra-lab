"""Import editable actions from the actual game rig. Blender 4.3.2.
Run after art/make.py and tools/motion.mjs, as documented in README.
"""
import bpy,os,json,gzip,sys
from mathutils import Vector
from array import array
base=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
work=os.path.join(base,'build')
sys.path.insert(0,os.path.join(base,'art'))
from plates import mount
from finish import finish
bpy.ops.wm.open_mainfile(filepath=os.path.join(work,'SeventhHall.blend'))
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
mount()
for obj in bpy.data.objects:
    if obj.type=='MESH' and obj.active_material and obj.active_material.name=='Optical glass':
        obj.display_type='WIRE'

with gzip.open(os.path.join(work,'actions.json.gz'),'rt') as f: data=json.load(f)
n=0
for name,channels in data['tracks'].items():
    obj=bpy.data.objects[name]
    if 'rotation_quaternion' in channels:obj.rotation_mode='QUATERNION'
    obj.animation_data_create()
    act=bpy.data.actions.new('Five minutes • '+name)
    obj.animation_data.action=act
    for path,keys in channels.items():
        if path=='lens':
            obj.data.sensor_width=36
            obj.data.sensor_fit='HORIZONTAL'
            obj.data.clip_start=.046
            obj.data.clip_end=122
            obj.data.animation_data_create()
            act=bpy.data.actions.new('Director • focal length')
            obj.data.animation_data.action=act
        for i in range(len(keys[0])-1):
            fc=act.fcurves.new(data_path=path,index=i,action_group='Clockwork')
            count=len(keys); fc.keyframe_points.add(count)
            fc.keyframe_points.foreach_set('co',array('f',(v for row in keys for v in [row[0],row[i+1]])))
            for k in fc.keyframe_points:
                k.interpolation='LINEAR'
            fc.update();n+=count
# The real-time renderer removes the wall that the camera is shooting through.
for name,keys in data['walls'].items():
    if len(keys)==1 and not keys[0][1]:continue
    parent=bpy.data.objects[name]
    for obj in [parent,*parent.children_recursive]:
        for frame,hidden in keys:
            for key in ['hide_render','hide_viewport']:
                setattr(obj,key,hidden)
                obj.keyframe_insert(data_path=key,frame=frame,group='Cutaway')
def lamp(name,parent,p,power,hue,radius):
    source=bpy.data.lights.new(name,'POINT')
    light=bpy.data.objects.new(name,source)
    bpy.context.collection.objects.link(light)
    light.parent=bpy.data.objects[parent]
    light.location=p
    source.energy=power;source.color=hue
    source.shadow_soft_size=radius
    return source
prev_value=0
strobe=lamp('Magnesium flash','Camera',(.149,-.114,.294),0,(.77,.91,1),.115)
for frame,value in data['strobe']:
    if value>0 and not prev_value:
        strobe.energy=0
        strobe.keyframe_insert(data_path='energy',frame=frame-1)
    strobe.energy=value*1210
    strobe.keyframe_insert(data_path='energy',frame=frame)
    prev_value=value
lamp('Cabochon glow','Seven',(0,-.349,-.007),1.74,(1,.27,.074),.066)
finish(scene)
scene.frame_start=1
scene.frame_end=data['total']
scene.render.fps=data['fps']
scene.render.fps_base=1
scene.render.filepath='//renders/hall-'
scene.render.resolution_x=1280
scene.render.resolution_y=720
scene.render.resolution_percentage=100
scene.render.film_transparent=False
scene.render.threads_mode='FIXED'
scene.render.threads=2
scene.cycles.use_denoising=False
scene.cycles.samples=48
scene.view_settings.look='AgX - Medium High Contrast'
scene.render.use_motion_blur=False
for t,label in [(0,'20.55 / Begin'),(18,'Ledger'),(49,'Tool'),(72,'Exposure I'),(96,'Winding'),(137,'Routing'),(173,'Keepsake'),(260,'Departure'),(264.35,'Exposure II'),(271.5,'Junction'),(278,'Tube'),(288,'Delivery'),(300,'21.00 / Bell')]:
    scene.timeline_markers.new(label,frame=1+round(t*data['fps']))
# Remove session-specific file chooser roots on all standard workspaces.
for screen in bpy.data.screens:
    for area in screen.areas:
        for space in area.spaces:
            if space.type=='FILE_BROWSER' and space.params:
                space.params.directory=b'//'
            if space.type=='VIEW_3D':
                space.shading.color_type='VERTEX'
                space.clip_start=.01
                space.overlay.show_overlays=False
                if space.region_3d:space.region_3d.view_perspective='CAMERA'
# Check the baked rig rather than assuming a successful action import.
def verify():
    worst=0;tested=0;deviation=0;focal=0
    plates=[f for image in bpy.data.images for f in image.packed_files]
    assert len(plates)==6 and all(f.filepath.startswith('//') for f in plates)
    for point in data['probes']:
        bpy.context.scene.frame_set(point['frame'])
        for name,ref in point['pos'].items():
            delta=(bpy.data.objects[name].matrix_world.translation-Vector(ref)).length
            tested+=1;worst=max(worst,delta)
            if delta>.005:raise RuntimeError('Incorrect transform %s at frame %d, error %.6f'%(name,point['frame'],delta))
        camera=bpy.context.scene.camera
        look=camera.matrix_world.to_quaternion()@Vector((0,0,-1))
        deviation=max(deviation,(look-Vector(point['dir'])).length)
        focal=max(focal,abs(camera.data.lens-point['focal']))
    if deviation>.001 or focal>.005:raise RuntimeError('Camera mismatch %.6f %.6f'%(deviation,focal))
    print('Camera cuts %d. Max optical-axis error %.7f, max lens error %.6f mm.'%(len(data['sequence']),deviation,focal))
    print('Validated',tested,'world positions. Maximum error %.6f m.'%worst)
    bpy.context.scene.frame_set(1)
verify()
target=os.path.join(work,'Before-the-Bell.blend')
bpy.ops.wm.save_as_mainfile(filepath=target,compress=True,relative_remap=False)
print('Imported',n,'keys across',len(data['tracks']),'actions.')
bpy.ops.wm.open_mainfile(filepath=target)
verify()
