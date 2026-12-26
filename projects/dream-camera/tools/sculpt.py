"""Original low-poly sculpture set. Run from project root with
blender --background --factory-startup --python tools/sculpt.py
 Coordinates in modeling routines are x right, y up, z toward viewer.
 The blend stores independent editable, colored parts. Custom .dcm format
 interleaves quantized position, normal, diffuse tint and emission.
 Two index streams share these vertices. The second skips alternate rings
 on curved ornaments while keeping endpoints, caps and wing outlines.
"""
import bpy, math, random, struct, os, pathlib
from mathutils import Vector, Matrix
from math import sin, cos, pi, sqrt
from collections import defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / 'assets'
rng = random.Random(5)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system='METRIC'
collections = []
grids = {}
def group(name):
    global coll
    coll = bpy.data.collections.new(name)
    scene.collection.children.link(coll)
    collections.append(coll)
gold='f6bb63'; light='fff1ac'; silver='a9dcdf'; dark='132438'
def bvec(v): return (v[0],-v[2],v[1])
def gvec(v): return (v[0],v[2],-v[1])
def rgb(h):
    if not isinstance(h,str): return list(h)[:3]
    return [int(h[i:i+2],16) for i in (0,2,4)]
def mix(a,b,f): return [x+(y-x)*max(0,min(1,f)) for x,y in zip(rgb(a),rgb(b))]
def tint(c,f): return [min(255,x*f) for x in rgb(c)]
mats = {}
def mat(c,e):
    key = tuple(round(x) for x in rgb(c)) + (round(e*255),)
    if key not in mats:
        m=bpy.data.materials.new('pigment_%02x%02x%02x_%d'%key)
        m.diffuse_color=tuple((v/255)**2.2 for v in key[:3])+(1.0,)
        m['light']=key[3]
        m['sRGB']=list(key[:3])
        mats[key]=m
    return mats[key]
def mesh(name,verts,faces,c,e=0,smooth=True,bevel=0):
    data = bpy.data.meshes.new(name)
    data.from_pydata([bvec(v) for v in verts],[],faces); data.update()
    obj=bpy.data.objects.new(name,data); coll.objects.link(obj)
    if type(c)==list and len(c)>0 and (isinstance(c[0],str) or type(c[0]) in (tuple,list)):
        keys={}
        for i,p in enumerate(data.polygons):
            m=mat(c[i],e[i] if isinstance(e,list) else e)
            if m.name not in keys:
                keys[m.name]=len(data.materials); data.materials.append(m)
            p.material_index=keys[m.name]; p.use_smooth=smooth
    else:
        data.materials.append(mat(c,e))
        if smooth:
            for p in data.polygons:p.use_smooth=True
    if bevel>0:
        mod=obj.modifiers.new('Soft machine edge','BEVEL'); mod.width=bevel;mod.segments=2
        mod.harden_normals=True
        obj.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
    return obj
def ell(name,o,r,c,e=0,n=16,m=10):
    v=[]; f=[]
    for j in range(m+1):
        p=pi*(j/m-.5)*.9999
        for i in range(n):
            a=i*2*pi/n
            v.append((o[0]+r[0]*cos(p)*cos(a),o[1]+r[1]*sin(p),o[2]+r[2]*cos(p)*sin(a)))
            if j>0:
                a0=(j-1)*n+i;a1=(j-1)*n+(i+1)%n
                f.append((a0,a0+n,a1+n,a1))
    obj=mesh(name,v,f,c,e)
    grids[obj.name]=(n,m,False)
    return obj
def box(name,p,s,c,e=0,b=0):
    x,y,z=p;w,h,d=(a/2 for a in s)
    vs=[(x+i*w,y+j*h,z+k*d) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
    return mesh(name,vs,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],c,e,False,b)
def tube(name,pts,r,c,e=0,n=6):
    v=[];faces=[]
    axis=Vector((0,1,0))
    for j,p in enumerate(pts):
        rr = r[j] if isinstance(r,(tuple,list)) else r
        d=(Vector(pts[min(len(pts)-1,j+1)])-Vector(pts[max(0,j-1)])).normalized()
        if abs(d.dot(axis))>0.998:axis=Vector((0,0,1))
        b=d.cross(axis).normalized();axis=b.cross(d).normalized()
        for i in range(n):
            t=i*2*pi/n
            v.append(Vector(p)+rr*(cos(t)*axis+sin(t)*b))
            if j>0:
                a=(j-1)*n+i;h=(j-1)*n+(i+1)%n
                faces.append((a,h,h+n,a+n))
    faces.append(tuple(reversed(range(n)))); faces.append(tuple(range(len(v)-n,len(v))))
    obj=mesh(name,v,faces,c,e)
    grids[obj.name]=(n,len(pts)-1,True)
    return obj
def ring(name,o,r,minor,c,e=0,n=36):
    return tube(name,[(o[0]+cos(i*2*pi/n)*r,o[1]+sin(i*2*pi/n)*r,o[2]) for i in range(n+1)],minor,c,e,6)
def hermite(a,b,c,d,t):
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(-a+3*b-3*c+d)))
def spline(nodes,step=4):
    out=[]
    for i in range(len(nodes)-1):
        for j in range(step):
            out.append(tuple(hermite(a,b,c,d,j/step) for a,b,c,d in zip(nodes[max(0,i-1)],nodes[i],nodes[i+1],nodes[min(i+2,len(nodes)-1)])))
    return out+[nodes[-1]]
def diamond(name,o,dx,dy,c,e):
    o=Vector(o); dx=Vector(dx);dy=Vector(dy)
    mesh(name,[o+dx,o+dy,o-dx,o-dy],[(0,1,2,3)],c,e)

group('01  |  Tide-carrier')
# Long tapering tail, tenon at the shoulder and raised rostrum
knots=[(-5.5,.56,.04,.08),(-5.15,.54,.21,.24),(-4.6,.32,.27,.25),(-3.9,.1,.37,.3),(-3.1,-.01,.48,.39),(-2.4,.025,.61,.54),(-1.65,.11,.80,.78),(-.6,.075,1.07,1.02),(.4,0,1.24,1.29),(1.6,-.07,1.31,1.42),(2.6,-.135,1.18,1.29),(3.55,-.18,.9,.99),(4.12,-.17,.56,.72),(4.5,-.12,.25,.49),(4.64,-.095,.02,.04)]
profile=spline(knots,5)
def shell(p,a,offset=0):
    x,y,h,w=p;return (x,y+(h+offset)*cos(a),(w+offset)*sin(a))
v=[];fs=[];cs=[];es=[];n=48
for k,p in enumerate(profile):
    x,y,h,w=p
    for i in range(n):
        a=i*2*pi/n
        rib=0 if cos(a)>-.13 else .015*sin(a*24)*min(1,h)
        v.append(shell(p,a,rib))
        if k:
            a0=(k-1)*n+i; a1=(k-1)*n+(i+1)%n
            fs.append((a0,a1,a1+n,a0+n))
            base=cos(a+pi/n)
            # Both sides have slightly different constellations
            j=abs(i+.5-n/2)
            t=base+.31+.065*sin(2*x)+.05*sin(x*1.3+a*5)
            c=mix('327990','0b2e51',base+.06)
            if t<.03: c=mix('faf0cf','89b7bc',min(1,-t*.78+.12*sin(a*24)))
            elif t<.13:c=mix('7bddde','307899',t*6)
            if base<-.20 and x>1.0 and i%2==0: c=tint(c,.92)
            cs.append(tint(c,1+rng.uniform(-.025,.025)))
            es.append(.19+.18*max(0,base))
body=mesh('Sea / sky countershade',v,fs,cs,es)
grids[body.name]=(n,len(profile)-1,False)
for sign in [-1,1]:
    # Dotted and gilded lateral line
    line=[shell(p,sign*(1.84+.08*sin(1.2*p[0])),.035) for p in profile[4:-3]]
    tube('Stern seam',line,[.013+.013*sin(pi*i/(len(line)-1)) for i in range(len(line))],gold,.55,5)
    for j in range(10):
        a=sign*(1.99+j*.112)
        pts=[shell(p,a+.05*sign*cos(k*.12),.032) for k,p in enumerate(profile[35:-2])]
        tube('Ventral flute',pts,[.001+.013*sin(pi*i/(len(pts)-1)) for i in range(len(pts))],'537d8c',.16,4)
    tube('Smile',[shell(p,sign*(1.75-.16*(p[0]-2)),.045) for p in profile[47:-1]],.029,'10233e',.05)
    p=profile[48];x,y,z=shell(p,sign*1.67,.012)
    ell('Eye shadow',(x,y,z),(.245,.168,.07),'0b2134',0)
    ring('Orbit',(x,y,z+sign*.05),.126,.023,gold,.6,20)
    ell('Amber',(x,y,z+sign*.08),(.083,.078,.03),'ffe08f',.95,12,6)
    ell('Cornea',(x+.03,y+.025,z+sign*.11),(.027,.027,.01),'fffbe4',1,8,4)
    for _ in range(94):
        p=rng.choice(profile[10:-7]);a=sign*rng.uniform(.45,1.56);o=shell(p,a,.034)
        s=rng.uniform(.009,.038)*(1.5 if rng.random()<.13 else 1)
        ell('Fleck',o,(s*1.3,s,s),rng.choice([silver,light,'6ec7cd']),.85,5,3)
    # Stars along the side: a hand-drawn navigational constellation
    pts=[shell(profile[k],a*sign,.06) for k,a in [(21,1.17),(28,1.34),(32,1.02),(38,1.25),(42,.94),(45,1.1)]]
    tube('Atlas',pts,.009,gold,.75,4)
    for j,p in enumerate(pts):
        s=.083 if j%2 else .055
        diamond('Chart star',p,(s,0,0),(0,s*1.7,0),light,1)
        ell('Star node',p,(.028,.028,.028),'fffdda',1,6,4)
    def fin(name,nodes,c,under):
        v=[];fs=[];cs=[];ed=[]
        for k,(x,y,z,width,pitch,thick) in enumerate(spline(nodes,5)):
            ed.append((x+width,y+pitch,z*sign))
            for i in range(16):
                a=2*pi*i/16
                v.append((x+cos(a)*width,y+sin(a)*thick+cos(a)*pitch,z*sign))
                if k:
                    b=(k-1)*16+i;h=(k-1)*16+(i+1)%16
                    face=(b,h,h+16,b+16)
                    fs.append(face if sign>0 else tuple(reversed(face)))
                    cs.append(mix(c,under,.10 if i<8 else .9) if i not in (0,15) else gold)
        fillet=mesh(name,v,fs,cs,.21)
        grids[fillet.name]=(16,len(v)//16-1,False)
        tube('Fin leading edge',ed,.017,light,.67,5)
    fin('Pectoral wing',[(1.25,-.43,.85,.42,.14,.155),(.92,-.58,1.46,.56,.18,.16),(.23,-.91,2.22,.55,.21,.14),(-.8,-1.34,3.05,.38,.18,.1),(-1.65,-1.54,3.5,.12,.095,.052),(-2.02,-1.48,3.66,.01,.01,.012)],'367f95','fff3cd')
    fin('Fluke',[(-5.32,.51,.005,.28,-.13,.136),(-5.68,.65,.42,.59,-.16,.15),(-5.95,.88,1.16,.48,-.17,.13),(-6.4,1.27,1.86,.22,-.11,.072),(-6.66,1.64,2.23,.015,-.01,.012)],'286b86','92d0c9')
tube('Dorsal crest',spline([(-2.36,.60,0),(-2.55,.82,0),(-2.77,1.05,0),(-3,1.17,0)]),[.24,.23,.21,.19,.175,.14,.103,.075,.05,.04,.03,.02,.01],'24617a',.15,8)
# A fine crescent of clockwork over the whale's back
for r in [.59,.645]:
    ring('Brass saddle',(.45,1.40,0),r,.015,gold,.84,36)
for j in range(9):
    a=pi*j/8
    ell('Saddle bead',(.45+.65*cos(a),1.40+.65*sin(a),0),(.03,.03,.035),light,.86,6,4)
diamond('North',(.45,1.56,0),(.115,0,0),(0,.35,0),light,.95)
group('02  |  Night moth')
# Wings with radial veins, scalloped hindwings and translucent-looking eyespots.
for s in [-1,1]:
    for upper in [True,False]:
        points = [(0,.08),(.45,.61),(.97,.94),(1.4,1.02),(1.29,.64),(1.26,.44),(1.13,.35),(1.17,.22),(.91,.15),(.9,.04),(.49,-.1),(.035,-.14)] if upper else [(.04,-.03),(.61,.025),(1.11,.22),(1.02,-.27),(.92,-.48),(.73,-.56),(.6,-.94),(.76,-1.41),(.49,-1.09),(.39,-.72),(.19,-.63),(.04,-.28)]
        edge=spline(points,3); origin=(s*.115,.01,.02 if upper else -.03)
        vs=[];f=[];c=[];ee=[]
        for k,inset in enumerate([.01,.33,.5,.82,.885,.91,.98,1.0]):
            for i,(x,y) in enumerate(edge):
                vs.append((s*(.115+(x-.115)*inset),.01+(y-.01)*inset,origin[2]+.024*sin(i*.7)*inset))
                if k and i:
                    b=(k-1)*len(edge)+i; h=b+len(edge)
                    face=(b-1,b,h,h-1);f.append(face if s==1 else tuple(reversed(face)))
                    col=(['424f53','60c4ac','a5ebcb','55a5a1','ffe896','25636d','ffdf91'] if upper else ['255366','66bfc4','80e3ce','409689','e3c46d','2e6076','fcedb4'])[k-1]
                    c.append(tint(col,.89 if i%3==0 else 1));ee.append(.64 if k!=5 else .97)
        mesh('Forewing' if upper else 'Swallowtail',vs,f,c,ee)
        for x,y in points[1:-1]:
            tube('Vein',[origin,(s*(.48*x+.05),.45*y,origin[2]+.03),(x*s,y,origin[2])],.008,'c8edb9',.76,4)
        x=.78*s if upper else .68*s;y=.39 if upper else -.25;z=.075 if upper else .04
        for r,col in [(.184,'214556'),(.139,'ffad5a'),(.105,'145763'),(.06,'c6ffd2')]:
            ell('Ocellus',(x,y,z),(r,r*.89,.011),col,.81,12,4)
            z+=.018
    tube('Feeler',spline([(0,.32,0),(.10*s,.5,0),(.30*s,.68,0),(.43*s,.68,0)]),.011,light,.9,5)
    ell('Pollen',(.43*s,.68,.0),(.042,.042,.042),'fff5ab',1,8,4)
ell('Thorax',(0,.03,.065),(.092,.44,.092),'d5b681',.57)
ell('Head',(0,.37,.08),(.113,.112,.11),'ffdc95',.72,14,7)
for i in range(4): ell('Segment',(0,-.115*i,.09),(.077-.005*i,.025,.089),dark,.2,10,5)
group('03  |  Atlas 35')
# Lens at (0,0,0), looking toward +Z. Entrance is left hollow.
brass='c58d42';leather='182b33';linen='f6e1ba';walnut='7e3932'
box('Leather body',(0,.025,-.44),(1.48,.88,.45),leather,b=.075)
for y in [-.383,.435]:
    box('Brass rim',(0,y,-.44),(1.51,.113,.475),brass,b=.036)
    box('Inlay',(0,y+.028,-.44),(1.53,.013,.482),linen,.18,b=.005)
for s in [-1,1]:
    box('Shoulder',(s*.693,.02,-.423),(.105,.72,.449),walnut,b=.04)
    for y in [-.292,.335]:
        ell('Rivet',(s*.69,y,-.197),(.023,.023,.012),gold,.31,10,5)
for r,z,c in [(.44,-.213,'66412b'),(.421,-.184,brass),(.409,-.151,'144451'),(.388,-.109,brass),(.384,-.058,leather),(.377,-.022,brass)]:
    tube('Lens barrel',[(0,0,z-.03),(0,0,z+.018)],r,c,.07,56)
    ring('Gilding',(0,0,z+.013),r,.008,gold,.37,48)
for i in range(60):
    t=i*2*pi/60
    tube('Knurl',[(.388*cos(t),.388*sin(t),-.11),(.388*cos(t),.388*sin(t),-.02)],.007,brass if i%5!=0 else light,.32,4)
for r,z,c in [(.359,0,leather),(.341,.003,brass),(.325,.012,'ffe397')]:
    ring('Optic',(0,0,z),r,.012,c,.45,50)
box('Rangefinder',(0,.501,-.44),(.56,.15,.345),brass,b=.04)
box('Window',(-.007,.51,-.261),(.3,.095,.012),dark,b=.01)
box('Glass',(-.013,.51,-.251),(.206,.071,.014),'67c9c4',.54,b=.014)
for x,r in [(.53,.106),(-.49,.156)]:
    for y,c in [(.48,'584230'),(.511,brass),(.528,light)]:
        tube('Dial',[(x,y,-.465),(x,y+.028,-.465)],r,c,.23,24)
for x,y,r in [(-.494,.21,.082),(-.49,.011,.043),(.505,.235,.057)]:
    tube('Light meter',[(x,y,-.225),(x,y,-.18)],r,gold,.31,16)
    tube('Crystal',[(x,y,-.18),(x,y,-.168)],r*.81,'ff7f57',.76,16)
for i in range(6): box('Vent',(.52,.075-.04*i,-.211),(.128,.015,.016),gold,.29,b=.004)
for s in [-1,1]:
    ring('Bail',(.767*s,.19,-.407),.048,.014,brass,.25,14)

group('04  |  Reading chair')
for s in [-1,1]:
    for t in [-1,1]:
        tube('Turned leg',[(s*.335,.046,t*.34),(s*.285,.423,t*.288)],.046,'633025',0,8)
        ell('Foot',(s*.335,.046,t*.34),(.05,.04,.05),brass,.19,8,4)
    box('Armrest',(s*.39,.734,0),(.098,.11,.75),'703125',b=.041)
    tube('Arm join',[(s*.39,.45,.29),(s*.39,.74,.29)],.045,brass,.16)
box('Frame',(0,.435,0),(.84,.17,.76),'6a3528',b=.061)
box('Seat',(0,.54,.018),(.77,.147,.7),'ce573d',b=.072)
box('Back',(0,.913,-.34),(.88,.956,.15),'5b2c24',b=.075)
box('Velvet',(0,.974,-.254),(.766,.724,.14),'a13231',b=.064)
for i in range(3):
    for j in range(3):
        ell('Button',((i-1)*.198,.74+j*.226,-.175),(.021,.021,.014),gold,.21,8,4)
for s in [-1,1]:
    for j in range(5):ell('Stud',(.336*s,.706+.138*j,-.181),(.015,.015,.011),gold,.26,6,4)

# Store each collection in game coordinates before moving it on the display plinth.
def export(coll,outname):
    graph=bpy.context.evaluated_depsgraph_get()
    vertices=[];indices=[];remap={};coarse=[]
    def samples(n,least):
        cuts=min(n,max(least,round(n*.55)))
        return [round(j*n/cuts) for j in range(cuts+1)]
    fleck=0
    for obj in coll.objects:
        parent=obj.evaluated_get(graph)
        data=parent.to_mesh()
        data.calc_loop_triangles()
        base=len(indices);local={}
        normals=data.corner_normals
        for tri in data.loop_triangles:
            m=data.materials[tri.material_index]
            col=tuple(m['sRGB'])+(m['light'],)
            for idx in tri.loops:
                pt=gvec(data.vertices[data.loops[idx].vertex_index].co)
                normal=gvec(normals[idx].vector)
                vertex=tuple(round(x*4096) for x in pt)+tuple(round(x*127) for x in normal)+col+(0,)
                if vertex not in remap:
                    remap[vertex]=len(vertices);vertices.append(vertex)
                indices.append(remap[vertex])
                local.setdefault(data.loops[idx].vertex_index,remap[vertex])
        if obj.name.startswith('Fleck'):
            fleck+=1
            if fleck%4==1:
                coarse.extend(indices[base:])
        elif obj.name in grids:
            n,m,caps=grids[obj.name]
            rows=samples(m,4 if caps else 3)
            ring=samples(n,3 if caps else 5)
            for i,j in zip(rows,rows[1:]):
                for b,c in zip(ring,ring[1:]):
                    a0,a1=local[i*n+b],local[i*n+c%n]
                    a2,a3=local[j*n+b],local[j*n+c%n]
                    coarse.extend([a0,a1,a2,a1,a3,a2])
            if caps:
                for k in [0,m*n]:
                    for i in range(1,len(ring)-2):
                        coarse.extend([local[k],local[k+ring[i]],local[k+ring[i+1]]])
        else:
            coarse.extend(indices[base:])
        parent.to_mesh_clear()
    assert len(vertices)<65536
    with (OUT/(outname+'.dcm')).open('wb') as f:
        f.write(struct.pack('<II',len(vertices),len(indices)))
        for v in vertices:f.write(struct.pack('<3h3b5B',*v))
        f.write(struct.pack('<%dH'%len(indices),*indices))
        f.write(struct.pack('<%dH'%len(coarse),*coarse))
    print(outname,len(vertices),'vertices,',len(indices)//3,'triangles,',len(coarse)//3,'compact')
bpy.context.view_layer.update()
for idx, (col,name) in enumerate(zip(collections,['whale','moth','camera','chair'])):
    export(col,name)
    for obj in col.objects:obj.location.z=[6,2.8,0,0][idx];obj.location.x=[0,0,-1.5,1.5][idx]
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            s=area.spaces.active
            s.shading.color_type='MATERIAL'
            s.shading.show_cavity=True
            s.region_3d.view_distance=14
            s.region_3d.view_location=(0,0,3.65)
            s.region_3d.view_rotation=(.7660444,.6427876,0,0)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Dream-Objects.blend'),compress=True)
