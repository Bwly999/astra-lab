"""Export the six library meshes after editing the supplied .blend.
Run with Blender -b art/observatory.blend -P tools/export_models.py.
Append -- art/models.json to write the runtime asset directly.
"""
from pathlib import Path
import json
import sys

import bpy

root = Path(__file__).resolve().parents[1]
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
destination = (root / (args[0] if args else 'work/edited-models.json')).resolve()
if destination.suffix != '.json':
    raise ValueError('Choose a .json output file')
destination.parent.mkdir(parents=True, exist_ok=True)
graph = bpy.context.evaluated_depsgraph_get()
models = {}


def channel(value):
    return round(max(0.0, min(1.0, value)) ** (1.0 / 2.2) * 255)


def encode(mesh):
    mesh.calc_loop_triangles()
    if not mesh.loop_triangles or not mesh.materials:
        raise ValueError(mesh.name + ' needs triangles and assigned material colours')
    palette = [
        bytes(channel(c) for c in material.diffuse_color[:3]).hex()
        for material in mesh.materials
    ]
    groups = {colour: [] for colour in palette}
    for face in mesh.loop_triangles:
        groups[palette[face.material_index]].extend(face.vertices)
    coords = []
    for vertex in mesh.vertices:
        # Object transforms arrange the studio preview. Only local vertices
        # and the effects of mesh modifiers belong in the runtime model.
        x, z, y = vertex.co
        coords.extend(round(component * 1000) for component in (x, y, -z))
    return [coords, groups]


for name in ('tern', 'meridian', 'iris', 'cupola', 'skiff', 'compass'):
    obj = bpy.data.objects[name].evaluated_get(graph)
    try:
        models[name] = encode(obj.to_mesh())
    finally:
        obj.to_mesh_clear()

encoded = json.dumps(models, separators=(',', ':')) + '\n'
temporary = destination.with_suffix('.json.tmp')
temporary.write_bytes(encoded.encode('utf-8'))
temporary.replace(destination)
print('Exported', len(models), 'meshes to', destination.name, 'in', len(encoded), 'bytes')
