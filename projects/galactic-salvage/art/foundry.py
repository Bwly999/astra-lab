"""Salvage foundry. Build original props from scratch and light the turntable in Blender.
blender -b -t 2 --factory-startup -P art/foundry.py -- --types 0 --views 0
All transforms are in metres, with Z up. Front faces look along -Y.
"""
import argparse
import math
from math import sin, cos, pi, radians as rad
import os
from pathlib import Path
import sys
import bpy
from mathutils import Vector, Matrix, Euler

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "work" / "frames"
OUT.mkdir(exist_ok=True, parents=True)
parser = argparse.ArgumentParser()
parser.add_argument('--types', default='all')
parser.add_argument('--views', default='all')
parser.add_argument('--size', type=int, default=480)
parser.add_argument('--samples', type=int, default=32)
parser.add_argument('--save', action='store_true', help='Save editable scenes while rendering')
parser.add_argument('--models-only', action='store_true', help='Build editable scenes without rendering')
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = args.samples
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 4
scene.render.resolution_x = scene.render.resolution_y = args.size
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new('Aquarium')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (.38,.52,.76,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .56
bpy.ops.object.camera_add()
camera = bpy.context.object
camera.name = 'Evidence Camera'
camera.data.type = 'ORTHO'
scene.camera = camera
def light(x,y,z,energy,size,color):
    bpy.ops.object.light_add(type='AREA',location=(x,y,z))
    o = bpy.context.object
    o.rotation_euler = (Vector((0,0,1))-o.location).to_track_quat('-Z','Y').to_euler()
    o.data.shape='DISK'
    o.data.energy=energy
    o.data.size=size
    o.data.color=color
light(-3,-4,6,510,4,(1,.85,.68))
light(4,-2,2,205,3,(.58,.83,1))
light(2,3,4,675,2,(.35,.96,1))
light(-3,2,2,400,2,(1,.46,.18))
light(0,-2,-2,62,2,(.98,.55,.36))

def linear(s):
    def decode(v):
        t = int(v,16)/255
        return t/12.92 if t<=.04045 else ((t+.055)/1.055)**2.4
    return tuple(decode(s[i:i+2]) for i in (0,2,4))+(1,)
def mat(name,tint,metal=.28,rough=.29,glow=0,enamel=False):
    m=bpy.data.materials.new(name)
    m.diffuse_color=linear(tint)
    m.use_fake_user=True
    m.use_nodes=True
    tree=m.node_tree
    p=tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=linear(tint)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    p.inputs['Coat Weight'].default_value=.24
    if glow:
        p.inputs['Emission Color'].default_value=linear(tint)
        p.inputs['Emission Strength'].default_value=glow
    if enamel:
        # Tiny paint stipple, with oxide patches around exposed edges.
        noise=tree.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=48
        noise.inputs['Detail'].default_value=3
        bump=tree.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.12
        bump.inputs['Distance'].default_value=.018
        tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
        tree.links.new(bump.outputs['Normal'],p.inputs['Normal'])
        ramp=tree.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position=.16
        ramp.color_ramp.elements[0].color=linear('462D30')
        ramp.color_ramp.elements[1].position=.235
        ramp.color_ramp.elements[1].color=linear(tint)
        tree.links.new(noise.outputs['Fac'],ramp.inputs[0])
        tree.links.new(ramp.outputs[0],p.inputs['Base Color'])
    return m
ink=mat('Tar','101527',.4,.37)
rubber=mat('Grip','222238',.12,.53)
blue=mat('Fuel','244261',.55,.25)
steel=mat('Titanium','80929D',.82,.24)
chrome=mat('Mirror','D2E0D7',.9,.19)
brass=mat('Brass','FFAC36',.72,.26)
copper=mat('Pipes','D86931',.67,.28)
red=mat('Tomato','E0372D',.29,.31,enamel=True)
orange=mat('Tangerine','FF6417',.3,.32,enamel=True)
yellow=mat('Marigold','FFB515',.32,.32,enamel=True)
cream=mat('Custard','F7E4AE',.29,.31,enamel=True)
white=mat('Porcelain','FFF9DE',.15,.32)
teal=mat('Glacier','019D9C',.32,.28,enamel=True)
mint=mat('Gelato','72E5C3',.26,.31,enamel=True)
green=mat('Pistachio','A5C739',.25,.32)
purple=mat('Grape','7645CE',.35,.3,enamel=True)
pink=mat('Rosella','FF5485',.26,.32,enamel=True)
cyan=mat('Phosphor','42FFF2',.15,.22,2.7)
amber=mat('Filament','FF8316',.16,.2,2.2)
rose=mat('Laser','FF2983',.1,.18,2.7)
screen=mat('Tube','044053',.36,.16,.1)
void=mat('Eclipse','100A28',.32,.12)
rx=(pi/2,0,0)
ry=(0,pi/2,0)
zero=(0,0,0)
group=None
def finish(o,m,r=zero,b=0,smooth=True):
    o.rotation_euler=r
    o.data.materials.append(m)
    if o.type=='MESH':
        if smooth:
            for f in o.data.polygons: f.use_smooth=True
        if b:
            mod=o.modifiers.new('Rolled edge','BEVEL')
            mod.width=b
            mod.segments=5 if b>.075 else 3
            mod.harden_normals=True
            o.modifiers.new('Face weighted','WEIGHTED_NORMAL')
    if group: o.parent=group
    return o
def box(p,d,m,b=.045,r=zero):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    o=bpy.context.object
    o.data.transform(Matrix.Diagonal((*d,1)))
    return finish(o,m,r,b)
def orb(p,d,m,r=zero):
    if isinstance(d,(int,float)): d=(d,d,d)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24,location=p)
    o=bpy.context.object
    o.data.transform(Matrix.Diagonal((*d,1)))
    return finish(o,m,r)
def cyl(p,a,h,m,r=zero,b=.014,n=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=a,depth=h,location=p)
    return finish(bpy.context.object,m,r,b)
def cone(p,a,c,h,m,r=zero,b=.02,n=48):
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=a,radius2=c,depth=h,location=p)
    return finish(bpy.context.object,m,r,b)
def ring(p,a,t,m,r=zero):
    bpy.ops.mesh.primitive_torus_add(major_segments=64,minor_segments=12,major_radius=a,minor_radius=t,location=p)
    return finish(bpy.context.object,m,r)
def cable(points,t,m,straight=False):
    curve=bpy.data.curves.new('Loom','CURVE')
    curve.dimensions='3D'
    curve.bevel_depth=t
    curve.bevel_resolution=3
    spline=curve.splines.new('POLY' if straight else 'BEZIER')
    nodes=spline.points if straight else spline.bezier_points
    nodes.add(len(points)-1)
    for node,p in zip(nodes,points):
        if straight: node.co=(*p,1)
        else:
            node.co=p
            node.handle_left_type=node.handle_right_type='AUTO'
    o=bpy.data.objects.new('Harness',curve)
    scene.collection.objects.link(o)
    return finish(o,m)
def beam(p,q,t,m):
    pp,qq=Vector(p),Vector(q)
    return cyl((pp+qq)*.5,t,(pp-qq).length,m,(qq-pp).to_track_quat('Z','Y').to_euler(),min(.01,t/3))
def bolt(x,y,z,r=.045):
    cyl((x,y,z),r,.032,chrome,rx,.008,8)
    box((x,y-.017,z),(r*1.3,.01,r*.24),ink,.004,(0,.45,0))
def dial(x,y,z,r,m=cream):
    cyl((x,y,z),r,.09,ink,rx)
    cyl((x,y-.05,z),r*.83,.12,m,rx)
    box((x-.016,y-.114,z+.012),(.032,.02,r*1.28),ink,.009,(0,-.45,0))
def disc(x,y,z,r,m):
    cyl((x,y,z),r,.04,m,rx,.008)
def vent(x,y,z,n=5):
    for i in range(n):
        box((x,y,z-i*.072),(.028,.44,.032),ink,.014)
def tag(x,y,z,w=.4):
    box((x,y,z),(w,.024,.16),cream,.012)
    for i,h in enumerate([2,1,1,2,1,1,3,1,1]):
        box((x+w*(i-4)/11,y-.014,z),(.014*h,.009,.09),ink,.002)
def antenna(p,q,m=red):
    beam(p,q,.023,chrome)
    beam(p,tuple(Vector(p).lerp(Vector(q),.34)),.043,brass)
    orb(q,.072,m)
def eyes(x,y,z,spacing=.2,m=cyan):
    for s in [-1,1]: orb((x+s*spacing,y,z),(.054,.043,.116),m)
def foot(x,y,z=.14):
    cone((x,y,z),.135,.114,.19,rubber)
    cyl((x,y,z+.09),.125,.077,brass)
def make_tv():
    # The in-house mascot, a rewind terminal with self-esteem problems.
    for s in [-1,1]:
        for f in [-1,1]: foot(.71*s,.38*f)
    box((0,0,.91),(2.1,1.29,1.45),orange,.255)
    box((0,.225,.91),(2.12,.14,1.34),brass,.063)
    box((0,.51,.91),(1.91,.44,1.27),red,.18)
    box((0,-.537,.91),(2.036,.34,1.37),cream,.165)
    box((-.182,-.69,.91),(1.51,.245,1.17),ink,.122)
    box((-.182,-.728,.91),(1.432,.215,1.092),steel,.107)
    box((-.182,-.77,.91),(1.35,.213,1.004),rubber,.105)
    box((-.182,-.805,.91),(1.27,.202,.926),screen,.1)
    for i in range(7):
        box((-.182,-.907,.61+i*.098),(1.075,.005,.008),teal,.002)
    eyes(-.182,-.926,.99,.227)
    cable([(-.32,-.937,.79),(-.183,-.94,.723),(-.048,-.937,.79)],.024,cyan)
    for s in [-1,1]:
        for k in [0,1]: box((-.18+.424*s+.06*k,-.924,.826),(.022,.012,.066),amber,.006,(0,.36,0))
    box((.748,-.692,.91),(.316,.155,1.055),blue,.075)
    for z,m in [(1.256,orange),(.971,cream)]: dial(.742,-.793,z,.128,m)
    for i in range(4): box((.745,-.774,.548+i*.062),(.21,.03,.032),ink,.014)
    for i in range(3): disc(.672+.073*i,-.78,.813,.021,[cyan,amber,red][i])
    for x in [-.923,.923]:
        for z in [.389,1.429]: bolt(x,-.685,z,.036)
    vent(1.043,-.15,1.235,8)
    tag(0,-.704,.306,.405)
    orb((-.05,0,1.628),(.296,.225,.134),rubber)
    for s in [-1,1]: antenna((-.05,0,1.686),(.66*s,.08,2.18-.097*s),red if s==1 else yellow)
    cable([(.73,0,.415),(1.123,.48,.324),(1.291,.164,.65),(1.056,.056,.765)],.047,rubber)
    cyl((1.046,.048,.782),.093,.098,brass,ry)
    box((0,.725,.93),(1.52,.045,.77),rubber,.02)
    for i in range(8): box((0,.751,.673+i*.075),(1.22,.04,.033),blue,.012)
    for s in [-1,1]:
        for z in [.608,1.246]: cyl((s*.693,.756,z),.035,.03,steel,rx)

def gallery(models):
    global group
    selected=list(range(len(models))) if args.types=='all' else [int(k) for k in args.types.split(',')]
    views=list(range(12)) if args.views=='all' else [int(k) for k in args.views.split(',')]
    if args.models_only: views=[]
    for i in selected:
        group=bpy.data.objects.new(models[i].__name__[5:],None)
        scene.collection.objects.link(group)
        models[i]()
        bpy.context.view_layer.update()
        deps=bpy.context.evaluated_depsgraph_get()
        points=[]
        for child in group.children:
            ob=child.evaluated_get(deps)
            mesh=ob.to_mesh()
            points.extend(ob.matrix_world @ v.co for v in mesh.vertices)
            ob.to_mesh_clear()
        mid=Vector(tuple((max(p[k] for p in points)+min(p[k] for p in points))*.5 for k in range(3)))
        # Frame each prop identically in all 12 views, leaving the corners free for calibration dots.
        def pose(v):
            a=rad({6:-34,8:-24,10:30,15:37}.get(i,25)+30*v)
            camera.location=mid+Vector((sin(a)*7.5,-cos(a)*7.5,1.25 if i==10 else 2.68))
            camera.rotation_euler=(mid-camera.location).to_track_quat('-Z','Y').to_euler()
            bpy.context.view_layer.update()
        span=0
        for v in range(12):
            pose(v)
            inv=camera.matrix_world.inverted()
            span=max(span,max(max(abs(a) for a in (inv@p)[:2]) for p in points))
        camera.data.ortho_scale=span*2.045
        for v in views:
            pose(v)
            scene.render.filepath=str(OUT/f'{i:02d}-{v}.png')
            bpy.ops.render.render(write_still=True)
        if args.save or args.models_only:
            pose(0)
            scene.render.filepath=f'//renders/{i:02d}.png'
            bpy.ops.object.select_all(action='DESELECT')
            bpy.context.view_layer.objects.active=group
            for screen in bpy.data.screens:
                for area in screen.areas:
                    for space in area.spaces:
                        if space.type=='FILE_BROWSER' and space.params:
                            space.params.directory=b'//'
                        if space.type=='VIEW_3D':
                            space.region_3d.view_perspective='CAMERA'
                            space.region_3d.view_camera_zoom=7
                            space.shading.color_type='MATERIAL'
                            space.shading.light='STUDIO'
                            space.overlay.show_overlays=False
            export=ROOT/'art'/'blend'
            export.mkdir(exist_ok=True)
            bpy.ops.wm.save_as_mainfile(filepath=str(export/f'{i:02d}-{group.name}.blend'),compress=True)
        for child in list(group.children): bpy.data.objects.remove(child,do_unlink=True)
        bpy.data.objects.remove(group,do_unlink=True)
        bpy.data.orphans_purge(do_recursive=True)


def make_kettle():
    # Octopus kettle. Its feet turn into suction cups when the water boils.
    for i in range(8):
        a=pi*i/4
        def at(t,z): return (t*cos(a),t*sin(a),z)
        cable([at(.43,.5),at(.73,.278),at(.94,.195),at(1.05,.316)],.101,teal)
        orb(at(1.046,.315),(.13,.13,.078),brass)
        orb(at(1.05,.351),(.078,.078,.065),orange)
    orb((0,0,.96),(.894,.866,.801),teal)
    ring((0,0,.666),.829,.039,brass)
    for i in range(16):
        a=i*pi/8
        orb((.876*sin(a),-.853*cos(a),.81),.037,cream)
    cyl((0,0,1.571),.605,.095,brass)
    orb((0,0,1.617),(.585,.585,.167),mint)
    cyl((0,0,1.755),.104,.144,copper)
    orb((0,0,1.877),(.173,.173,.132),red)
    for s in [-1,1]:
        x=s*.233
        orb((x,-.804,1.101),(.182,.134,.19),brass)
        orb((x,-.874,1.101),(.151,.108,.157),white)
        orb((x+.039,-.968,1.113),(.067,.061,.1),ink)
        orb((x+.045,-1.022,1.158),.023,cyan)
    ring((0,-.872,.933),.082,.046,orange,rx)
    disc(0,-.888,.933,.068,ink)
    cable([(-.683,0,.934),(-1.061,0,1.045),(-1.165,0,1.55),(-1.467,0,1.8)],.146,teal)
    cyl((-1.496,0,1.832),.196,.13,brass,(0,-.911,0))
    cyl((-1.554,0,1.874),.136,.04,ink,(0,-.911,0))
    cable([(.621,0,1.423),(1.224,0,1.571),(1.362,0,1.202),(.817,0,.786)],.096,copper)
    cable([(1.184,0,1.596),(1.363,0,1.401),(1.351,0,1.116)],.115,rubber)
    ring((0,.843,1.063),.189,.036,brass,rx)
    disc(0,.869,1.063,.16,cream)
def make_toast():
    # Nuclear breakfast. A slice tried to escape, but both engines fired.
    for s in [-1,1]:
        for t in [-1,1]: foot(.715*s,.367*t,.324)
    box((0,0,.895),(1.88,1.114,1.06),red,.242)
    box((0,0,.481),(1.89,1.129,.29),steel,.13)
    box((0,0,1.341),(1.827,1.051,.215),cream,.102)
    for s in [-1,1]:
        box((0,s*.219,1.445),(1.52,.304,.05),ink,.025)
        for y in [-.152,.152]: box((0,s*.219+y,1.46),(1.488,.033,.041),chrome,.014)
        z=1.708+s*.145
        box((.037*s,s*.218,z),(1.175,.18,.768),copper,.09,(0,.121*s,0))
        for x in [-.353,0,.353]:
            orb((x+.057*s,s*.218,z+.322-.112*x*s),(.305,.095,.176),copper)
            orb((x+.057*s,s*.22-.033,z+.31-.112*x*s),(.263,.085,.138),cream)
        box((.031*s,s*.218-.088,z),(1.037,.065,.677),cream,.032,(0,.121*s,0))
        for i in range(7):
            disc(.41*sin(i*16),s*.218-.12,z+.074+.237*cos(i*21),.023+(i%2)*.014,brass)
    for s in [-1,1]:
        cyl((1.027*s,0,.779),.279,.87,blue)
        ring((1.027*s,0,1.124),.273,.046,brass)
        cone((1.027*s,0,1.371),.269,.061,.321,orange)
        cone((1.027*s,0,.302),.32,.195,.272,steel)
        ring((1.027*s,0,.167),.283,.047,amber)
        ring((1.027*s,0,.578),.271,.036,cream)
        for i in range(3): box((1.027*s,-.272,.724+i*.106),(.193,.052,.04),cyan,.018)
    box((-.285,-.557,.929),(.981,.106,.409),cream,.051)
    for i in range(6):
        box((-.626+.142*i,-.617,.928),(.069,.038,.267),ink,.024,(0,.23,0))
    dial(.518,-.557,.945,.229,yellow)
    tag(0,-.571,.472)
    box((0,.546,.906),(1.34,.088,.432),blue,.04)
    for i in range(8): box((-.555+i*.151,.607,.903),(.065,.043,.277),amber,.016)
def make_vacuum():
    # Handheld singularity with a fold-away velvet dust filter.
    cable([(-.38,.02,1.651),(-.195,.04,2.079),(.604,.03,2.083),(.733,.02,1.643)],.1,steel)
    box((.216,.036,2.099),(.797,.297,.236),rubber,.115)
    for i in range(6): box((-.032+i*.095,.025,2.109),(.035,.308,.25),purple,.017)
    for s in [-1,1]:
        for x in [-.28,.701]:
            cyl((x,s*.406,.268),.225,.21,rubber,rx)
            disc(x,s*.514,.268,.136,copper)
    orb((.192,0,1.028),(1.039,.812,.82),purple)
    ring((.072,0,1.028),.816,.044,pink,ry)
    ring((.897,0,1.028),.607,.043,brass,ry)
    for i in range(3): cyl((1.095+.101*i,0,1.028),.461-.057*i,.081,steel if i!=1 else rubber,ry)
    cone((-.986,0,1.015),.543,.261,.451,brass,ry)
    ring((-1.184,0,1.015),.497,.071,steel,ry)
    cyl((-1.187,0,1.015),.445,.054,void,ry)
    cyl((.292,-.715,1.037),.58,.242,ink,rx)
    ring((.292,-.848,1.037),.531,.044,brass,rx)
    orb((.292,-.867,1.037),(.49,.174,.49),void)
    ring((.292,-1.01,1.037),.277,.032,rose,rx)
    ring((.292,-1.027,1.037),.344,.016,cream,rx)
    ring((.292,-1.071,1.037),.461,.023,amber,(.248,.263,.115))
    for i in range(12):
        a=i*pi/6
        orb((.292+.548*sin(a),-.854,1.037+.548*cos(a)),.034,chrome)
    cable([(-.486,.076,.615),(-1.117,.328,.462),(-1.53,.238,.544),(-1.671,-.261,.359),(-1.435,-.633,.206)],.102,rubber)
    box((-1.247,-.75,.201),(.79,.374,.197),purple,.087)
    box((-1.247,-.75,.099),(.842,.423,.079),steel,.039)
    for s in [-1,1]: ring((.357,.728,1.028),.302+s*.065,.036,brass,rx)
def make_boot():
    # Courier size 47. One left foot, two exhaust pipes.
    box((-.25,0,.379),(2.18,1.16,.408),rubber,.181)
    for i in range(7): box((-1.141+i*.291,0,.18),(.187,1.029,.182),blue,.068)
    box((-.245,0,.521),(2.183,1.168,.225),yellow,.108)
    box((-.241,0,.74),(2.068,1.068,.599),cream,.255)
    orb((-.826,0,.824),(.484,.506,.341),orange)
    box((.168,0,1.284),(1.183,1.099,1.354),orange,.237)
    for j in range(3): box((.168,0,1.33+.171*j),(1.204,1.126,.127),cream,.06)
    box((.168,0,1.896),(1.277,1.191,.237),brass,.112)
    box((.168,0,1.993),(1.217,1.134,.179),rubber,.089)
    orb((.168,0,2.069),(.467,.424,.053),ink)
    for s in [-1,1]:
        cyl((.895,.302*s,.949),.266,.974,steel)
        for j in range(3): ring((.895,.302*s,.673+.243*j),.261,.045,rubber)
        cone((.895,.302*s,1.528),.266,.16,.219,red)
        cone((.895,.302*s,.408),.301,.174,.264,brass)
        ring((.895,.302*s,.276),.251,.048,amber)
        cyl((.162,-.562*s,1.201),.355,.127,steel,rx)
        cyl((.162,-.633*s,1.201),.266,.069,blue,rx)
        ring((.162,-.667*s,1.201),.174,.033,cyan,rx)
        cyl((.162,-.693*s,1.201),.101,.075,brass,rx,.021,6)
        for i in range(3):
            beam((-.817+.116*i,s*.491,.862+.142*i),(-.373,s*.492,1.209+.134*i),.052,rubber)
    tag(-.45,-.533,.743,.344)
    for i in range(3): box((-.622+i*.091,0,1.073+i*.144),(.14,.924,.118),brass,.058,(0,.515,0))

def make_recorder():
    # Tape deck with reel-end bee sting and a mechanical volume meter.
    for s in [-1,1]:
        for t in [-1,1]: foot(.763*s,.285*t)
    box((0,0,.98),(2.062,1.054,1.505),purple,.193)
    box((0,-.461,.973),(1.962,.277,1.342),pink,.136)
    box((0,-.59,1.188),(1.728,.147,.717),blue,.072)
    box((0,-.648,1.188),(1.647,.096,.65),rubber,.046)
    cable([(-.5,-.704,1.462),(-.737,-.704,1.227),(-.545,-.704,.93),(.545,-.704,.93),(.737,-.704,1.227),(.5,-.704,1.462),(-.5,-.704,1.462)],.015,orange)
    for s in [-1,1]:
        x=.468*s
        disc(x,-.706,1.197,.272,cream)
        disc(x,-.729,1.197,.199,copper)
        disc(x,-.755,1.197,.076,chrome)
        for i in range(5):
            a=2*pi*i/5
            disc(x+.137*sin(a),-.761,1.197+.137*cos(a),.044,rubber)
        cyl((1.059*s,0,1.437),.168,.118,brass,ry)
    box((0,-.65,.614),(1.581,.081,.268),cream,.039)
    for i in range(12):
        x=-.699+.088*i
        box((x,-.706,.625),(.041,.029,.158),blue,.014)
    for i in range(2): dial(.391+.247*i,-.679,.622,.105,orange)
    for i in range(6): box((-.645+i*.209,-.268,1.749),(.194,.247,.121),[red,cream,cream,cream,teal,teal][i],.032)
    cable([(-1.093,0,1.432),(-1.115,0,1.974),(-.795,0,2.165),(.795,0,2.165),(1.115,0,1.974),(1.093,0,1.432)],.059,chrome)
    box((0,0,2.187),(1.456,.247,.21),rubber,.088)
    for i in range(8): box((.017,.537,.746+i*.078),(1.511,.033,.036),ink,.014)
    antenna((.665,.322,1.661),(1.173,.47,2.508),yellow)
    vent(1.023,0,1.075)
def wheel(x,y,z,r):
    cyl((x,y,z),r,.345,rubber,rx,.06)
    for s in [-1,1]:
        cyl((x,y+s*.156,z),r*.711,.072,steel,rx)
        cyl((x,y+s*.191,z),r*.488,.087,yellow,rx)
        cyl((x,y+s*.232,z),r*.26,.062,blue,rx,.015,6)
    for i in range(14):
        a=i*pi/7
        box((x+r*sin(a),y,z+r*cos(a)),(.095,.325,.061),blue,.025,(0,a,0))
def leaf(p,r,m=green):
    orb(p,(.12,.098,.345),m,r)
def make_rover():
    # A gardener that has been watering the same rock for 413 years.
    for s in [-1,1]:
        for x in [-.726,0,.726]:
            wheel(x,.588*s,.364,.321)
            beam((x,.564*s,.374),(x,.382*s,.769),.112,steel)
    box((0,0,.821),(2.162,1.223,.454),yellow,.175)
    box((0,0,.944),(2.025,1.153,.231),cream,.106)
    box((-.695,0,1.272),(.38,.589,.693),teal,.081,(0,-.23,0))
    box((-.783,0,1.689),(.861,.743,.495),cream,.149,(0,-.161,.242))
    for y in [-.183,.183]:
        cyl((-1.191,y-.089,1.616),.173,.139,steel,(0,-1.731,.242))
        cyl((-1.258,y-.107,1.606),.127,.072,screen,(0,-1.731,.242))
        cyl((-1.298,y-.116,1.598),.067,.04,cyan,(0,-1.731,.242))
    for i in range(3): box((-.832+i*.105,-.389+i*.027,1.693),(.042,.074,.212),teal,.02)
    cone((.283,0,1.311),.332,.483,.511,orange)
    ring((.283,0,1.541),.468,.061,brass)
    cyl((.283,0,1.562),.427,.04,rubber)
    orb((.277,0,1.786),(.26,.233,.364),green)
    for i in range(7):
        a=i*2*pi/7
        leaf((.277+.259*sin(a),.242*cos(a),1.807),(-.678*cos(a),.735*sin(a),0),mint if i%2 else green)
    for i in range(5):
        a=i*2*pi/5
        orb((.263+.106*sin(a),.12*cos(a),2.137),(.112,.112,.089),pink)
    orb((.263,0,2.201),.103,yellow)
    antenna((.896,.441,1.012),(1.079,.539,2.378),red)
    tag(.234,-.627,.806)
    for i in range(4): box((1.059,.147*i-.221,.827),(.065,.07,.248),blue,.022)
def make_cloud():
    # A pocket storm inside a brass Faraday cage.
    for z,r,m in [(.191,.835,blue),(.304,.876,brass),(.432,.824,teal),(1.909,.825,teal),(2.017,.882,brass),(2.117,.761,blue)]:
        cyl((0,0,z),r,.15,m,b=.049)
    for i in range(12):
        a=i*pi/6
        orb((.807*sin(a),.807*cos(a),.438),.043,cyan)
        orb((.819*sin(a),.819*cos(a),1.921),.044,brass)
    for a in [-1.179,1.766,3.27]:
        x,y=.754*sin(a),-.754*cos(a)
        cyl((x,y,1.181),.045,1.452,steel)
        for z in [.548,1.829]: cyl((x,y,z),.072,.159,brass)
    for x,y,z,r in [(0,.105,1.474,.389),(-.364,-.12,1.278,.302),(.311,-.135,1.321,.357),(.1,-.322,1.368,.239),(.442,.124,1.261,.269),(-.15,.174,1.188,.292)]:
        orb((x,y,z),r,white)
    for x,y in [(-.351,-.334),(.442,-.199),(-.161,.217)]:
        cable([(x,y,1.236),(x-.144,y,.889),(x+.103,y,.927),(x-.061,y,.589)],.056,amber,True)
    for i in range(5):
        x=.525*cos(i*2)
        orb((x,.332*sin(i*2),.674+.099*(i%3)),(.035,.035,.071),cyan)
    ring((0,0,2.39),.233,.067,copper,(pi/2,0,.342))
    box((0,-.821,.317),(.477,.098,.279),rubber,.046)
    dial(.016,-.881,.321,.141,orange)
    for s in [-1,1]: bolt(.181*s,-.87,.321,.035)
def make_ray():
    # Projects legal vacation days onto an unsuspecting civil servant.
    box((.564,0,.54),(.511,.526,1.052),red,.154,(0,-.213,0))
    box((.654,0,.153),(.63,.57,.241),brass,.087,(0,-.213,0))
    for j in range(3): box((.609-j*.042,0,.346+.176*j),(.402,.571,.084),rubber,.039,(0,-.213,0))
    cable([(.451,0,.521),(-.162,0,.563),(-.219,0,.985)],.063,brass)
    cable([(.109,0,1.179),(-.001,0,.83),(.133,0,.721)],.051,red)
    orb((.282,0,1.325),(.936,.533,.551),mint)
    ring((.81,0,1.325),.452,.054,brass,ry)
    cone((1.164,0,1.325),.377,.102,.36,teal,ry)
    orb((1.35,0,1.325),.107,amber)
    cyl((-.812,0,1.325),.221,.987,rubber,ry)
    for j in range(4):
        r=.539-j*.077
        cyl((-.411-.242*j,0,1.325),r,.115,orange if j%2 else brass,ry,.044)
        ring((-.513-.242*j,0,1.325),.214,.036,cyan,ry)
    cone((-1.38,0,1.325),.405,.169,.361,red,ry)
    ring((-1.541,0,1.325),.361,.064,brass,ry)
    orb((-1.575,0,1.325),(.167,.316,.316),cyan)
    for s in [-1,1]:
        cyl((.211,s*.495,1.34),.283,.16,blue,rx)
        cyl((.211,s*.588,1.34),.193,.081,brass,rx)
        orb((.211,s*.624,1.34),(.145,.102,.145),rose)
    box((.22,0,1.854),(.521,.223,.171),red,.08)
    fin=box((.834,0,1.831),(.282,.14,.619),orange,.063,(0,.585,0))

def panels(x,z):
    for s in [-1,1]:
        cyl((s*x,0,z),.087,1.674,chrome,ry)
        box((s*(x+.378),0,z),(.821,.171,1.08),brass,.071)
        for i in range(3):
            for j in range(4):
                for t in [-1,1]:
                    box((s*(x+.378)+(i-1)*.249,.087*t,z+(j-1.5)*.247),(.231,.061,.233),blue,.027)
                    box((s*(x+.378)+(i-1)*.249,.116*t,z+(j-1.5)*.247),(.161,.023,.019),teal,.005)
def make_satellite():
    # A celebrity in three solar systems. Its only broadcast is a sneeze.
    panels(1.012,1)
    orb((0,0,1),(.809,.692,.807),yellow)
    ring((0,0,1),.751,.045,orange)
    for s in [-1,1]:
        cyl((s*.763,0,1),.263,.16,steel,ry)
        cyl((s*.823,0,1),.189,.144,red,ry)
    cyl((0,-.59,1.027),.482,.221,rubber,rx)
    ring((0,-.678,1.027),.435,.048,cream,rx)
    orb((0,-.715,1.027),(.373,.228,.373),screen)
    orb((.059,-.93,1.084),(.188,.082,.211),cyan)
    orb((.119,-.999,1.174),.065,white)
    ring((0,0,.174),.24,.043,amber)
    cyl((0,0,.227),.299,.149,steel)
    cyl((0,0,1.843),.118,.32,copper)
    cone((0,0,2.036),.216,.6,.252,cream)
    ring((0,0,2.151),.571,.051,red)
    antenna((0,0,2.159),(0,0,2.516),orange)
    for s in [-1,1]: antenna((s*.399,.183,1.531),(s*.789,.28,2.27),pink)
    for j in range(6): box((0,.661,.814+j*.084),(.693,.045,.053),rubber,.021)
def make_lamp():
    # The world's least subtle flying saucer. Includes a very small abductee.
    cyl((0,0,.149),.672,.247,blue,b=.065)
    ring((0,0,.202),.66,.045,brass)
    cone((0,0,.452),.498,.277,.393,red)
    ring((0,0,.332),.422,.043,orange)
    cyl((0,0,.681),.278,.108,steel)
    cyl((0,0,.765),.237,.112,brass)
    cable([(0,0,.717),(0,.276,1.034),(.05,.644,1.684),(.115,.291,1.898)],.086,blue)
    cone((0,0,1.821),.632,1.201,.272,teal)
    ring((0,0,1.958),1.16,.087,cream)
    orb((0,0,1.969),(1.134,1.134,.302),mint)
    orb((0,0,2.193),(.634,.634,.454),screen)
    ring((0,0,2.214),.627,.066,brass)
    for i in range(12):
        a=i*pi/6
        orb((1.04*sin(a),1.04*cos(a),1.866),.085,amber if i%2==0 else rose)
    for i in range(3):
        ring((0,0,1.677-i*.387),.394+.058*i,.029,cyan)
    orb((0,-.124,1.256),(.404,.237,.209),white,(0,-.164,0))
    orb((-.273,-.181,1.243),.159,rubber)
    orb((.126,-.345,1.305),(.128,.031,.103),ink)
    orb((.319,-.167,1.419),(.19,.198,.199),cream)
    orb((.396,-.307,1.385),(.155,.11,.099),pink)
    for s in [-1,1]:
        orb((.319,-.167+.159*s,1.464),.041,ink)
        orb((.293,-.167+.172*s,1.563),(.065,.057,.103),rubber,(.844*s,0,0))
        for t in [-1,1]:
            cyl((s*.202,-.112+.113*t,1.096),.047,.173,rubber,(0,-.316,0))
    cable([(-.351,-.121,1.242),(-.482,-.169,1.314),(-.437,-.134,1.418)],.019,rubber)
    disc(0,-.683,.151,.071,red)
def make_flower():
    # Fossilized singing plant, still arguing with its pot.
    for s in [-1,1]:
        for t in [-1,1]: foot(.401*s,.313*t)
    cone((0,0,.55),.604,.784,.636,purple)
    cyl((0,0,.849),.814,.155,pink,b=.062)
    ring((0,0,.26),.596,.044,brass)
    cyl((0,0,.925),.698,.048,rubber)
    box((0,-.671,.584),(.693,.108,.304),cream,.052)
    for i in range(5): box((-.233+i*.116,-.741,.584),(.057,.034,.169),rubber,.013)
    cable([(0,0,.894),(-.182,.128,1.277),(.191,.137,1.614),(.001,0,2.04)],.087,teal)
    for s in [-1,1]:
        orb((.411*s,0,1.275),(.219,.143,.529),green,(0,.891*s,0))
        cable([(.107*s,-.084,1.039),(.379*s,-.159,1.261),(.728*s,-.082,1.549)],.02,mint)
    for i in range(10):
        a=i*pi/5
        orb((sin(a)*.52,.011,2.158+cos(a)*.52),(.219,.152,.364),orange if i%2 else yellow,(0,a,0))
    orb((0,-.07,2.158),(.504,.417,.504),brass)
    orb((0,-.294,2.158),(.443,.28,.442),screen)
    eyes(0,-.562,2.202,.167,amber)
    orb((0,-.576,1.991),(.062,.053,.076),rose)
def make_crown():
    # Cat-to-human interpreting headset, built from salvaged messaging hardware.
    for s in [-1,1]:
        cyl((s*.905,0,.821),.526,.324,rubber,ry,.078)
        cyl((s*1.041,0,.821),.425,.356,purple,ry,.084)
        ring((s*1.222,0,.821),.351,.055,brass,ry)
        cyl((s*1.225,0,.821),.267,.058,screen,ry)
        ring((s*1.256,0,.821),.171,.035,rose,ry)
        box((s*1.064,0,1.297),(.191,.31,.606),steel,.082)
        cone((s*.659,0,2.038),.485,.069,.81,cream,(0,s*.185,0),.061,3)
        cone((s*.68,-.206,2.048),.281,.015,.542,pink,(0,s*.208,0),.046,3)
    for y in [-.144,.144]:
        cable([(-1.076,y,1.307),(-.799,y,1.869),(0,y,1.995),(.799,y,1.869),(1.076,y,1.307)],.091,brass)
    cable([(-.978,0,1.276),(-.73,0,1.642),(0,0,1.821),(.73,0,1.642),(.978,0,1.276)],.132,purple)
    box((0,-.279,1.843),(.771,.291,.399),blue,.137)
    eyes(0,-.413,1.856,.168)
    cable([(1.267,0,.83),(1.243,-.481,.464),(.766,-.743,.399),(.255,-.819,.501)],.057,brass)
    orb((.139,-.828,.505),(.244,.144,.151),rubber)
    ring((.126,-.828,.505),.146,.021,cyan,ry)
def make_noodle():
    # Pho-ton noodle reactor. The yolk is a miniature star.
    for i in range(3):
        a=i*pi*2/3
        cone((.591*sin(a),.591*cos(a),.232),.188,.099,.34,blue)
    cone((0,0,.797),.617,1.178,.969,red)
    cyl((0,0,.406),.755,.164,brass)
    ring((0,0,.489),.741,.032,amber)
    ring((0,0,1.251),1.148,.089,cream)
    cyl((0,0,1.259),1.139,.044,copper)
    for i in range(16):
        a=pi*i/8
        orb((1.017*sin(a),1.017*cos(a),1.017),.096,cream)
    for i in range(10):
        a=pi*i/5
        orb((.759*sin(a),.756*cos(a),1.302),(.128,.081,.078),green,(0,0,-a))
    for j in range(6):
        cable([(.019+.084*j,-.463,1.298),(-.075+.086*j,-.149,1.712),(.132+.074*j,.073,1.937),(.101+.081*j,0,2.072)],.046,yellow)
    orb((-.526,-.153,1.352),(.471,.396,.105),white)
    orb((-.537,-.139,1.436),(.205,.199,.124),amber)
    for s in [-1,1]:
        beam((-.086,-.017+s*.074,1.979),(1.669,.113+s*.123,2.563),.048,rubber)
        beam((1.23,.094+s*.11,2.414),(1.571,.109+s*.12,2.535),.052,brass)
        cyl((1.181*s,0,.967),.175,.423,steel,ry)
        cyl((1.337*s,0,.967),.229,.206,blue,ry)
    box((0,-.939,.828),(.568,.216,.324),blue,.09)
    for i in range(4): disc(-.165+i*.113,-1.056,.834,.04,cyan if i<3 else amber)

def make_crab():
    # Postal crab. The rubber stamp is also an emergency brake.
    orb((0,0,.824),(.956,.713,.472),orange)
    for s in [-1,1]:
        for i in range(3):
            y=-.317+i*.329
            beam((s*.613,y,.719),(s*(1.044+i*.099),y*1.61,.806),.084,copper)
            orb((s*(1.044+i*.099),y*1.61,.806),.121,blue)
            beam((s*(1.044+i*.099),y*1.61,.806),(s*(1.293+i*.091),y*2.031,.168),.081,steel)
            orb((s*(1.293+i*.091),y*2.031,.149),(.154,.123,.096),rubber)
        beam((s*.484,-.497,.74),(s*1.164,-.834,1.071),.111,brass)
        orb((s*1.182,-.831,1.108),.217,red)
        for k in [-1,1]:
            orb((s*1.184+k*.132,-.849,1.378),(.102,.22,.296),red,(.03,k*.39,0))
        beam((s*.266,-.562,.913),(s*.321,-.711,1.322),.069,steel)
        orb((s*.321,-.711,1.322),.21,cream)
        orb((s*.321,-.881,1.342),(.14,.081,.143),screen)
        orb((s*.321,-.954,1.364),.06,cyan)
    box((0,.181,1.509),(1.323,.913,.876),yellow,.126)
    box((0,.181,1.748),(1.367,.96,.104),copper,.052)
    box((0,.181,1.524),(.172,.94,.89),cream,.032)
    tag(.296,-.29,1.522,.361)
    box((0,-.689,.795),(.586,.086,.203),blue,.039)
    for j in range(5): box((-.201+j*.101,-.736,.798),(.059,.016,.124),white,.007)
def make_tank():
    # Orbital aquarium. No glass, no water. Fish held in by polite suggestion.
    cyl((0,0,.301),.772,.406,teal,b=.086)
    cyl((0,0,.108),.796,.111,blue,b=.049)
    ring((0,0,.472),.744,.074,brass)
    cyl((0,0,.528),.704,.068,screen)
    for a in [0,pi/2,pi]:
        ring((0,0,1.46),1.056,.061,brass if a!=0 else mint,(pi/2,a,pi/2+a))
    ring((0,0,1.467),1.277,.026,cyan,(.334,.306,.11))
    orb((0,0,2.524),.147,teal)
    orb((-.046,0,1.51),(.741,.417,.479),orange)
    for x in [-.284,-.171]:
        ring((x,0,1.513),.391,.044,cream,ry)
    for s in [-1,1]:
        orb((-.796,0,1.503+.228*s),(.301,.088,.176),pink,(0,.656*s,0))
        orb((.347,.31*s,1.586),.179,white)
        orb((.389,.425*s,1.604),.101,screen)
        orb((.401,.507*s,1.649),.029,cyan)
        orb((-.161,.376*s,1.404),(.264,.151,.116),red,(0,-.51,0))
    orb((.66,0,1.391),(.12,.146,.09),yellow)
    for i in range(3): orb((.804-i*.087,-.213,1.693+.199*i),.057+.014*i,cyan)
    for j in range(4): leaf((-.404+.198*j,.224,.721),(.153,.365*j-.612,0))
    box((0,-.726,.298),(.566,.099,.224),blue,.046)
    for i in range(3): disc(-.14+i*.141,-.792,.304,.063,[rose,amber,cyan][i])

MODELS = [make_tv,make_kettle,make_toast,make_vacuum,make_boot,make_recorder,
          make_rover,make_cloud,make_ray,make_satellite,make_lamp,make_flower,
          make_crown,make_noodle,make_crab,make_tank]
if __name__=='__main__':
    gallery(MODELS)
