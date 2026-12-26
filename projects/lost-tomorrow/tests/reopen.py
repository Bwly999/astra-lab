"""Verify editable sources with Blender in background mode. No scene is modified.

blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 -P tests/reopen.py
"""
from pathlib import Path
import bpy
ROOT=Path(__file__).resolve().parents[1]
types={'arrival':(1920,1200),'survey':(1560,1123),'wake':(1560,975),'relics':(1160,760)}
for name,resolution in types.items():
    path=ROOT/'art'/'scenes'/(name+'.blend')
    bpy.ops.wm.open_mainfile(filepath=str(path),load_ui=False,use_scripts=False)
    scene=bpy.context.scene
    assert scene.camera and scene.render.engine=='CYCLES'
    assert (scene.render.resolution_x, scene.render.resolution_y)==resolution
    assert scene.render.filepath=='//renders/'+name+'.webp'
    assert scene.render.image_settings.file_format=='WEBP'
    assert not bpy.data.texts and not bpy.data.libraries
    assert not any(im.filepath and not im.packed_file and im.source=='FILE' for im in bpy.data.images)
    assert not any(m.type=='FONT' for m in scene.objects)
    meshes=[o.data for o in scene.objects if o.type=='MESH']
    assert all(len(m.materials)>0 for m in meshes)
    count=sum(len(m.vertices) for m in meshes)
    print('PASS',name,resolution,scene.cycles.samples,'samples',len(meshes),'meshes',count,'vertices',flush=True)
    if name=='relics':
        assert len(meshes)==6
        assert sorted(len(m.vertices) for m in meshes)==sorted([8704,5124,9276,3388,4234,1846])
    else:
        assert count>50000
