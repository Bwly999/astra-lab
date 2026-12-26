"""Validate editable assets by opening them in a clean Blender process.
blender --factory-startup -b -t 1 --python-exit-code 1 -P tests/models.py
"""
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[1]
files = sorted((root / 'art/blend').glob('*.blend'))
assert len(files) == 16
total = 0
for i, path in enumerate(files):
    assert path.stem.startswith(f'{i:02d}-')
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    assert scene.camera and scene.camera.data.type == 'ORTHO'
    assert scene.render.film_transparent and scene.render.filepath.startswith('//renders/')
    assert not bpy.data.libraries and not bpy.data.texts
    assert not [image for image in bpy.data.images if image.filepath]
    objects = [ob for ob in scene.objects if ob.type in ('MESH','CURVE')]
    assert len(objects) >= 20, path
    assert all(ob.active_material and ob.active_material.use_nodes for ob in objects)
    assert all(ob.parent and ob.parent.type == 'EMPTY' for ob in objects)
    material_count=len({ob.active_material.name for ob in objects})
    assert material_count>=5
    total += len(objects)
    print(path.name,len(objects),'parts',material_count,'used materials')
print('Verified',len(files),'independent scenes containing',total,'editable parts')
