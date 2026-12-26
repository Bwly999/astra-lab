"""Original low-poly forms for PARALLAX. Run from the project root.
blender -b -t 2 --factory-startup --python-exit-code 1 -P art/observatory.py
Pass -- --render to make a small Cycles contact print of the model collection.
"""
import bpy
import json
import math
import sys
from pathlib import Path
from math import sin, cos, pi, sqrt
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
(ROOT / 'work').mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
TAU = 2 * pi
UP = Vector((0,1,0))
X = Vector((1,0,0))
Z = Vector((0,0,1))
O = Vector((0,0,0))

# Y-up during construction and runtime. Blender is Z-up.
def blender(p):
    return (p[0], -p[2], p[1])

COLORS = dict(
    gold='edac48', honey='ffd985', brass='a45c2b', bronze='764233',
    teal='167778', deep='153e53', ink='17283b', jade='299c93', light='87d7bb',
    pearl='fff2d1', stone='f5d6ac', clay='d09369', white='ffffeb',
    vermilion='ff442d', scarlet='d92132', wine='962237', orange='ff863b',
    sun='fff183', azure='3fbbb4', green='507561', moss='85aa6d'
)
materials={}
for name,code in COLORS.items():
    c=tuple((i/255.)**2.2 for i in bytes.fromhex(code))+(1,)
    mat=bpy.data.materials.new(name.title())
    mat.diffuse_color=c
    mat.use_nodes=True
    bs=mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=c
    bs.inputs['Roughness'].default_value=.48
    if name in ('gold','brass','honey','bronze'):
        bs.inputs['Metallic'].default_value=.50
    materials[name]=mat

models={}
class Form:
    def __init__(self,name):
        self.name=name
        self.v=[]
        self.f=[]
        self.index={}
        self.paints=[]
    def face(self,points,paint):
        ids=[]
        for p in points:
            key=tuple(round(v,5) for v in p)
            if key not in self.index:
                self.index[key]=len(self.v)
                self.v.append(blender(key))
            idx=self.index[key]
            if idx not in ids:ids.append(idx)
        if len(ids)>2:
            self.f.append(ids)
            self.paints.append(paint)
    def pipe(self,a,b,r,paint,n=8,end=None,cap=True):
        a,b=Vector(a),Vector(b)
        u=(b-a).normalized()
        v=(Z if abs(u.z)<.85 else X).cross(u).normalized()
        w=u.cross(v)
        if end is None:end=r
        pts=[v*cos(i*TAU/n)+w*sin(i*TAU/n) for i in range(n)]
        A=[a+r*p for p in pts]
        B=[b+end*p for p in pts]
        for i in range(n):
            self.face([A[i-1],A[i],B[i],B[i-1]],paint)
        if cap:
            self.face(A[::-1],paint)
            self.face(B,paint)
    def lathe(self,profile,n,paints,center=O,tilt=0):
        circles=[]
        for y,r in profile:
            circles.append([Vector(center)+Vector((cos(i*TAU/n+tilt)*r,y,-sin(i*TAU/n+tilt)*r)) for i in range(n)])
        for a,b,c in zip(circles,circles[1:],paints):
            for i in range(n):
                self.face([a[i-1],a[i],b[i],b[i-1]],c)
        self.face(circles[0][::-1],paints[0])
        self.face(circles[-1],paints[-1])
    def sphere(self,p,s,c,n=10,m=6,lean=0):
        # Latitude rings tilted about local Z, for the diving, swept silhouette.
        p=Vector(p)
        rings=[]
        for j in range(m+1):
            a=pi*j/m-pi/2
            ring=[]
            for i in range(n):
                q=i*TAU/n
                x,y,z=cos(q)*cos(a)*s[0],sin(a)*s[1],-sin(q)*cos(a)*s[2]
                ring.append(p+Vector((x*cos(lean)-y*sin(lean),x*sin(lean)+y*cos(lean),z)))
            rings.append(ring)
        for a,b in zip(rings,rings[1:]):
            for i in range(n):
                self.face([a[i-1],a[i],b[i],b[i-1]],c)
    def ring(self,p,u,v,r,w,c,n=28,m=5,begin=0,end=TAU):
        p=Vector(p)
        u,v=Vector(u),Vector(v)
        plane=u.cross(v).normalized()
        prev=None
        for j in range(n+1):
            a=begin+(end-begin)*j/n
            d=u*cos(a)+v*sin(a)
            row=[p+(r+w*cos(i*TAU/m))*d+w*sin(i*TAU/m)*plane for i in range(m)]
            if prev:
                for i in range(m):
                    self.face([prev[i-1],row[i-1],row[i],prev[i]],c)
            prev=row
    def shard(self,p,q,w,h,c,axis=Z):
        p,q=Vector(p),Vector(q)
        d=(q-p).normalized()
        a=axis.cross(d).normalized()
        b=d.cross(a)
        m=p.lerp(q,.37)
        rim=[m+a*w,m+b*h,m-a*w,m-b*h]
        for i in range(4):
            self.face([p,rim[i],rim[i-1]],c)
            self.face([q,rim[i-1],rim[i]],c)
    def build(self,offset):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.v,[],self.f)
        mesh.update()
        obj=bpy.data.objects.new(self.name,mesh)
        scene.collection.objects.link(obj)
        obj.location=blender(offset)
        palette=list(dict.fromkeys(self.paints))
        for name in palette:mesh.materials.append(materials[name])
        for face,c in zip(mesh.polygons,self.paints):face.material_index=palette.index(c)
        # Export directly from the Blender evaluated mesh and its triangulation.
        mesh.calc_loop_triangles()
        groups={COLORS[c]:[] for c in palette}
        for tri in mesh.loop_triangles:
            paint=palette[tri.material_index]
            groups[COLORS[paint]].extend(tri.vertices)
        vs=[]
        for v in mesh.vertices:
            x,z,y=v.co
            vs.extend(round(i*1000) for i in (x,y,-z))
        models[self.name]=[vs,groups]
        print(self.name,len(mesh.vertices),'vertices',len(mesh.loop_triangles),'triangles')
        return obj

# The courier is a kingfisher automaton. Its crown is a pair of wind vanes,
# and each cheek holds a brass lens with a lacquer pupil.
f=Form('tern')
for side in (-1,1):
    z=side*.082
    f.pipe((0,.025,z),(-.025,.245,z),.026,'brass',6)
    f.pipe((-.075,.022,z),(.115,.022,z),.022,'gold',6,.012)
    f.sphere((-.01,.14,z),(.04,.035,.04),'honey',6,3)
f.sphere((-.045,.327,0),(.292,.224,.217),'scarlet',12,7,.32)
f.sphere((.064,.307,0),(.176,.191,.195),'orange',10,6,.32)
for side in (-1,1):
    f.sphere((-.113,.364,.168*side),(.236,.13,.072),'wine',10,5,.29)
    for k,c in enumerate(['gold','vermilion','scarlet']):
        f.shard((.054,.36+.037*k,side*.214),(-.37+k*.023,.205+.05*k,side*.205),.061,.039,c)
    f.sphere((.012,.398,.223*side),(.051,.05,.025),'honey',8,4)
    f.shard((-.15,.329,.045*side),(-.535,.164,.088*side),.053,.05,'deep')
    f.shard((-.17,.326,.026*side),(-.47,.244,.082*side),.044,.044,'orange')
f.pipe((.081,.442,0),(.104,.488,0),.184,'gold',12,.162)
f.sphere((.124,.603,0),(.219,.212,.203),'vermilion',12,8,.07)
f.sphere((.206,.563,0),(.16,.121,.171),'pearl',10,5)
for side in (-1,1):
    f.pipe((.192,.654,.126*side),(.192,.654,.2*side),.092,'gold',12,.086)
    f.pipe((.192,.654,.199*side),(.192,.654,.212*side),.071,'ink',12,.062)
    f.sphere((.207,.678,.213*side),(.021,.022,.011),'white',6,4)
    f.shard((.01,.647,.13*side),(-.168,.726,.183*side),.035,.028,'wine')
f.shard((.28,.592,0),(.525,.534,0),.054,.085,'ink')
f.shard((.293,.615,0),(.502,.547,0),.035,.082,'gold')
f.shard((.09,.768,0),(-.093,.976,0),.055,.035,'scarlet')
f.shard((.04,.745,0),(-.212,.877,0),.043,.031,'orange')
f.pipe((.056,.787,0),(.083,.916,0),.011,'gold',6)
f.sphere((.083,.919,0),(.038,.038,.038),'sun',8,4)
f.build((-2.67,.02,.16))

# A brass meridian with engraved minutes. The floating iris is independent.
f=Form('meridian')
f.lathe([(0,.398),(.065,.398),(.085,.36),(.128,.32),(.163,.35),(.215,.314),(.26,.204),(.32,.132)],
        12,['deep','gold','teal','honey','teal','brass','gold'])
p=Vector((0,.947,0))
f.ring(p,X,UP,.624,.052,'brass',36,6)
f.ring(p+Z*.032,X,UP,.622,.031,'honey',36,5)
f.ring(p,X,UP,.52,.017,'gold',36,4)
for j in range(24):
    a=j*TAU/24
    d=X*cos(a)+UP*sin(a)
    f.pipe(p+d*.515,p+d*(.6 if j%3==0 else .554),.016 if j%3==0 else .009,'honey',4)
    if j%6==0:
        f.shard(p+d*.444,p+d*.798,.06,.077,'gold')
        f.sphere(p+d*.62+Z*.065,(.043,.043,.043),'jade',7,4)
for sign in (-1,1):
    f.pipe((sign*.278,.12,0),(sign*.48,.534,0),.042,'teal',7,.023)
    f.ring((sign*.725,.486,0),X,UP,.245,.014,'gold',13,4,0 if sign<0 else pi/2,pi/2 if sign<0 else pi)
f.shard((0,1.64,0),(0,1.969,0),.067,.047,'honey')
f.build((0,0,0))

f=Form('iris')
f.shard((0,-.344,0),(0,.321,0),.163,.14,'sun')
f.ring(O,X,UP,.251,.018,'honey',20,5)
f.ring(O,(.55,0,.835),UP,.393,.013,'gold',24,4)
f.build((0,.95,0))

# Copper roof lantern, turquoise tile courses, narrow port lights, wind dial.
f=Form('cupola')
f.lathe([(0,.56),(.07,.56),(.134,.48),(.193,.45),(.675,.45),(.72,.535),(.77,.56),(.79,.49),
         (.94,.463),(1.075,.396),(1.174,.283),(1.237,.168),(1.303,.074),(1.34,.069)],12,
        ['stone','pearl','gold','stone','pearl','gold','deep','teal','teal','jade','jade','azure','gold'],tilt=pi/12)
for i in range(12):
    a=i*TAU/12
    vec=X*cos(a)+Z*sin(a)
    right=UP.cross(vec)
    out=vec*.44
    f.pipe(out+UP*.207,out+UP*.532,.08,'deep',6)
    f.sphere(out+UP*.54,(.08,.09,.08),'deep',6,4)
    f.pipe(out+right*.115+UP*.17,out+right*.115+UP*.659,.035,'pearl',6)
    f.pipe(out*.989+vec*.084+UP*.282,out*.989+vec*.084+UP*.5,.015,'gold',4)
    rib=X*cos(a+pi/12)+Z*sin(a+pi/12)
    path=[rib*r+UP*y for r,y in [(.495,.795),(.462,.943),(.396,1.073),(.286,1.17),(.084,1.297)]]
    if i%2==0:
        for p,q in zip(path,path[1:]):f.pipe(p,q,.017,'gold',4,cap=False)
f.pipe((0,1.28,0),(0,1.831,0),.039,'brass',7,.009)
f.sphere((0,1.369,0),(.085,.082,.085),'honey',8,4)
f.ring((0,1.583,0),X,UP,.12,.017,'gold',14,4)
f.shard((-.043,1.635,0),(.345,1.683,0),.056,.026,'vermilion')
f.build((2.15,0,0))

# Wind-scooping boat for the open water between stations.
f=Form('skiff')
for side in (-1,1):
    rim=[(-.81,.222,0),(-.49,.137,.23*side),(.377,.126,.233*side),(.894,.275,0)]
    keel=[(-.661,-.063,0),(-.47,-.151,.169*side),(.329,-.151,.173*side),(.731,-.014,0)]
    center=[(x,y,0) for x,y,z in rim]
    middle=[Vector(a).lerp(Vector(b),.63) for a,b in zip(keel,rim)]
    for j in range(3):
        f.face([keel[j],keel[j+1],middle[j+1],middle[j]],'deep')
        f.face([middle[j],middle[j+1],rim[j+1],rim[j]],'teal')
        f.face([rim[j],rim[j+1],center[j+1],center[j]],'clay' if j==1 else 'brass')
        f.pipe(rim[j],rim[j+1],.022,'gold',5)
        f.pipe(middle[j],middle[j+1],.009,'honey',5)
    for k in range(4):
        x=-.37+k*.204
        f.pipe((x,-.018,.201*side),(x,-.018,.218*side),.036,'gold',8)
        f.pipe((x,-.018,.219*side),(x,-.018,.223*side),.023,'ink',8)
    f.pipe((-.08,1.38,0),(-.79,.241,0),.006,'bronze',4)
    f.pipe((-.08,1.401,0),(.879,.28,0),.006,'bronze',4)
    f.pipe((-.08,.891,0),(-.39,.14,.219*side),.005,'brass',4)
    f.pipe((-.4,.151,.132*side),(.398,.141,.132*side),.009,'honey',4)
for j in range(8):
    x=-.425+j*.105
    f.pipe((x,.143,-.221),(x,.143,.221),.003,'bronze',4)
f.lathe([(.108,.134),(.172,.139),(.201,.129)],10,['deep','gold'],center=(-.08,0,0))
f.lathe([(.178,.091),(.215,.094),(.292,.062),(.323,.069)],8,['teal','teal','honey'],center=(.66,0,0))
f.pipe((-.08,.08,0),(-.08,1.475,0),.022,'brass',6,.01)
f.pipe((-.68,.34,0),(.582,.34,0),.016,'gold',5)
for side in (-1,1):
    rows=[]
    for j in range(7):
        t=j/6
        h=1.383 if side==1 else 1.051
        y=.38+(h-.38)*t
        a=Vector((-.08+.04*side,y,0))
        b=a+Vector(((.562 if side==1 else .519)*(1-t*.993)*side,0,0))
        row=[a.lerp(b,i/4)+Z*(sin(pi*i/4)*.144*(1-t)) for i in range(5)]
        if rows:
            for i in range(4):
                hue=('scarlet' if i==0 else 'vermilion') if side<0 else ('stone' if i==3 else 'pearl')
                f.face([rows[i],rows[i+1],row[i+1],row[i]],hue)
            f.pipe(rows[-1],row[-1],.008,'gold',4)
            if side==1:
                f.pipe(rows[1],row[1],.004,'clay',4)
                f.pipe(rows[2],row[2],.003,'stone',4)
            if j==1:
                f.pipe(row[0],row[-1],.007,'gold',4)
        rows=row
f.shard((-.074,1.408,0),(-.54,1.342,0),.065,.022,'scarlet')
f.build((-1.82,.106,-1.98))

# Folded crystal compass at a pivot.
f=Form('compass')
f.lathe([(0,.427),(.038,.427),(.054,.374),(.076,.366),(.092,.336)],
        16,['bronze','honey','teal','deep'])
f.ring((0,.11,0),X,Z,.312,.018,'gold',20,5)
for i in range(4):
    d=X*cos(i*pi/2)+Z*sin(i*pi/2)
    f.shard(UP*.113,UP*.113+d*.316,.012,.065,'light',axis=UP)
f.sphere((0,.114,0),(.11,.049,.11),'gold',8,4)
f.build((.88,0,-1.8))

# A Cycles display case is saved in the editable Blender source file.
def aim(obj,loc,target):
    obj.location=blender(loc)
    obj.rotation_euler=(Vector(blender(target))-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.06))
bpy.context.object.name='Display floor'
bpy.context.object.data.materials.append(materials['deep'])
bpy.ops.object.camera_add()
scene.camera=bpy.context.object
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=7.2
aim(scene.camera,(.62,4.96,9),(-.22,.399,-.57))
for i,(pos,energy,size,color) in enumerate([
    ((-4,6,3),865,4,(1,.82,.6)),((3,4,-4),680,3,(.62,.82,1)),((5,4,2),340,4,(1,.88,.75))]):
    bpy.ops.object.light_add(type='AREA')
    light=bpy.context.object
    light.data.energy=energy
    light.data.shape='DISK'
    light.data.size=size
    light.data.color=color
    aim(light,pos,(0,.5,0))
scene.world=bpy.data.worlds.new('Sunlit sea')
scene.world.color=(.28,.38,.58)
scene.render.engine='CYCLES'
scene.cycles.device='CPU'
scene.cycles.samples=32
scene.cycles.use_denoising=False
scene.render.threads_mode='FIXED'
scene.render.threads=2
scene.render.resolution_percentage=100
scene.render.resolution_x=1440
scene.render.resolution_y=800
scene.render.image_settings.file_format='PNG'
scene.render.filepath='//models.png'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'

# Blender can write PNG text chunks even when the visible stamp is off.
# Turn off the individual fields too, including the local .blend filename.
scene.render.use_stamp=False
for prop in scene.render.bl_rna.properties:
    if prop.identifier.startswith('use_stamp_') and prop.type=='BOOLEAN' and not prop.is_readonly:
        setattr(scene.render,prop.identifier,False)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'work/observatory.blend'),compress=True)
(ROOT/'art/models.json').write_text(json.dumps(models,separators=(',',':'))+'\n')
if '--render' in sys.argv:
    bpy.ops.render.render(write_still=True)
