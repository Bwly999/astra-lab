"""Verify the editable Blender library against the actual in-game mesh stream.
blender -b art/observatory.blend -t 1 --python-exit-code 1 -P tests/models.py
"""
from pathlib import Path
import bpy
import json

root = Path(__file__).resolve().parents[1]
expected = json.loads((root / 'art/models.json').read_text())
assert set(expected) == {'tern', 'meridian', 'iris', 'cupola', 'skiff', 'compass'}
assert not bpy.data.libraries
assert not any(img.filepath for img in bpy.data.images if img.source == 'FILE')
assert not bpy.data.texts
vertices = triangles = 0
for name, (coords, colours) in expected.items():
    obj = bpy.data.objects[name]
    mesh = obj.data
    mesh.calc_loop_triangles()
    actual = []
    for v in mesh.vertices:
        x, z, y = v.co
        actual.extend(round(i * 1000) for i in (x, y, -z))
    assert actual == coords, name + ' vertices'
    palette = [
        bytes(round(c ** (1 / 2.2) * 255) for c in mat.diffuse_color[:3]).hex()
        for mat in mesh.materials
    ]
    ids = {colour: [] for colour in palette}
    for tri in mesh.loop_triangles:
        ids[palette[tri.material_index]].extend(tri.vertices)
    assert ids == colours, name + ' triangles and material colours'
    vertices += len(mesh.vertices)
    triangles += len(mesh.loop_triangles)
    print(name, len(mesh.vertices), 'vertices', len(mesh.loop_triangles), 'triangles')
print(len(expected), 'objects match', vertices, 'vertices', triangles, 'triangles')
