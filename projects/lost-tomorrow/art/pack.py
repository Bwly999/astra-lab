"""Export the four scenes as portable, editable .blend source.

    blender -b -t 1 --factory-startup --disable-autoexec -P art/pack.py

Reads only the project's own generated files, after expedition.py and relics.py.
"""
from pathlib import Path
import bpy
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'art'/'scenes'
OUT.mkdir(parents=True,exist_ok=True)
for name in ('arrival','survey','wake','relics'):
    input_file=ROOT/'.work'/'renders'/(name+'.blend')
    bpy.ops.wm.open_mainfile(filepath=str(input_file),load_ui=True,use_scripts=False)
    scene=bpy.context.scene
    # Blender serializes the entire fixed-length field, including unused bytes.
    scene.render.filepath='//'+(' '*400)
    scene.render.filepath='//renders/'+name+'.webp'
    bpy.context.preferences.filepaths.save_version=0
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                if space.type=='VIEW_3D':
                    space.overlay.show_overlays=False
                    space.shading.color_type='MATERIAL'
                    space.region_3d.view_perspective='CAMERA'
                if space.type=='FILE_BROWSER' and space.params:
                    space.params.directory=b'//'+b' '*400
                    space.params.directory=b'//'
    assert len(bpy.data.libraries)==0 and len(bpy.data.texts)==0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(name+'.blend')),relative_remap=False,compress=True)
