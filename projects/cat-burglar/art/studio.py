"""Small original modelling toolbox. Blender local units, Z up, -Y forward."""

import bpy
import math
import random
from math import pi, tau, cos, sin, radians
from mathutils import Vector

S = bpy.context.scene
A, E = radians(30), radians(38)
frames = []
materials = {}
shapes = {}


def v(a):
    return Vector(a)


def srgb(c):
    if not isinstance(c, str):
        return c
    c = c.lstrip("#")
    if len(c) == 3:
        c = "".join(q * 2 for q in c)
    return tuple(((int(c[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4))


def mat(c, rough=0.54, metal=0, emit=0, spec=0.34):
    if isinstance(c, bpy.types.Material):
        return c
    key = (c, rough, metal, emit, spec)
    if key in materials:
        return materials[key]
    m = bpy.data.materials.new("clay-" + str(c))
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*srgb(c), 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    p.inputs["Specular IOR Level"].default_value = spec
    if emit:
        p.inputs["Emission Color"].default_value = (*srgb(c), 1)
        p.inputs["Emission Strength"].default_value = emit
    m.diffuse_color = (*srgb(c), 1)
    materials[key] = m
    return m


def fabric(c, scale=65, strength=0.18, rough=0.78):
    key = ("fabric", c, scale, strength, rough)
    if key in materials:
        return materials[key]
    m = mat(c, rough).copy()
    n = m.node_tree.nodes
    links = m.node_tree.links
    coords = n.new("ShaderNodeTexCoord")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 2
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = 0.018
    links.new(coords.outputs["Object"], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], n.get("Principled BSDF").inputs["Normal"])
    materials[key] = m
    return m


def wood(c, c2, axis=0, scale=3):
    key = ("wood", c, c2, axis, scale)
    if key in materials:
        return materials[key]
    m = mat(c, 0.46).copy()
    n, links = m.node_tree.nodes, m.node_tree.links
    coords = n.new("ShaderNodeTexCoord")
    stretch = n.new("ShaderNodeVectorMath")
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = [(0.5 if i == axis else 8) for i in range(3)]
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 2
    noise.inputs["Roughness"].default_value = 0.4
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*srgb(c), 1)
    ramp.color_ramp.elements[1].color = (*srgb(c2), 1)
    ramp.color_ramp.elements[0].position = 0.28
    ramp.color_ramp.elements[1].position = 0.76
    links.new(coords.outputs["Object"], stretch.inputs[0])
    links.new(stretch.outputs[0], noise.inputs["Vector"])
    links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs[0], n.get("Principled BSDF").inputs["Base Color"])
    materials[key] = m
    return m


def reset(seed=45):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global S
    S = bpy.context.scene
    materials.clear()
    shapes.clear()
    frames.clear()
    random.seed(seed)


def create(name, data, pos, rot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(o)
    o.location = pos
    o.rotation_euler = rot
    o.parent = parent or (frames[-1] if frames else None)
    return o


def group(pos=(0, 0, 0), rot=(0, 0, 0), scale=1, name="group"):
    g = create(name, None, pos, rot)
    g.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    frames.append(g)
    return g


def end():
    return frames.pop()


def mesh(pos, verts, faces, color, rot=(0, 0, 0), smooth=True, name="shape", key=None):
    if key is not None and key in shapes:
        return create(name, shapes[key], pos, rot)
    m = bpy.data.meshes.new(name)
    m.from_pydata(verts, [], faces)
    m.update()
    m.materials.append(mat(color))
    if smooth:
        for p in m.polygons:
            p.use_smooth = True
    if key is not None:
        shapes[key] = m
    return create(name, m, pos, rot)


def finish(o, bevel=0, seg=3, sub=0, normals=True):
    if bevel:
        b = o.modifiers.new("edge", "BEVEL")
        b.width = bevel
        b.segments = seg
        b.harden_normals = True
    if sub:
        s = o.modifiers.new("soften", "SUBSURF")
        s.levels = s.render_levels = sub
    elif bevel and normals:
        n = o.modifiers.new("normals", "WEIGHTED_NORMAL")
        n.keep_sharp = True
    return o


def box(pos, size, c, b=0.03, rot=(0, 0, 0), seg=3, name="box"):
    x, y, z = [q / 2 for q in size]
    key = ("b", tuple(size), c)
    vs = [
        (-x, -y, -z),
        (x, -y, -z),
        (x, y, -z),
        (-x, y, -z),
        (-x, -y, z),
        (x, -y, z),
        (x, y, z),
        (-x, y, z),
    ]
    fs = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return finish(mesh(pos, vs, fs, c, rot, False, name, key), min(b, min(x, y, z) * 0.995), seg)


def pow_s(x, a):
    return math.copysign(abs(x) ** a, x)


def oval(pos, radii, c, rot=(0, 0, 0), exp=1, n=24, h=None, reshape=None, name="oval"):
    """Radii, latitude and longitude shape exponents, optional custom deformation."""
    if isinstance(radii, (int, float)):
        radii = (radii,) * 3
    if isinstance(exp, (int, float)):
        exp = (exp, exp)
    h = h or max(8, n // 2)
    key = ("o", tuple(radii), c, tuple(exp), n, h) if not reshape else None
    if key and key in shapes:
        return create(name, shapes[key], pos, rot)
    a, b = exp
    vs, fs = [], []
    for j in range(1, h):
        u = pi * (j / h - 0.5)
        r, z = pow_s(cos(u), a), pow_s(sin(u), a)
        for k in range(n):
            t = k * tau / n
            x, y = r * pow_s(cos(t), b), r * pow_s(sin(t), b)
            xyz = reshape(x, y, z) if reshape else (x, y, z)
            vs.append(tuple(xyz[i] * radii[i] for i in range(3)))
            if j > 1:
                i = (j - 2) * n
                nxt = (k + 1) % n
                fs.append((i + k, i + nxt, i + nxt + n, i + k + n))
    for s in (-1, 1):
        xyz = reshape(0, 0, s) if reshape else (0, 0, s)
        pole = len(vs)
        vs.append(tuple(xyz[i] * radii[i] for i in range(3)))
        i = 0 if s < 0 else (h - 2) * n
        for k in range(n):
            nxt = (k + 1) % n
            fs.append((i + nxt, i + k, pole) if s < 0 else (i + k, i + nxt, pole))
    return mesh(pos, vs, fs, c, rot, True, name, key)


def profile(pos, levels, c, rot=(0, 0, 0), n=32, b=0, sub=0, name="vessel", cap=True):
    """Lathe a path of (z, radius, [y radius, center x, center y])."""
    vs, fs = [], []
    for j, lev in enumerate(levels):
        z, r, *etc = lev
        ry, cx, cy = etc + [r, 0, 0][len(etc) :]
        for k in range(n):
            a = k * tau / n
            vs.append((cx + r * cos(a), cy + ry * sin(a), z))
            if j:
                i = (j - 1) * n
                nxt = (k + 1) % n
                fs.append((i + k, i + nxt, i + nxt + n, i + k + n))
    if cap:
        fs.append(list(reversed(range(n))))
        fs.append(list(range(len(vs) - n, len(vs))))
    obj = mesh(pos, vs, fs, c, rot, True, name)
    if cap:
        for p in obj.data.polygons[-2:]:
            p.use_smooth = False
    return finish(obj, b, 3, sub)


def cyl(pos, r, h, c, b=0.01, rot=(0, 0, 0), n=32, r2=None, name="cylinder"):
    r2 = r if r2 is None else r2
    return profile(pos, [(-h / 2, r), (h / 2, r2)], c, rot, n, min(b, r * 0.85, h * 0.48), name=name)


def stick(a, b, r, c, top=None, bevel=0.012, n=16):
    axis = v(b) - v(a)
    return cyl(
        (v(b) + v(a)) / 2, r, axis.length, c, bevel, axis.to_track_quat("Z", "Y").to_euler(), n, top
    )


def bead(a, b, r, c, n=20):
    axis = v(b) - v(a)
    return oval(
        (v(b) + v(a)) / 2,
        (r, r, axis.length / 2 + r * 0.62),
        c,
        axis.to_track_quat("Z", "Y").to_euler(),
        n=n,
    )


def tube(points, radius, c, radii=None, loop=False, smooth=True, res=4, name="pipe"):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.resolution_u = res
    cu.bevel_depth = radius
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    seg = cu.splines.new("BEZIER" if smooth else "POLY")
    vs = seg.bezier_points if smooth else seg.points
    vs.add(len(points) - 1)
    seg.use_cyclic_u = loop
    for i, p in enumerate(points):
        vs[i].co = p if smooth else (*p, 1)
        if smooth:
            vs[i].handle_left_type = vs[i].handle_right_type = "AUTO"
        if radii:
            vs[i].radius = radii[i]
    cu.materials.append(mat(c))
    return create(name, cu, (0, 0, 0))


def hoop(pos, r, thickness, c, rot=(0, 0, 0), ratio=1, n=24):
    group(pos, rot)
    o = tube(
        [(r * cos(tau * i / n), r * ratio * sin(tau * i / n), 0) for i in range(n)],
        thickness,
        c,
        loop=True,
        res=2,
    )
    end()
    return o


def camera(target, width, pixels, a=A, elev=E, lens=None, distance=30, dof=0):
    camera_data = bpy.data.cameras.new("eye")
    camera_data.type = "ORTHO" if not lens else "PERSP"
    if lens:
        camera_data.lens = lens
    else:
        camera_data.ortho_scale = width
    offset = v((sin(a) * cos(elev), -cos(a) * cos(elev), sin(elev))) * distance
    S.camera = create("eye", camera_data, v(target) + offset, (pi / 2 - elev, 0, a))
    if dof:
        camera_data.dof.use_dof = True
        camera_data.dof.focus_distance = distance
        camera_data.dof.aperture_fstop = dof
        camera_data.dof.aperture_blades = 7
    S.render.resolution_x, S.render.resolution_y = pixels
    S.render.resolution_percentage = 100
    return S.camera


def light(kind, pos, energy, c="ffffff", size=2, target=(0, 0, 0), shadow=True):
    d = bpy.data.lights.new("light", kind)
    d.energy = energy
    d.color = srgb(c)
    if kind == "AREA":
        d.shape = "DISK"
        d.size = size
    elif kind == "SUN":
        d.angle = size
    else:
        d.shadow_soft_size = size
    d.use_shadow = shadow
    return create("light", d, pos, (v(target) - v(pos)).to_track_quat("-Z", "Y").to_euler())


def setup(
    samples=12, sky="fff0e0", strength=0.46, transparent=True, exposure=0, film="AgX", denoise=False
):
    S.render.engine = "CYCLES"
    S.cycles.samples = samples
    S.cycles.use_denoising = denoise and getattr(bpy.app.build_options, "openimagedenoise", False)
    S.cycles.use_adaptive_sampling = True
    S.cycles.adaptive_threshold = 0.035
    S.cycles.max_bounces = 5
    S.cycles.diffuse_bounces = 3
    S.cycles.glossy_bounces = 2
    S.cycles.transparent_max_bounces = 8
    S.cycles.sample_clamp_indirect = 4
    S.render.film_transparent = transparent
    S.render.image_settings.file_format = "PNG"
    S.render.image_settings.color_mode = "RGBA"
    S.render.image_settings.color_depth = "8"
    S.view_settings.view_transform = film
    if film == "AgX":
        S.view_settings.look = "AgX - Medium High Contrast"
    S.view_settings.exposure = exposure
    S.world = bpy.data.worlds.new("sky")
    S.world.use_nodes = True
    bg = S.world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (*srgb(sky), 1)
    bg.inputs["Strength"].default_value = strength


def render(path):
    assert not frames, [o.name for o in frames]
    S.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
