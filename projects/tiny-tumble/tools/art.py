"""Original toy scenery and mascot. Run with Blender 4.3 in background mode.
All geometry, materials, lights and camera positions are generated here.
Use -- --scene bay --output path.png (or --scene duck / balloon).
"""

import bpy
import math
import argparse
import sys
import random
from mathutils import Vector

cli = argparse.ArgumentParser()
cli.add_argument("--scene", default="bay")
cli.add_argument("--output", required=True)
cli.add_argument("--quality", type=int, default=12)
cli.add_argument("--size", type=int, default=2160)
args = cli.parse_args(sys.argv[sys.argv.index("--") + 1 :])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = args.quality
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 4
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 2
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.film_transparent = True
scene.render.filepath = args.output
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("Sea breeze")
scene.world.use_nodes = True
ambient = scene.world.node_tree.nodes.get("Background")
ambient.inputs[0].default_value = (0.74, 0.87, 1, 1)
ambient.inputs[1].default_value = 0.86
rng = random.Random(7331)
pi = math.pi
tau = pi * 2
uniform = rng.uniform
choose = rng.choice

materials = {}


def color(rgb):
    return tuple(((int(rgb[s : s + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for s in (0, 2, 4)) + (1,)


def plastic(tone, rough=0.44):
    if (tone, rough) in materials:
        return materials[tone, rough]
    mat = bpy.data.materials.new(tone)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = color(tone)
    bsdf.inputs["Roughness"].default_value = rough
    materials[tone, rough] = mat
    return mat


def finish(obj, tone, bevel=0, smooth=False, rot=(0, 0, 0), rough=0.44):
    obj.rotation_euler = rot
    obj.data.materials.append(plastic(tone, rough))
    if bevel:
        mod = obj.modifiers.new("Moulded edge", "BEVEL")
        mod.width = bevel
        mod.segments = 4
        mod.harden_normals = True
        obj.modifiers.new("Flat faces", "WEIGHTED_NORMAL")
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def pill(pos, dimensions, tone, r=0.16, rot=(0, 0, 0), rough=0.44):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    o = bpy.context.object
    # Keep local vertices in scene units for uniform bevels.
    for vert in o.data.vertices:
        vert.co.x *= dimensions[0]
        vert.co.y *= dimensions[1]
        vert.co.z *= dimensions[2]
    return finish(o, tone, min(r, min(dimensions) * 0.49), False, rot, rough)


def ball(pos, dims, tone, rot=(0, 0, 0), rough=0.44):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=1, location=pos)
    o = bpy.context.object
    o.scale = (dims,) * 3 if isinstance(dims, (float, int)) else dims
    return finish(o, tone, 0, True, rot, rough)


def peg(pos, r, h, tone, rim=0.06, rot=(0, 0, 0), taper=1, rough=0.44):
    bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=r, radius2=r * taper, depth=h, location=pos)
    return finish(bpy.context.object, tone, min(rim, 0.45 * r, 0.45 * h), False, rot, rough)


def hoop(pos, r, t, tone, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=r, minor_radius=t, major_segments=48, minor_segments=12, location=pos
    )
    return finish(bpy.context.object, tone, 0, True, rot)


def camera(target, width, ratio=1, pitch=0.24, yaw=0):
    aim = Vector(target)
    d = Vector((math.sin(yaw) * math.cos(pitch), -math.cos(yaw) * math.cos(pitch), math.sin(pitch)))
    bpy.ops.object.camera_add(location=aim + d * 90)
    c = bpy.context.object
    c.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    c.data.type = "ORTHO"
    c.data.ortho_scale = width
    c.data.clip_end = 300
    scene.camera = c
    scene.render.resolution_x = args.size
    scene.render.resolution_y = round(args.size / ratio)


def light(pos, power, tint, size, kind="AREA"):
    bpy.ops.object.light_add(type=kind, location=pos)
    lamp = bpy.context.object
    lamp.rotation_euler = (-Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    lamp.data.energy = power
    lamp.data.color = tint
    if kind == "SUN":
        lamp.data.angle = size
    else:
        lamp.data.shape = "DISK"
        lamp.data.size = size


cream = "fff8da"
ivory = "fffdf4"
lemon = "ffcb22"
red = "f64939"
blue = "238fe0"
navy = "163851"
mint = "19cc98"
cocoa = "984733"
pink = "ff788e"
apricot = "ff9518"
aqua = "20c8d3"


def tuft(x, y, z, s, colors):
    for dx, dy, h in [(-0.49, 0.07, 0.67), (0.48, 0.1, 0.78), (0, -0.05, 1.15)]:
        ball((x + dx * s, y + dy * s, z + h * s * 0.23), (0.61 * s, 0.55 * s, h * s * 0.65), choose(colors))


def tree(x, y, z, s, kind):
    peg((x, y, z + 0.57 * s), 0.145 * s, 1.15 * s, cocoa, taper=0.8)
    green = choose(["38c980", "80df52", "38de8c", "3ebf79", "6cca47", "91d935"])
    if kind == 0:
        ball((x, y, z + 1.58 * s), (0.78 * s, 0.74 * s, 1.1 * s), green)
        for dx, dz in [(-0.27, 0.47), (-0.34, -0.3), (0.24, 0.11)]:
            ball((x + s * dx, y - s * 0.67, z + s * (1.58 + dz)), 0.11 * s, choose([lemon, apricot]))
    elif kind == 1:
        for i in range(3):
            peg(
                (x, y, z + s * (1.03 + i * 0.56)),
                s * (1 - 0.15 * i),
                1.48 * s,
                ["1ba87e", "20c888", "49d995"][i],
                0.23 * s,
                taper=0.1,
            )
    else:
        tuft(x, y, z + 0.81 * s, s, [green, green, "67d858"])


def house(x, y, z, s, wall, roof, floors=1):
    def box(dx, dy, dz, w, d, h, col, r=0.11, tilt=0):
        pill((x + dx * s, y + dy * s, z + dz * s), (w * s, d * s, h * s), col, r * s, (0, tilt, 0))

    height = 1.45 * floors + 0.35
    box(0, 0, height / 2, 2.4, 1.9, height, wall)
    box(0, 0, 0.12, 2.52, 1.98, 0.22, cream)
    box(0.63, 0.15, height + 0.83, 0.43, 0.47, 0.99, cream)
    box(0.63, 0.15, height + 1.36, 0.57, 0.57, 0.18, roof)
    a = 0.58
    box(0, 0, height, 0.99, 1.82, 0.99, wall, 0.09, pi / 4)
    for direction in [-1, 1]:
        box(0.68 * direction, 0, height + 0.38, 1.91, 2.27, 0.41, roof, 0.14, a * direction)
        for i in range(floors):
            box(0.69 * direction, -0.969, 0.91 + 1.44 * i, 0.61, 0.12, 0.81, ivory)
            box(0.69 * direction, -1.03, 0.91 + 1.44 * i, 0.45, 0.08, 0.61, "408abe")
            box(0.69 * direction, -1.085, 0.91 + 1.44 * i, 0.06, 0.04, 0.66, ivory)
    box(0, -0.985, 0.65, 0.56, 0.14, 1.32, roof)
    ball((x + 0.14 * s, y - 1.08 * s, z + 0.57 * s), 0.07 * s, lemon)
    if floors > 1:
        box(0, -0.99, 1.55, 2.5, 0.17, 0.16, cream)
    peg((x, y - 0.95 * s, z + (height + 0.19) * s), 0.195 * s, 0.11 * s, roof, 0.04, (pi / 2, 0, 0))


def island(x, y, r, buildings=False):
    for dz, m, h, tone in [
        (-0.12, 1.045, 0.33, "adf8ed"),
        (0.015, 1, 0.44, "f7c86b"),
        (0.21, 0.965, 0.56, "96e16e"),
    ]:
        peg((x, y, dz), r * m, h, tone, 0.23)
    for i in range(12):
        a = 2 * pi * i / 12
        dx = r * math.cos(a) * 0.8
        dy = r * math.sin(a) * 0.8
        if i % 3 == 0:
            tree(x + dx, y + dy, 0.45, uniform(0.58, 1.07), rng.randrange(3))
        else:
            tuft(x + dx, y + dy, 0.45, uniform(0.38, 0.82), ["68cf52", "4acf75", "abe649"])
    if buildings == 2:
        for i in range(4):
            peg(
                (x, y, 0.48 + (i + 0.5) * 1.02),
                1.22 - 0.131 * i,
                1.02,
                [ivory, red][i % 2],
                0.09,
                taper=0.9,
            )
        peg((x, y, 4.56), 1.08, 0.24, navy)
        peg((x, y, 5.1), 0.68, 0.98, lemon)
        for i in range(6):
            peg((x + 0.67 * math.sin(i * pi / 3), y + 0.67 * math.cos(i * pi / 3), 5.1), 0.067, 0.95, navy)
        peg((x, y, 5.83), 1.06, 0.77, red, 0.15, taper=0.11)
        ball((x, y, 6.21), 0.18, lemon)
        for i in range(3):
            peg((x, y - 1.02 + 0.13 * i, 1.82 + i * 1.02), 0.17, 0.3, navy, 0.07, (pi / 2, 0, 0))
    elif buildings == 3:
        peg((x, y, 2.19), 1.43, 3.49, "fee7ae", 0.15, taper=0.65)
        peg((x, y, 4.53), 1.47, 1.46, "f16d5d", 0.2, taper=0.11)
        pill((x, y - 1.28, 1.1), (0.74, 0.24, 1.25), cocoa, 0.11)
        for i in range(4):
            a = i * pi / 2 + 0.49
            pill(
                (x + 1.28 * math.sin(a), y - 1.61, 3.87 + 1.28 * math.cos(a)),
                (0.59, 0.18, 2.46),
                ivory,
                0.09,
                (0, a, 0),
            )
            pill(
                (x + 2.19 * math.sin(a), y - 1.716, 3.87 + 2.19 * math.cos(a)),
                (0.59, 0.08, 0.42),
                "f59664",
                0.04,
                (0, a, 0),
            )
        peg((x, y - 1.63, 3.87), 0.35, 0.61, red, 0.09, (pi / 2, 0, 0))
    elif buildings:
        house(x - r * 0.28, y + 0.49, 0.46, 1.15, "ffdc84", choose([red, "e75452"]), 2)
        house(x + r * 0.31, y, 0.46, 1, "f9fbea", choose([blue, aqua, pink]), 1)
    else:
        for i in range(3):
            tree(
                x + uniform(-0.39, 0.39) * r,
                y + uniform(-0.35, 0.35) * r,
                0.45,
                uniform(1.02, 1.74),
                rng.randrange(2),
            )


def puff(x, y, z, r):
    for dx, dy, dz, w, h in [
        (0, 0, 0.23, 1.4, 0.23),
        (-0.63, -0.04, 0.36, 0.53, 0.46),
        (0.02, 0.14, 0.61, 0.72, 0.71),
        (0.68, 0, 0.32, 0.59, 0.42),
    ]:
        ball((x + r * dx, y + r * dy, z + r * dz), (r * w, r * 0.51, r * h), "fffefa")


def bay():
    camera((0, 0, 5), 48, 1.6)
    light((-12, -19, 32), 3.7, (1, 0.89, 0.71), 0.35, "SUN")
    light((16, 13, 22), 2.1, (0.8, 0.92, 1), 0.55, "SUN")
    pill((0, -31, -0.33), (90, 92, 0.55), "39cedf", 0.2, rough=0.37)
    # Rounded silhouettes on the horizon.
    for i, x in enumerate([-25, -20, -16, -11, -7, 0, 7, 11, 16, 21, 25]):
        w = uniform(2.75, 5.6)
        h = uniform(2.5, 6.5) if abs(x) > 5 else 2.4
        ball((x, 18, 0), (w, 4.9, h), choose(["68d9ce", "79d8d4", "8dded4", "80ded8"]))
    for i, x in enumerate([-22, -14, -8.2, -3.4, 3.8, 10.3, 17.4, 22]):
        ball(
            (x, 12, -0.22),
            (uniform(2.3, 4.6), 4, uniform(1.34, 4.33)),
            choose(["6fdda4", "4dd7a2", "87e898"]),
        )
    # A line of little houses and a pair of toy islands frame the board.
    for p in [
        (-21, 1.5, 6, 1),
        (-13, 7.4, 4.33, 3),
        (-6.4, 7, 2.52, 0),
        (7.75, 7, 4, 1),
        (15.5, 0.21, 5.2, 2),
        (23, 4, 5.1, 0),
        (-18, -19.5, 5.6, 0),
        (22, -24, 6.6, 0),
    ]:
        island(*p)
    for x, z, r in [
        (-22, 7.1, 2.9),
        (-15, 12.4, 2.25),
        (-10, 8.3, 2.1),
        (-5.2, 11.9, 1.35),
        (5.4, 9.8, 1.77),
        (11.4, 12.7, 2.25),
        (17.2, 8, 2.9),
        (23, 13.2, 2.37),
    ]:
        puff(x, 7, z, r)
    for i in range(182):
        x = uniform(-25, 25)
        y = uniform(-46, 14)
        w = uniform(0.29, 1.45)
        pill(
            (x, y, -0.044),
            (w, 0.22, 0.035),
            choose(["82edee", "7cedeb", "5be5ec", "23b5d8", "73dfef"]),
            0.09,
        )
        if i % 10 == 0:
            ball((x + w * 0.55, y, -0.08), (0.25, 0.17, 0.2), "d9ffff")
    # Model pier posts; no humans or vehicles in the play area.
    for x, y in [(-13, -1.9), (15.5, -9.86)]:
        for i in range(11):
            pill((x, y + 0.55 * i, 0.22), (2, 0.52, 0.28), choose(["f2ab53", "f7b962", "f6bd6c"]), 0.07)
        for dx in [-0.88, 0.88]:
            peg((x + dx, y, 0.53), 0.19, 1.2, cocoa)
            peg((x + dx, y, 1.13), 0.24, 0.17, cream)


def star(x, y, z, r, tone):
    vertices = []
    for side in [-0.24, 0.24]:
        for i in range(10):
            a = i * pi / 5
            k = r * (0.53 if i % 2 else 1)
            vertices.append((x + k * math.sin(a), y + side * r, z + k * math.cos(a)))
    faces = [tuple(range(9, -1, -1)), tuple(range(10, 20))]
    for i in range(10):
        j = (i + 1) % 10
        faces.append((i, j, 10 + j, 10 + i))
    m = bpy.data.meshes.new("Soft star")
    m.from_pydata(vertices, [], faces)
    obj = bpy.data.objects.new("Soft star", m)
    scene.collection.objects.link(obj)
    finish(obj, tone, r * 0.105)


def softbox():
    light((-4, -5, 7), 850, (1, 0.90, 0.72), 5)
    light((5, -2, 3), 430, (0.79, 0.89, 1), 4)
    light((0.5, 4, 5), 680, (1, 0.91, 0.64), 3)
    ambient.inputs[1].default_value = 0.53


def duck():
    camera((0, 0, 1.99), 4.61, 1, 0.215, -0.32)
    softbox()
    gold = "ffcd13"
    plum = "411514"
    # Rounded body and little feet.
    ball((0, 0.20, 0.99), (1.17, 1.08, 0.93), gold, rough=0.31)
    ball((0.09, -0.13, 0.81), (0.93, 0.94, 0.68), "ffe36c")
    for sign in [-1, 1]:
        ball((sign * 0.59, -0.48, 0.25), (0.49, 0.6, 0.23), apricot, (0, 0.03 * sign, 0.12 * sign), 0.31)
    ball((-0.98, -0.26, 1.18), (0.39, 0.6, 0.76), gold, (0.31, 0.23, -0.2), 0.29)
    ball((1.22, -0.34, 1.64), (0.41, 0.58, 0.89), gold, (0.29, 0.62, 0.2), 0.29)
    hoop((0, 0, 1.55), 0.975, 0.15, "22c9b5")
    pill((-0.14, -1.05, 1.51), (0.55, 0.22, 0.44), "efffff", 0.11, (0, 0.18, 0))
    pill((-0.14, -1.177, 1.53), (0.35, 0.06, 0.19), "1f96c5", 0.05, (0, 0.16, 0))
    # Beak, cheeks and eyes.
    ball((0, -0.05, 2.39), (1.36, 1.27, 1.18), gold, rough=0.34)
    for sign in [-1, 1]:
        ball((sign * 0.55, -1.214, 2.41), (0.127, 0.092, 0.198), plum, rough=0.19)
        ball((sign * 0.55 - 0.027, -1.299, 2.49), 0.044, ivory)
        ball((sign * 0.88, -1.029, 2.14), (0.204, 0.064, 0.112), "ff724f", (0, 0, 0.67 * sign))
    ball((0, -1.398, 2.027), (0.462, 0.342, 0.145), "f45706", rough=0.29)
    ball((0, -1.504, 2.13), (0.458, 0.27, 0.097), plum)
    ball((0, -1.736, 2.093), (0.3, 0.074, 0.04), "ff6a62")
    ball((0, -1.443, 2.225), (0.513, 0.382, 0.149), "ff8714", rough=0.24)
    # Mandarin-orange wind-up hat with a star badge.
    hat = "ff5615"
    ball((0, 0.02, 3.03), (1.345, 1.24, 0.94), hat, rough=0.25)
    ball((0, -0.21, 3.04), (1.54, 1.57, 0.147), hat, rough=0.27)
    ball((0, 0.04, 3.17), (0.17, 1.23, 0.867), "ff7115", rough=0.26)
    for sign in [-1, 1]:
        ball((sign * 0.64, 0.04, 3.15), (0.13, 1.10, 0.739), "ff7220", (0, sign * 0.39, 0), 0.25)
    peg((0, -1.205, 3.386), 0.363, 0.146, ivory, 0.062, (pi / 2 - 0.18, 0, 0))
    star(0, -1.31, 3.38, 0.305, "ff6429")


def balloon():
    camera((0, 0, 2.59), 5.66, 1, 0.066, -0.145)
    softbox()
    # Overlapping gores produce a scalloped striped canopy.
    for i in range(12):
        a = i * tau / 12
        x = math.sin(a)
        y = -math.cos(a)
        ball((1.03 * x, 1.03 * y, 3.43), (0.449, 0.545, 1.54), [red, ivory][i % 2], (0.315, 0, a), 0.46)
    ball((0, 0, 3.48), (1.34, 1.34, 1.54), red)
    peg((0, 0, 4.98), 0.28, 0.17, lemon)
    peg((0, 0, 1.98), 0.64, 0.27, lemon, 0.09, taper=1.44)
    for sign in [-1, 1]:
        pill((0.46 * sign, 0, 1.38), (0.066, 0.069, 1.42), navy, 0.02, (0, 0.191 * sign, 0))
    pill((0, 0, 0.485), (0.91, 0.78, 0.59), "c97428", 0.15)
    pill((0, 0, 0.76), (1.04, 0.89, 0.2), lemon, 0.08)
    for i in range(-2, 3):
        pill((i * 0.155, -0.39, 0.46), (0.04, 0.022, 0.38), "ffab39", 0.01)
    peg((0, -1.62, 3.42), 0.477, 0.1, ivory, 0.04, (pi / 2, 0, 0))
    star(0, -1.709, 3.42, 0.405, lemon)


{"duck": duck, "balloon": balloon, "bay": bay}[args.scene]()
bpy.ops.render.render(write_still=True)
