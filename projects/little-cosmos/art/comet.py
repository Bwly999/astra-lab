"""Create the game's original frozen comet. Run with Blender in background."""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector, noise

RNG = random.Random(87871)
noise.seed_set(42)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.world = bpy.data.worlds.new("Deep space")
scene.world.color = (0.015, 0.025, 0.065)
scene.render.engine = "CYCLES"
scene.cycles.samples = 64
scene.cycles.use_denoising = False
scene.cycles.seed = 27
scene.cycles.max_bounces = 4
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = 512
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"


def material(name, color, roughness, strength=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    node = mat.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value = (*color, 1)
    node.inputs["Roughness"].default_value = roughness
    node.inputs["Metallic"].default_value = 0.22
    node.inputs["Emission Color"].default_value = (*color, 1)
    node.inputs["Emission Strength"].default_value = strength
    return mat


rock = material("Basalt ice", (0.12, 0.27, 0.46), .71)
frost = material("Rime", (.35, .61, .75), .52)
glass = material("Blue ice", (.18, .74, .97), .22, .14)
seam = material("Frozen fissure", (.44, .9, 1), .26, .6)
dust = material("Carbon", (.025, .055, .11), .74)

pits = []
for i in range(28):
    normal = Vector([RNG.gauss(0, 1) for _ in range(3)]).normalized()
    pits.append((normal, RNG.uniform(.055, .28)))


def surface(n):
    radius = 1.0 + .25 * noise.noise(n * 1.51) + .13 * noise.noise(n * 3)
    radius += .065 * noise.noise(n * 8) + .042 * noise.noise(n * 21)
    for normal, width in pits:
        d = (normal - n).length / width
        if d < 1.23:
            radius += width * (.12 * math.exp(-((d - .98) / .12) ** 2)
                               - .44 * max(0, 1 - d * d))
    return Vector((n.x, n.y * .79, n.z * .875)) * radius


bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1)
obj = bpy.context.object
obj.name = "Eroded nucleus"
mesh = obj.data
for mat in (rock, frost, glass, seam, dust):
    mesh.materials.append(mat)
for v in mesh.vertices:
    v.co = surface(v.co.normalized())
mesh.update()
for face in mesh.polygons:
    c = face.center
    band = noise.noise(c * 3.8) + noise.noise(c * 18) * .23
    face.material_index = 1 if band > .18 else 0 if band > -.08 else 4
    if abs(band) < .025:
        face.material_index = 3 if abs(band) < .01 else 2

# Small prismatic crystals grow outwards in scattered clusters.
for cluster in range(24):
    n = Vector([RNG.gauss(0, 1) for _ in range(3)]).normalized()
    for i in range(RNG.randint(3, 9)):
        axis = (n + Vector([RNG.gauss(0, .085) for _ in range(3)])).normalized()
        start = surface(axis) - axis * .052
        length = RNG.uniform(.07, .25)
        width = RNG.uniform(.018, .07)
        verts = []
        for z, scale in ((0, 1), (length * .76, .79), (length, .11)):
            for j in range(5):
                ang = j * math.tau / 5
                verts.append((width * scale * math.cos(ang), width * scale * math.sin(ang), z))
        faces = [(i, i - i % 5 + (i + 1) % 5, i - i % 5 + (i + 1) % 5 + 5, i + 5)
                 for i in range(10)]
        faces.append((10, 11, 12, 13, 14))
        m = bpy.data.meshes.new("Ice prism")
        m.from_pydata(verts, [], faces)
        m.materials.append(glass)
        m.materials.append(seam)
        for face in list(m.polygons)[5:]:
            face.material_index = 1
        ice = bpy.data.objects.new("Prism", m)
        scene.collection.objects.link(ice)
        ice.location = start
        ice.rotation_euler = axis.to_track_quat("Z", "Y").to_euler()


def point_at(o):
    o.rotation_euler = (-o.location).to_track_quat("-Z", "Y").to_euler()


def light(name, location, color, watts, size):
    data = bpy.data.lights.new(name, "AREA")
    data.energy, data.color, data.shape, data.size = watts, color, "DISK", size
    lamp = bpy.data.objects.new(name, data)
    scene.collection.objects.link(lamp)
    lamp.location = location
    point_at(lamp)


light("Starlight", (-3.3, -2.6, 3.2), (.72, .93, 1), 680, 3)
light("Plasma", (2.2, 1.8, -1), (.21, .56, 1), 830, 2.4)
light("Dawn", (2.2, .4, 3.2), (1, .58, .42), 350, 1.8)
light("Bounce", (-2, 0, -2), (.45, .25, 1), 125, 2)
cam = bpy.data.cameras.new("Near flyby")
cam.type = "ORTHO"
cam.ortho_scale = 2.96
camera = bpy.data.objects.new("Camera", cam)
scene.collection.objects.link(camera)
scene.camera = camera
camera.location = (.22, -5.4, .73)
point_at(camera)
out = Path(sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "dist/comet.png")
out.parent.mkdir(parents=True, exist_ok=True)
scene.render.filepath = str(out.resolve())
bpy.ops.render.render(write_still=True)
