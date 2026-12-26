"""AXIS | original Blender 4.3 studies. Run with blender -b -t 6 -P factory.py -- fold"""
import argparse, os, sys, json, math
from pathlib import Path
import bpy
from mathutils import Vector, Matrix
from math import pi, sin, cos, sqrt, atan2, radians, exp
ROOT = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("asset")
parser.add_argument("--config",type=Path,default=ROOT/"factory.json")
parser.add_argument("--draft",action="store_true")
args = parser.parse_args(sys.argv[sys.argv.index("--")+1:])
cfg=json.loads(args.config.read_text(encoding="utf8"))
key=args.asset
spec=cfg["assets"][key]
out=cfg["render"]
for folder in ("renders","scenes","work"):
    (ROOT/folder).mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.name=key.upper()+" • "+spec["title"]
sc["disclaimer"]=cfg["notice"]
sc.render.engine="CYCLES"
sc.cycles.device="CPU"
sc.cycles.samples=4 if args.draft else out["samples"]
sc.cycles.use_adaptive_sampling=True
sc.cycles.adaptive_threshold=0.035
sc.cycles.max_bounces=4
sc.cycles.diffuse_bounces=2
sc.cycles.glossy_bounces=3
sc.cycles.use_denoising=True
try:sc.cycles.denoiser='OPENIMAGEDENOISE'
except TypeError:sc.cycles.use_denoising=False
sc.cycles.sample_clamp_indirect=3.5
sc.render.film_transparent=True
sc.render.resolution_percentage=100
sc.render.resolution_x=800 if args.draft else out["width"]
sc.render.resolution_y=600 if args.draft else out["height"]
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGBA'
sc.render.image_settings.color_depth='8'
sc.render.image_settings.compression=28
sc.view_settings.view_transform="AgX"
sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=out["exposure"]
sc.world=bpy.data.worlds.new("Blue studio")
sc.world.use_nodes=True
bg=sc.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.41,.53,.74,1)
bg.inputs[1].default_value=.45
bpy.context.preferences.filepaths.save_version=0
M={}
C={}
def rgb(h):
    def linear(x):return x/12.92 if x<.04045 else ((x+.055)/1.055)**2.4
    return tuple(linear(int(h[i:i+2],16)/255) for i in (1,3,5))
for n,(h,m,r,*e) in cfg["palette"].items():
    a=bpy.data.materials.new(n)
    a.use_nodes=True
    a.diffuse_color=(*rgb(h),1)
    base=a.node_tree.nodes.get("Principled BSDF")
    for k,v in (("Base Color",a.diffuse_color),("Metallic",m),("Roughness",r),("Emission Color",a.diffuse_color),("Emission Strength",e[0] if e else 0)):
        base.inputs[k].default_value=v
    M[n]=a
def layer(name):
    global col
    if name not in C:
        col=C[name]=bpy.data.collections.new(name)
        sc.collection.children.link(col)
    col=C[name]
def obj(name,data,xyz=(0,0,0),par=None,rot=(0,0,0)):
    o=bpy.data.objects.new(name,data)
    col.objects.link(o)
    if par is not None:o.parent=par
    o.location=xyz
    o.rotation_euler=rot
    if data is None:o.empty_display_size=.15
    return o
def group(name,xyz=(0,0,0),par=None,rot=(0,0,0)):
    return obj(name,None,xyz,par,rot)
def mesh(name,vs,faces,mat,xyz=(0,0,0),par=None,rot=(0,0,0),bev=0,sm=False):
    data=bpy.data.meshes.new(name)
    data.from_pydata(vs,[],faces)
    data.update()
    data.materials.append(M[mat])
    a=obj(name,data,xyz,par,rot)
    if sm:
        for p in data.polygons:p.use_smooth=True
    if bev>0:
        b=a.modifiers.new("Milled edge",'BEVEL')
        b.width=bev
        b.segments=3
        b.limit_method='ANGLE'
        b.angle_limit=.45
        b.harden_normals=True
        b.use_clamp_overlap=False
        w=a.modifiers.new("Face normals","WEIGHTED_NORMAL")
        w.keep_sharp=True
    return a
def contour(w,d,r,q=8):
    if r<=0:return [(w/2,d/2),(-w/2,d/2),(-w/2,-d/2),(w/2,-d/2)]
    r=min(r,w*.49,d*.49)
    return [(x*(w/2-r)+r*cos(j*pi/2+i*pi/(2*q)), y*(d/2-r)+r*sin(j*pi/2+i*pi/(2*q)))
         for j,(x,y) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for i in range(q+1)]
def prism(name,xy,h,mat,pos,par=None,b=0,rot=(0,0,0)):
    n=len(xy)
    vs=[(x,y,z) for z in [-h/2,h/2] for x,y in xy]
    f=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    o=mesh(name,vs,f,mat,pos,par,rot,b)
    if n>4:
        for p in list(o.data.polygons)[2:]:p.use_smooth=True
    return o
def box(n,pos,size,m,p=None,r=0,b=0,rot=(0,0,0)):
    w,d,h=size
    return prism(n,contour(w,d,r),h,m,pos,p,b,rot)
def circle(r,q):
    return [(r*cos(i*2*pi/q),r*sin(i*2*pi/q)) for i in range(q)]
def cyl(n,pos,r,h,m,p=None,b=0,rot=(0,0,0),q=64):
    return prism(n,circle(r,q),h,m,pos,p,b,rot)
def frame(n,pos,outer,inner,h,m,p=None,b=0,rot=(0,0,0)):
    q=len(outer)
    assert q==len(inner)
    vs=[(x,y,z) for z in (-h/2,h/2) for a in (outer,inner) for x,y in a]
    f=[]
    for i in range(q):
        j=(i+1)%q
        f.extend([(i,j,j+2*q,i+2*q),(j+q,i+q,i+3*q,j+3*q),(i+2*q,j+2*q,j+3*q,i+3*q),(j,i,i+q,j+q)])
    a=mesh(n,vs,f,m,pos,p,rot,b)
    for poly in a.data.polygons:
        if poly.index%4<2:poly.use_smooth=True
    return a
def ring(n,pos,r,ri,h,m,p=None,b=0,rot=(0,0,0),q=96):
    return frame(n,pos,circle(r,q),circle(ri,q),h,m,p,b,rot)
def rim(n,pos,size,r,t,m,p=None,b=0,rot=(0,0,0)):
    w,d,h=size
    return frame(n,pos,contour(w,d,r,12),contour(w-2*t,d-2*t,r-t,12),h,m,p,b,rot)
def line(n,pts,width,m,p=None,closed=False):
    data=bpy.data.curves.new(n,'CURVE')
    data.dimensions="3D"
    s=data.splines.new("POLY")
    s.points.add(len(pts)-1)
    for a,v in zip(s.points,pts):a.co=(*v,1)
    s.use_cyclic_u=closed
    data.bevel_depth=width
    data.bevel_resolution=2
    data.use_fill_caps=True
    data.materials.append(M[m])
    return obj(n,data,par=p)
X=(pi/2,0,0)
Y=(0,pi/2,0)
def screw(pos,r,p,rot=(0,0,0)):
    a=group("Fastener",pos,p,rot)
    cyl("Steel",(0,0,0),r,r*.43,"silver",a,r*.09,q=24)
    cyl("Hex socket",(0,0,.222*r),r*.54,.012*r,"black",a,q=6)
    return a
def studio():
    bpy.context.view_layer.update()
    points=[o.matrix_world@Vector(pt) for o in sc.objects if o.type in ("MESH","CURVE") for pt in o.bound_box]
    if spec["geometry"]=="drive":
        points=[o.matrix_world @ v.co for o in sc.objects if o.type=="MESH" for v in o.data.vertices]
        points.extend(o.matrix_world@Vector(pt) for o in sc.objects if o.type=="CURVE" for pt in o.bound_box)
    layer("90  |  Studio")
    cam=obj("Orthographic",bpy.data.cameras.new("Plate"))
    cam.data.type="ORTHO"
    sc.camera=cam
    view=Vector(spec["camera"]).normalized()
    q=(-view).to_track_quat("-Z","Y")
    cam.rotation_euler=q.to_euler()
    pts=[q.inverted()@v for v in points]
    lo=Vector(tuple(min(p[i] for p in pts) for i in range(3)))
    hi=Vector(tuple(max(p[i] for p in pts) for i in range(3)))
    target=q@((lo+hi)*.5)
    delta=hi-lo
    cam.location=target+view*32
    cam.data.ortho_scale=max(delta.x,delta.y*sc.render.resolution_x/sc.render.resolution_y)/(1-2*out["margin"])
    for s in cfg["studio"]:
        data=bpy.data.lights.new(s["name"],"AREA")
        data.shape="RECTANGLE"
        data.energy=s["watts"]
        data.size,data.size_y=s["size"]
        data.color=rgb(s["color"])
        l=obj(s["name"],data,target+Vector(s["pos"]))
        l.rotation_euler=(target-l.location).to_track_quat("-Z","Y").to_euler()
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.region_3d.view_perspective='CAMERA'
            space.overlay.show_overlays=False
            space.shading.color_type="MATERIAL"
    return cam
def build():
    generators={"fold":fold,"drive":drive,"compute":compute}
    generators[spec["geometry"]]()
    cam=studio()
    if not args.draft:
        scene=ROOT/"scenes"/(key+".blend")
        sc.render.filepath="//../renders/"+key+".png"
        bpy.ops.wm.save_as_mainfile(filepath=str(scene),compress=True,relative_remap=False)
        record=dict(asset=key,title=spec["title"],geometry=spec["geometry"],mesh_objects=sum(o.type=="MESH" for o in sc.objects),curve_objects=sum(o.type=="CURVE" for o in sc.objects),layers=list(C),camera_xyz=list(cam.location),ortho_scale=cam.data.ortho_scale,version=bpy.app.version_string)
        (ROOT/"work"/(key+".json")).write_text(json.dumps(record,ensure_ascii=False,indent=2))
    sc.render.filepath=str(ROOT/("work" if args.draft else "renders")/(key+".png"))
    bpy.ops.render.render(write_still=True)

def panel(p,theta):
    layer("04  |  Flexible display")
    def foldpoint(u,v,z):
        if abs(theta)<1e-8:return (u,v,z)
        R=.235/theta
        a=min(theta,abs(u)/R)
        k=max(0,abs(u)-.235)
        x=R*sin(a)+k*cos(a)
        return (math.copysign(x,u),v,z+R*(1-cos(a))+k*sin(a))
    def surface(name,w,d,r,z,h,mat,art=False):
        nu,nv=(420,270) if art else (128,1)
        vs=[]; fs=[]; colors=[]
        for i in range(nu+1):
            u=(i/nu-.5)*w
            l=d*.5-r+sqrt(max(0,r*r-max(0,abs(u)-w*.5+r)**2))
            x=u/w+.5
            for j in range(nv+1):
                v=(j/nv*2-1)*l
                vs.append(foldpoint(u,v,z))
                if i and j:
                    k=len(vs)-1
                    fs.append((k-nv-2,k-1,k,k-nv-1))
                if art:
                    y=v/d+.5
                    a=y-.84+.255*sin(x*5.6-.9)+.155*x
                    c=y-.30-.17*sin(x*5.2-2.)-.04*x
                    f=exp(-abs(a)*15)*(.75+.25*sin(x*7))
                    g=exp(-abs(c)*16)
                    b=exp(-((x-.4)**2+(y-.45)**2)*8)
                    shine=exp(-(a/.014)**2)+exp(-(c/.012)**2)*.6
                    ripple=(.5+.5*cos(a*240+.8*sin(6*x)))**6 * exp(-abs(a)*15)
                    gold=exp(-abs(c+.09-.08*x)*75)
                    colors.append((.005+shine*.24+gold*1.15+.035*b,.004+f*f*.91+g*g*.42+shine*.47+ripple*.18+gold*.45,.014+f*.78+g*.73+shine*.44+b*.15+ripple*.54,1))
        ob=mesh(name,vs,fs,mat,(0,0,0),p,sm=True)
        if h:
            o=ob.modifiers.new("Layer thickness","SOLIDIFY")
            o.thickness=h
            o=ob.modifiers.new("Polish","BEVEL")
            o.width=h*.22;o.segments=3
        if art:
            colorset=ob.data.color_attributes.new(name="Aurora",type='FLOAT_COLOR',domain='POINT')
            colorset.data.foreach_set("color",[c for sample in colors for c in sample])
            m=M[mat].copy()
            ob.data.materials[0]=m;m.name="Aurora • display"
            bs=m.node_tree.nodes.get("Principled BSDF")
            bs.inputs["Metallic"].default_value=.0
            bs.inputs["Roughness"].default_value=.18
            bs.inputs["Specular IOR Level"].default_value=.095
            bs.inputs["Emission Strength"].default_value=.41
            node=m.node_tree.nodes.new("ShaderNodeVertexColor")
            node.layer_name="Aurora"
            node.location=(-480,250)
            for pin in ("Base Color","Emission Color"):m.node_tree.links.new(node.outputs[0],bs.inputs[pin])
    surface("Polished perimeter",7.32,7.92,.43,.0,.115,"silver")
    surface("Seal",7.26,7.86,.41,.034,.046,"black")
    surface("Aurora • continuous OLED",7.04,7.64,.34,.041,0,"glass",True)
    a=group("Front sensor",foldpoint(1.88,3.52,.052),p,(0,-theta,0))
    cyl("Aperture",(0,0,0),.104,.022,"black",a)
    cyl("Lens",(0,0,.014),.063,.01,"lens",a)
    cyl("Reflection",(-.02,.02,.022),.019,.005,"cyan",a)
def lens(p,x,y,r):
    a=group("Optics",(x,y,.135),p)
    for z,f,h,m in [(0,1,.12,"titanium"),(.075,.95,.06,"edge"),(.107,.87,.06,"black"),(.139,.68,.018,"glass"),(.15,.54,.024,"lens")]:
        cyl("Barrel",(0,0,z),r*f,h,m,a,h*.19)
    ring("Aperture",(0,0,.164),.38*r,.34*r,.006,"teal",a)
    cyl("Glint",(-.18*r,.22*r,.166),r*.095,.007,"cyan",a)
def fold():
    theta=radians(spec["tilt_deg"])
    layer("01  |  Dual rail hinge")
    for sign in (-1,1):
        a=group("Hinge rail",(.115*sign,0,0))
        cyl("Spine",(0,0,0),.114,7.82,"titanium",a,.01,X)
        for j in range(18):
            y=(j-8.5)*.427
            cyl("Knuckle",(0,y,0),.138,.39,"silver" if j%3 else "slate",a,.012,X)
            cyl("Bushing",(0,y-.15,0),.145,.045,"gold" if j%3==0 else "edge",a,.006,X)
        cyl("Endcap",(0,-3.95,0),.142,.18,"edge",a,.02,X)
        cyl("Pivot",(0,-4.05,0),.082,.04,"slate",a,.004,X)
    for s in (-1,1):
        layer("02  |  Chassis")
        a=group("Left wing" if s<0 else "Right wing",(.22*s,0,0),rot=(0,-s*theta,0))
        p=group("Carrier",(s*1.724,0,0),a)
        box("Unibody",(0,0,-.105),(3.45,7.96,.26),"titanium",p,.395,.045)
        box("Insulator",(0,0,.035),(3.255,7.76,.072),"black",p,.325,.022)
        rim("Chamfer",(0,0,.056),(3.45,7.96,.10),.395,.083,"edge",p,.014)
        rim("Antenna break",(0,0,-.145),(3.46,7.97,.042),.395,.03,"slate",p,.006)
        for j in range(7):
            for side in (-1,1):
                cyl("Speaker slot",(side*(.60+j*.101),-3.982,-.039),.034,.021,"black",p,rot=X,q=20)
        box("Port",(0,-3.985,-.045),(.68,.134,.017),"black",p,.062,rot=X)
        box("Tongue",(0,-3.999,-.045),(.44,.036,.023),"gold",p,.015,rot=X)
        for k in (1.25,-.08):
            box("Key",(s*1.747,k,-.035),(.148,.86,.066),"silver",p,.066,.011,Y)
        layer("03  |  Devices")
        box("Board",(0,0,.085),(3.19,7.62,.06),"pcb",p,.325,.014)
        box("Power pack",(0,-.39,.13),(2.85,4.31,.115),"graphite",p,.17,.036)
        rim("Gasket",(0,-.39,.19),(2.76,4.21,.016),.136,.026,"slate",p)
        for x in [-1.44,1.44]:
            for y in [-3.43,-2.4,1.46,3.48]:
                screw((x,y,.142),.071,p)
        for i in range(7):
            if s<0 and i<5:continue
            x=(i-3)*.375
            box("Connector",(x,-3.13,.157),(.316,.59,.097),"polymer" if i%2 else "titanium",p,.047,.018)
            for j in range(3):
                box("Contact",(x+(j-1)*.075,-3.51,.133),(.047,.139,.045),"gold",p)
        if s<0:
            original=p
            p=group("Optical bay",par=p)
            p.scale.y=-1
            box("Camera block",(-.47,2.58,.16),(1.92,1.91,.14),"slate",p,.325,.038)
            for x,y,r in [(-.89,3.01,.437),(-.89,2.06,.425),(-.033,2.57,.37)]:
                lens(p,x,y,r)
            cyl("Flash",(-.018,3.19,.245),.14,.065,"ceramic",p,.012)
            for i in range(5):
                box("Sensor logic",(.981,1.98+i*.323,.162),(.64,.228,.092),"black" if i%2 else "silver",p,.038,.009)
            for j in range(2):
                box("Flexible cable",(-.49+j*.74,-.39,.211),(.42,4.59,.022),"copper",p,.052)
                for i in range(5):
                    box("Trace",(-.49+j*.74+(i-2)*.054,-.39,.229),(.012,4.57,.004),"gold",p)
            for i in range(5):box("Index",(.974,-2.19+i*.092,.217),(.41,.035,.01),"titanium",p)
            p=original
        else:
            for i in range(3):
                for j in range(2):
                    box("Control",(i*.917-.917,2.306+j*.81,.174),(.815,.701,.136),"titanium" if i%2 else "graphite",p,.059,.023)
                    for k in range(5):
                        box("Bond pad",(i*.917-.917+(k-2)*.14,1.92+j*.81,.148),(.066,.084,.038),"gold",p)
            cyl("Ferrite",(0,-.512,.215),1.323,.048,"black",p,.02,q=96)
            count=spec["coil_turns"]
            pts=[]
            for j in range(count*96+1):
                t=2*pi*j/96;r=.545+.69*j/(count*96)
                pts.append((r*cos(t),-.512+r*sin(t),.264))
            line("Induction winding",pts,.295/count,"copper",p)
            ring("Inner shield",(0,-.512,.246),.495,.411,.046,"titanium",p,.006)
            for i in range(3):
                box("Cable",(.79+i*.117,-2.307,.204),(.075,.688,.039),"copper",p)
        for y in [-2.62,-1.97,1.16,2.88]:
            box("Hinge tie",(-1.55*s,y,.168),(.445,.315,.076),"silver",p,.057,.012)
            screw((-s*1.425,y,.218),.082,p)
        layer("00  |  Rear shells")
        back=group("Shell",(0,0,-spec["cover_gap"]),p)
        box("Satin shell",(0,0,0),(3.44,7.93,.147),"case",back,.394,.052)
        rim("Trim",(0,0,.066),(3.36,7.85,.056),.343,.063,"silver",back,.012)
        box("Thermal pad",(0,0,.086),(3.04,7.52,.056),"slate",back,.242,.012)
    layer("04  |  Flexible display")
    panel(group("Screen • exploded",(0,.18,spec["display_lift"])),theta)
def compute():
    layer("10  |  Package substrate")
    a=group("Socket")
    for z,h,w,d,r,m in [(-.53,.22,7.38,6.18,.43,"slate"),(-.385,.07,7.45,6.25,.44,"silver"),(-.262,.16,7.3,6.1,.38,"graphite"),(-.157,.045,7.28,6.08,.37,"copper"),(-.047,.16,7.35,6.15,.39,"pcb"),(.073,.061,7.38,6.18,.39,"titanium"),(.147,.077,7.34,6.14,.39,"pcb")]:
        box("Carrier",(0,0,z),(w,d,h),m,a,r,.012 if h<.1 else .032)
    rim("Shield frame",(0,0,.231),(7.26,6.06,.15),.364,.117,"silver",a,.022)
    rim("Edge trace",(0,0,.21),(6.96,5.76,.044),.241,.033,"gold",a,.008)
    for s in (-1,1):
        for i in range(32):
            box("Edge finger",((i-15.5)*.188,s*3.055,-.256),(.101,.046,.125),"gold",a,.012,.006)
        for j in range(26):
            box("Castellation",(s*3.65,(j-12.5)*.19,-.256),(.043,.108,.125),"gold",a,.012,.006)
        for t in (-1,1):
            cyl("Seat",(s*3.205,t*2.625,.222),.182,.065,"graphite",a,.009)
            screw((s*3.205,t*2.625,.264),.137,a)
            for j in range(11):
                x=.24+j*.222
                end=x*.71
                line("Fan-out",[(s*x,t*2.69,.203),(s*x,t*(2.38-.016*j),.203),(s*end,t*(2.38-.016*j-x*.29),.203),(s*end,t*1.125,.203)],.014,("gold","teal","cyan","teal")[j%4],a)
                cyl("Via",(s*x,t*2.701,.21),.034,.026,"gold",a,q=16)
        for i in range(10):
            x=(i-4.5)*.425
            box("I/O",(x,s*2.427,.254),(.336,.423,.091),"black",a,.033,.014)
            for j in (-1,1):
                box("Terminal",(x,s*2.427+.177*j,.274),(.338,.079,.096),"silver",a,.01,.009)
            box("I/O indicator",(x,s*2.427,.309),(.17,.027,.017),"cyan" if i in (0,1,7) else "teal",a)
        for i in range(10):
            box("Capacitor",(s*3.196,(i-4.5)*.377,.275),(.201,.274,.16),"polymer",a,.022,.016)
            for j in (-1,1):
                box("Lead",(s*3.196,(i-4.5)*.377+j*.113,.291),(.204,.055,.135),"gold",a,.014,.009)
    layer("11  |  Interposer")
    box("Ceramic",(0,0,.295),(5.97,3.908,.19),"graphite",a,.18,.037)
    rim("Silicon perimeter",(0,0,.39),(5.91,3.848,.07),.146,.053,"copper",a,.01)
    for i in range(38):
        for s in (-1,1):
            x=(i-18.5)*.144
            box("Pad",(x,s*1.948,.238),(.083,.094,.091),"gold",a)
    layer("12  |  Stacked memory")
    for s in (-1,1):
        for t in (-1,1):
            p=group("Memory tile",(s*2.189,t*.89,.414))
            box("Bump bed",(0,0,.032),(1.251,1.595,.082),"titanium",p,.082,.015)
            for i in range(spec["tiers"]):
                z=.111+i*.129
                box("Silicon",(0,0,z),(1.174,1.51,.089),"case",p,.043,.014)
                box("Bond",(0,0,z+.056),(1.139,1.464,.026),"copper" if i%2 else "gold",p,.041,.005)
            z+=.114
            box("Cap",(0,0,z),(1.16,1.491,.088),"titanium",p,.047,.016)
            box("Passivation",(0,0,z+.051),(1.049,1.38,.033),"glass",p,.026,.006)
            for i in range(3):
                for j in range(4):
                    box("Bank",((i-1)*.325,(j-1.5)*.319,z+.074),(.298,.278,.018),"slate" if (i+j)%3 else "case",p,.013,.003)
            for j in range(8):
                box("TSV",(.476,(j-3.5)*.156,z+.078),(.024,.06,.019),"gold",p)
    layer("13  |  Compute engines")
    for z,h,w,d,r,m in [(.539,.256,2.858,3.517,.116,"black"),(.706,.105,2.817,3.476,.104,"copper"),(.857,.191,2.884,3.542,.11,"silver"),(.983,.056,2.794,3.465,.089,"graphite"),(1.082,.142,2.65,3.318,.08,"glass")]:
        box("Compute die",(0,0,z),(w,d,h),m,a,r,.017)
    rim("Luminous bus",(0,0,1.102),(2.667,3.342,.051),.081,.032,"cyan",a,.006)
    for i in range(16):
        box("Solder column",((i-7.5)*.162,-1.753,.533),(.085,.122,.159),"gold",a,.022,.011)
    for u in (-1,1):
        for v in (-1,1):
            p=group("Core array",(u*.641,v*.805,1.164))
            box("Tile",(0,0,0),(1.153,1.457,.059),"teal",p,.041,.009)
            box("Logic",(0,0,.027),(1.114,1.417,.054),"glass",p,.031,.009)
            for i in range(3):
                for j in range(4):
                    x=(i-1)*.345;y=(j-1.5)*.327
                    box("Core",(x,y,.064),(.31,.292,.034),["case","glass","slate","teal"][(i+2*j)%4],p,.014,.003)
                    for k in range(3):
                        box("Cell",(x-.062+k*.063,y,.086),(.021,.21,.009),"teal" if (i+j)%3 else "titanium",p)
            for j in range(15):
                box("Fine pitch",(-.552*u,(j-7)*.089,.055),(.022,.053,.022),"gold",p)
    for i in (-1,1):
        box("Crossbar",(0,.035*i,1.199),(2.542,.021,.018),"cyan",a)
        box("Crossbar",(.035*i,0,1.199),(.021,3.201,.018),"cyan",a)
    layer("14  |  Data paths")
    count=spec["lanes"];pitch=spec["pitch"]
    for s in (-1,1):
        for t in (-1,1):
            for j in range(count):
                dy=(j-(count-1)*.5)*pitch
                y=t*(.89+dy)
                # Controlled arcs between banks and logic. The illuminated segments mark packets.
                pts=[]
                for i in range(49):
                    f=i/48
                    pts.append((s*(1.18+f*.704),y,1.21+f*(.59+spec['tiers']*.129-1.21)+(.283+.069*cos(j*1.2))*sin(pi*f)))
                line("Bridge",pts,.017,"cyan" if t*s>0 else "copper",None)
                k=8+(j*4)%24
                line("Bridge packet",pts[k:k+8],.025,"glow" if t*s>0 else "amber")
        for j in range(count+2):
            delta=(j-(count+1)/2)*pitch
            pts=[]
            for i in range(85):
                f=i/84
                x=s*(3.295+1.24*sin(f*2.17)+.11*f-delta*sin(pi*f*.5))
                y=s*(delta*cos(pi*f*.5)+3.75*f**1.62)
                z0=.364+(.825+.31*delta)*sin(pi*f)**2+.42*f
                pts.append((x,y,z0))
            line("Data ribbon",pts,.029,["teal","cyan","teal","cyan","teal","copper","amber","copper"][j%8])
            k=8+((j+1)*9)%54
            line("Transfer pulse",pts[k:k+12],.038,"glow" if j<5 else "amber")
            cyl("Termination",pts[-1],.05,.165,"gold",rot=X,q=16)
            cyl("Pulse",(pts[-1][0],pts[-1][1]+s*.093,pts[-1][2]),.035,.028,"cyan",rot=X,q=16)
        box("Receiver",(s*3.374,0,.381),(.214,1.124,.227),"slate",a,.072,.019)
        for j in range(count+2):
            box("Port",(s*3.39,(j-(count+1)/2)*pitch,.502),(.173,.059,.016),"cyan" if j<4 else "silver",a)

def tooth(r1,r2,arc,gap,fillet=.091):
    k=math.tan(arc)
    t1=r1*k-gap
    t2=r2*k-gap
    c=[Vector((r1,-t1)),Vector((r2,-t2)),Vector((r2,t2)),Vector((r1,t1))]
    vs=[]
    for i,b in enumerate(c):
        a=b+(c[i-1]-b).normalized()*fillet
        d=b+(c[(i+1)%4]-b).normalized()*fillet
        for j in range(9):
            t=j/8
            vs.append(tuple((1-t)**2*a+2*t*(1-t)*b+t*t*d))
    return vs
def rotz(angle):return (0,0,angle)
def drive():
    layer("20  |  Splined shaft")
    s=spec["spread"]
    a=group("Axial assembly",rot=Y)
    nm=spec["magnets"];nt=spec["windings"]
    cyl("Shaft blank",(0,0,0),.261,s*7.84,"silver",a,.024,q=96)
    cyl("Stub shaft",(0,0,3.92*s+.491),.239,1.147,"titanium",a,.016)
    for i in range(18):
        g=group("Spline tooth",par=a,rot=rotz(i*pi/9))
        box("Spline",(.247,0,3.92*s+.479),(.062,.046,.929),"silver",g,.015,.008)
    for side in (-1,1):
        for dz,r,h,m in [(0,.42,.275,"titanium"),(.262,.381,.187,"edge"),(.419,.317,.086,"gold"),(.481,.317,.037,"slate")]:
            cyl("Stepped race",(0,0,side*(3.13*s+dz)),r,h,m,a,.013)
    ring("Output lip",(0,0,3.92*s+1.065),.227,.139,.077,"silver",a,.012)
    cyl("Recess",(0,0,3.92*s+1.069),.138,.024,"graphite",a)
    for side in (-1,1):
        layer("21  |  Magnet rotor" if side<0 else "23  |  Rotor spider")
        p=group("Rotor",(0,0,side*3.065*s),a,(pi if side>0 else 0,0,0))
        for r0,r1,h,z,mat in [(2.435,2.212,.313,-.043,"titanium"),(2.447,2.322,.081,-.181,"edge"),(2.447,2.322,.057,.086,"silver"),(2.45,2.367,.049,-.073,"slate"),(2.424,2.317,.027,.13,"teal"),(.763,.268,.419,.004,"slate"),(.783,.675,.115,.154,"edge"),(.776,.654,.082,-.201,"silver"),(.556,.268,.552,.0,"silver"),(.488,.275,.605,.0,"titanium"),(1.04,.963,.232,-.027,"silver"),(2.243,.999,.119,-.048,"case")]:
            ring("Machined ring",(0,0,z),r0,r1,h,mat,p,.008)
        for j in range(nm):
            g=group("Magnet pole",par=p,rot=rotz((j+.5)*2*pi/nm))
            box("Web",(.864,0,-.018),(.48,.254,.229),"titanium",g,.053,.018,rotz(.024))
            screw((.607,0,.223),.064,g)
            screw((.604,0,-.239),.068,g,(pi,0,0))
            prism("Pole shoe",tooth(1.047,2.082,pi/nm,.039),.181,("teal" if j%2 else "slate"),(0,0,.079),g,.023)
            prism("Inlay",tooth(1.109,2.017,pi/nm,.101),.019,("glass" if j%2 else "titanium"),(0,0,.171),g,.006)
            for k in (-1,0,1):
                box("Register",(1.899,k*.096,.186),(.081,.031,.015),"cyan" if j%2 else "silver",g,.011)
            screw((2.301,0,.133),.075,g)
            screw((2.316,0,-.229),.069,g,(pi,0,0))
            for k in (-1,1):
                # Curved ribs on the outboard face of the rotor
                h=group("Cooling rib",par=g,rot=rotz(k*.15))
                vs=[]
                for t in (1,-1):
                    for i in (range(15) if t==1 else reversed(range(15))):
                        u=i/14;r=1.02+u*1.212;ang=.169*u**2 + t*(.021+.018*(1-u))
                        vs.append((r*cos(ang),r*sin(ang)))
                prism("Blade",vs,.188,"silver",(0,0,-.179),h,.012)
                box("Inset",(1.51,.074,-.115),(.644,.114,.026),"teal" if k>0 else "titanium",h,.045,.009,rotz(.167))
        for r,h,z,w,m in [(2.201,.06,-.228,.085,"silver"),(1.116,.05,-.23,.066,"edge"),(1.255,.018,-.121,.026,"copper"),(1.939,.018,-.119,.026,"copper"),(2.257,.017,-.222,.024,"cyan")]:
            ring("Trim",(0,0,z),r,r-w,h,m,p,.004)
    layer("22  |  Segmented stator")
    p=group("Winding carrier",par=a)
    for r,ri,z,h,m in [(2.575,2.357,-.368,.409,"case"),(2.575,2.37,-.131,.089,"titanium"),(2.584,2.375,-.057,.067,"silver"),(2.586,2.38,-.55,.064,"silver"),(2.581,2.532,-.267,.058,"copper"),(.955,.794,-.093,.692,"titanium"),(.964,.804,.279,.067,"edge"),(.948,.873,.322,.028,"copper")]:
        ring("Yoke",(0,0,z),r,ri,h,m,p,.012)
    for i in range(nt):
        g=group("Stator section",par=p,rot=rotz((i+.5)*2*pi/nt))
        box("Mount",(2.259,0,-.341),(.298,.385,.316),"slate",g,.062,.019)
        prism("Armature",tooth(1.021,2.139,pi/nt,.16),1.149,"slate",(0,0,0),g,.023)
        for side in (-1,1):
            prism("Insulator",tooth(.992,2.165,pi/nt,.093),.069,"graphite",(0,0,side*.518),g,.012)
            prism("Face lamination",tooth(1.028,2.125,pi/nt,.127),.035,"titanium",(0,0,side*.57),g,.007)
        for j in range(7):
            box("Lamination",(1.244+j*.111,0,.589),(.011,.301+j*.059,.004),"slate",g)
        path=tooth(.961,2.211,pi/nt,.083,.153)
        # A continuous wire winds upward around each trapezoidal core
        pts=[(x,y,-.452+(.905/12)*(j+k/len(path))) for j in range(12) for k,(x,y) in enumerate(path)]
        line("Enamelled copper",pts,.0364,"copper",g)
        screw((2.463,0,.002),.084,g)
        box("Retainer",(2.573,0,-.349),(.078,.36,.325),"titanium",g,.032,.012)
        for j in (-1,1):
            box("Keyway",(2.615,.086*j,-.349),(.012,.046,.221),"silver",g)
    layer("24  |  Terminals")
    bus=group("Terminal strip",par=a,rot=rotz(pi*1.157))
    box("Socket",(2.593,0,-.26),(.364,.894,.549),"slate",bus,.093,.025)
    for j in (-1,0,1):
        cyl("Contact",(2.843,.258*j,-.218),.096,.323,"copper",bus,.018,Y)
        cyl("Sleeve",(2.742,.258*j,-.218),.116,.113,"ceramic",bus,.009,Y)

if __name__=="__main__":build()
