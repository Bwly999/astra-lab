"""Small Blender mesh workshop, in metres. Author X east, Y up, Z south.
Blender receives the right-handed basis (X,-Z,Y). No stock models or fonts.
All export data is read back from the scene's mesh datablocks.
"""
import bpy
import math, os, json, struct, sys, random, time
from math import sin, cos, tau, pi, sqrt, atan2
from mathutils import Vector as V, Matrix
from collections import OrderedDict
from array import array
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
rand = random.Random(73107)
def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.context.scene.render.engine='CYCLES'
    bpy.context.scene.cycles.samples=12

# Albedo is in display RGB. Second, third channels encode material response.
palette = {}
def col(name, rgb, metal=0, light=0):
    palette[name]=tuple(bytes.fromhex(rgb))+(metal,light)
for s in [
 ('night','122436'),('navy','172d39'),('ink','101a24'),('sea','25505b'),('tile','307076'),
 ('tin','718486',.46),('teal','24747a'),('jade','278587'),('turq','4dafa9'),('foam','9addc8'),
 ('spruce','123e45'),('duck','0e5259'),('rib','0d2934',.24),
 ('gilt','efb95d',.83),('gold','cd883f',.83),('sun','ffe396',.67),
 ('bronze','884b2d',.67),('darkbrass','654135',.54),('copper','c56d46',.63),
 ('chrome','ccd4cc',.7),('iron','3e4852',.58),('brass','ce9759',.65),
 ('walnut','663932'),('mahogany','874636'),('cedar','ad633d'),('oak','d28652'),
 ('shadow','361f24'),('leather','562a28'),('wine','6a2334'),('red','ab3440'),
 ('scarlet','e15442'),('coral','fe8661'),('rose','d95557'),('velvet','822039'),
 ('plum','47263c'),('aubergine','392032'),('saffron','dfa33f'),('ocre','b47231'),
 ('linen','d9c9ab'),('paper','f6dba4'),('bone','ffeec7'),('ivory','fff2d6'),('bleach','fff9e9'),
 ('amber','ffc761',.08,.95),('bulb','fff4c3',0,1),('honey','ffd384',0,.72),
 ('iced','9eeae6',0,.86),('opalescent','71d5cf',.08,.68),('ruby','ff4b31',.05,.84),
 ('neon','ff9967',0,.93),('lightblue','568ba8',0,.44),('aquamarine','74c2df',0,.58),
 ('mist','70a2bc',0,.48),('cloud','5286a3',0,.42),('sail','32617e',0,.26),('deep','163449',0,.12),
 ('floor','294455',.1),('stone','445969'),('fossil','8a927f'),('wood','654238'),
 ('leaf','326450'),('lightleaf','60885d'),('darkleaf','19463b'),('water','519895',.22),
 ('skin','e8a474'),('pale','f5bf99'),('warm','bd7256'),('ear','d77d61'),
 ('blush','dd8166'),('lip','853f43'),('black','1f1824'),('hair','2c2032'),('curl','412a39'),
 ('grey','b9b0a1'),('whitehair','e9d6b9'),('brow','553335'),('iris','3b3337'),('blue','3a6479'),
 ('coat','177678'),('cuff','53b5a0'),('skirt','174654'),('rust','9f4336'),('marigold','e99738'),
 ('suede','874f31'),('pants','383749'),('boot','382330'),('glove','674248'),
 ('glass','81d4dc',.11,.03),('switch','4ef7dc',.22,.72),('sapphire','197e9a',.38),
 ('vermilion','be2e2b',.46),('dusk','415875'),('cream','efbd87'),('silk','f7e2bd')
]: col(*s)

# A rigid node can have thousands of individual solids. Keep one batch per pivot.
nodes=OrderedDict()
class Batch:
    def __init__(self,name,p,parent,glass):
        self.name=name; self.p=tuple(p); self.parent=parent; self.glass=glass
        self.v=[]; self.n=[]; self.t=[]; self.c=[]
    def vert(self,p,n,c):
        self.v.append(tuple(p)); self.n.append(tuple(n)); self.c.append(palette[c] if isinstance(c,str) else c)
        return len(self.v)-1
    def tri(self,i,j,k,flip=False):
        self.t.append((i,k,j) if flip else (i,j,k))

def node(name,p=(0,0,0),parent=None,glass=False):
    global batch
    if name not in nodes: nodes[name]=Batch(name,p,parent,glass)
    batch=nodes[name]
    return batch
def under(prefix,parent,where=(0,0,0)): return node(parent+'_'+prefix,where,parent)
def norm(q): return V(q).normalized()
def mix(a,b,t): return V(a).lerp(V(b),t)
def turn(a,axis='Y'): return Matrix.Rotation(a,3,axis)
def rotate(p,R): return (R@V(p)) if R is not None else V(p)
def basis(y):
    y=norm(y)
    z=V((0,0,1)) if abs(y.z)<.98 else V((1,0,0))
    x=y.cross(z).normalized()
    return Matrix((x,y,y.cross(x))).transposed()
def poly(v,c,n=None):
    v=list(map(V,v))
    m=(v[1]-v[0]).cross(v[2]-v[0]).normalized()
    if n is not None and m.dot(V(n))<0: v.reverse(); m=-m
    i=len(batch.v)
    for p in v: batch.vert(p,m,c)
    for k in range(2,len(v)): batch.tri(i,i+k-1,i+k)
def box(p,size,c,bev=0,R=None):
    p=V(p); h=V(size)*.5; b=min(bev,min(h)*.85)
    ax=[rotate(q,R) for q in [(1,0,0),(0,1,0),(0,0,1)]]
    for i in range(3):
        j=(i+1)%3; k=(i+2)%3
        u=ax[j]*(h[j]-b); v=ax[k]*(h[k]-b)
        for s in [-1,1]:
            q=p+ax[i]*(h[i]*s)
            poly([q-u-v,q+u-v,q+u+v,q-u+v],c,ax[i]*s)
        if not b: continue
        d=ax[i]*(h[i]-b)
        for s in [-1,1]:
            for t in [-1,1]:
                q=p+ax[j]*(h[j]*s)+ax[k]*(h[k]*t)
                u=ax[j]*(b*s); v=ax[k]*(b*t)
                poly([q-u-d,q-v-d,q-v+d,q-u+d],c,u+v)
    if b:
        for a in [-1,1]:
            for d in [-1,1]:
                for e in [-1,1]:
                    n=ax[0]*a+ax[1]*d+ax[2]*e
                    q=p+ax[0]*(a*h.x)+ax[1]*(d*h.y)+ax[2]*(e*h.z)
                    poly([q-ax[0]*(a*b)-ax[1]*(d*b),q-ax[0]*(a*b)-ax[2]*(e*b),q-ax[1]*(d*b)-ax[2]*(e*b)],c,n)
def rings(pts,closed=False,flip=False):
    for a,b in zip(pts,pts[1:]):
        for j in range(len(a) if closed else len(a)-1):
            k=(j+1)%len(a)
            if a[j]!=b[j]: batch.tri(a[j],b[j],a[k],flip)
            if a[k]!=b[k]: batch.tri(b[j],b[k],a[k],flip)
def lathe(p,profile,c,n=20,R=None,scale=(1,1,1),caps=True,step=0,arc=tau,smooth=False):
    # profile (height,radius) increasing y. Include a bevel in the profile when needed.
    p=V(p); scale=V(scale)
    ang=[(cos(step+arc*i/n),sin(step+arc*i/n)) for i in range(n+1)]
    def vertex(x,y,z,norm):
        q=V((x,y,z))*scale
        N=V(tuple(norm[i]/scale[i] for i in range(3))).normalized()
        return batch.vert(p+rotate(q,R),rotate(N,R),c)
    if smooth:
        pts=[]
        for i,(y,r) in enumerate(profile):
            y0,r0=profile[max(i-1,0)]; y1,r1=profile[min(i+1,len(profile)-1)]
            pts.append([vertex(x*r,y,z*r,((y1-y0)*x,r0-r1,(y1-y0)*z)) for x,z in ang])
        rings(pts)
    else:
        for (y0,r0),(y1,r1) in zip(profile,profile[1:]):
            pts=[]
            for y,r in [(y0,r0),(y1,r1)]:
                pts.append([vertex(x*r,y,z*r,((y1-y0)*x,r0-r1,(y1-y0)*z)) for x,z in ang])
            rings(pts)
    if caps:
        for (y,r),s in [(profile[0],-1),(profile[-1],1)]:
            if r<=1e-7: continue
            v=[vertex(x*r,y,z*r,(0,s,0)) for x,z in ang[:-1]]
            for k in range(2,len(v)): batch.tri(v[0],v[k-1],v[k],s>0)
def cyl(p,r,h,c,n=20,bev=0,R=None,scale=(1,1,1),caps=True):
    a=h*.5; b=min(bev,a*.85,r*.85)
    profile=[(-a,r-b),(-a+b,r),(a-b,r),(a,r-b)] if b else [(-a,r),(a,r)]
    lathe(p,profile,c,n,R,scale,caps=caps)
def ball(p,size,c,n=12,m=8,R=None):
    if type(size) in [float,int]: size=(size,)*3
    p=V(p); v=V(size)
    pts=[]
    for i in range(m+1):
        a=pi*i/m-pi/2
        row=[]
        for j in range(n):
            b=tau*j/n; N=V((cos(a)*cos(b),sin(a),cos(a)*sin(b)))
            nr=V(tuple(N[k]/v[k] for k in range(3))).normalized()
            row.append(batch.vert(p+rotate(v*N,R),rotate(nr,R),c))
        pts.append(row)
    rings(pts,True)
def rod(a,b,r,c,n=9,r2=None,caps=True):
    a=V(a); b=V(b); v=b-a
    if v.length<1e-6: return
    h=v.length*.5
    lathe((a+b)*.5,[(-h,r),(h,r if r2 is None else r2)],c,n,basis(v),caps=caps)
def path(pts,r,c,n=7,closed=False):
    pts=list(map(V,pts))
    rows=[]; last=None
    for i,p in enumerate(pts):
        t=((pts[(i+1)%len(pts)] if closed else pts[min(i+1,len(pts)-1)])-(pts[i-1] if i or closed else p)).normalized()
        if last is None:
            u=t.cross(V((0,0,1)) if abs(t.z)<.94 else V((0,1,0))).normalized()
        else: u=(last-last.dot(t)*t).normalized()
        last=u; v=u.cross(t).normalized()
        row=[]
        for j in range(n):
            N=u*cos(j*tau/n)+v*sin(j*tau/n)
            row.append(batch.vert(p+N*r,N,c))
        rows.append(row)
    if closed: rows.append(rows[0])
    rings(rows,True)
def ring(p,r,d,c,n=32,R=None,k=6,start=0,arc=tau,scale=(1,1)):
    close=abs(arc-tau)<1e-5
    path([V(p)+rotate((r*cos(start+arc*i/n)*scale[0],0,r*sin(start+arc*i/n)*scale[1]),R) for i in range(n if close else n+1)],d,c,k,close)
def XY(p,r,d,c,n=32,k=6,start=0,arc=tau,scale=(1,1)):
    ring(p,r,d,c,n,turn(-pi/2,'X'),k,start,arc,scale)
def disc(p,r,h,c,n=24,b=0):
    cyl(p,r,h,c,n,b,turn(pi/2,'X'))
def shape(pts,z,depth,c):
    # Convex relief, outline in XY.
    a=[(x,y,z-depth*.5) for x,y in pts]; b=[(x,y,z+depth*.5) for x,y in pts]
    poly(a,c,(0,0,-1));poly(b,c,(0,0,1))
    x=sum(p[0] for p in pts)/len(pts); y=sum(p[1] for p in pts)/len(pts)
    for i,(u,v) in enumerate(pts): poly([a[i-1],a[i],b[i],b[i-1]],c,((u+pts[i-1][0])*.5-x,(v+pts[i-1][1])*.5-y,0))
def kite(x,y,z,w,h,c,d=.015): shape([(x-w,y),(x,y+h),(x+w,y),(x,y-h)],z,d,c)
def star(x,y,z,r,c):
    kite(x,y,z,r*.18,r,c,.012); kite(x,y,z+.002,r*.76,r*.19,c,.012)
    kite(x,y,z+.004,r*.35,r*.42,c,.012)
def line(pts,d,c,closed=False):
    if closed: pts=pts+[pts[0]]
    for a,b in zip(pts,pts[1:]): rod(a,b,d,c,6)
def facing(p,dx,dz): return (p[0]+dx,p[1],p[2]+dz)

def _b(p): return (p[0],-p[2],p[1])
def _t(p): return (p[0],p[2],-p[1])
def _lin(x): return (x/255/12.92) if x<=10 else ((x/255+.055)/1.055)**2.4
def material(name,glass=False):
    mat=bpy.data.materials.new(name); mat.use_nodes=True
    tree=mat.node_tree; bs=tree.nodes.get('Principled BSDF')
    rgb=tree.nodes.new('ShaderNodeVertexColor'); rgb.layer_name='Lacquer'; rgb.location=(-600,320)
    tree.links.new(rgb.outputs['Color'],bs.inputs['Base Color'])
    info=tree.nodes.new('ShaderNodeAttribute'); info.attribute_name='Finish'; info.location=(-660,0)
    sep=tree.nodes.new('ShaderNodeSeparateXYZ');sep.location=(-400,0)
    tree.links.new(info.outputs['Vector'],sep.inputs[0])
    tree.links.new(sep.outputs[0],bs.inputs['Metallic'])
    tree.links.new(sep.outputs[1],bs.inputs['Emission Strength'])
    tree.links.new(rgb.outputs['Color'],bs.inputs['Emission Color'])
    bs.inputs['Roughness'].default_value=.32
    if glass:
        bs.inputs['Alpha'].default_value=.13; bs.inputs['Roughness'].default_value=.13
        mat.diffuse_color=(.5,.8,.9,.13)
    return mat
def build():
    materials=[material('Fired enamel • brass'),material('Optical glass',True)]
    objs={}
    for g in nodes.values():
        mesh=None
        if g.v:
            mesh=bpy.data.meshes.new(g.name)
            mesh.from_pydata([_b(v) for v in g.v],[],g.t)
            mesh.update()
            rgb=mesh.color_attributes.new(name='Lacquer',type='BYTE_COLOR',domain='POINT')
            rgb.data.foreach_set('color_srgb',array('f',(x/255 for a in g.c for x in (*a[:3],255))))
            finish=mesh.attributes.new(name='Finish',type='FLOAT_VECTOR',domain='POINT')
            finish.data.foreach_set('vector',array('f',(x for a in g.c for x in (*a[3:],0))))
            ns=mesh.attributes.new(name='Form',type='FLOAT_VECTOR',domain='POINT')
            ns.data.foreach_set('vector',array('f',(x for n in g.n for x in _b(n))))
            mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
            mesh.normals_split_custom_set_from_vertices([_b(n) for n in g.n])
            mesh.materials.append(materials[int(g.glass)])
        ob=bpy.data.objects.new(g.name,mesh)
        bpy.context.collection.objects.link(ob)
        if g.parent: ob.parent=objs[g.parent]
        ob.location=_b(g.p)
        if mesh is None: ob.empty_display_size=.12
        objs[g.name]=ob
        g.v=g.n=g.c=g.t=None
    bpy.context.view_layer.update()
    return objs

def glb(objs,target):
    """Write a standard glTF 2 binary. All rigid articulation nodes are preserved.
    Finish is an uncompressed custom vertex attribute for the web shader.
    """
    buf=bytearray()
    gl={'asset':{'version':'2.0','generator':'Fog Harbour • Blender mesh workshop'},
        'scene':0,'scenes':[{'name':'Seventh sorting hall','nodes':[]}],
        'nodes':[],'meshes':[],'accessors':[],'bufferViews':[],
        'materials':[{'name':'Enamel','doubleSided':True,'pbrMetallicRoughness':{'metallicFactor':.12,'roughnessFactor':.6}},
        {'name':'Glass','doubleSided':True,'alphaMode':'BLEND','pbrMetallicRoughness':{'metallicFactor':.4,'roughnessFactor':.22,'baseColorFactor':[1,1,1,.13]}}]}
    def emit(data,count,comp,kind,extra=None):
        while len(buf)%4:buf.append(0)
        mv=data.tobytes()
        gl['bufferViews'].append({'buffer':0,'byteLength':len(mv),'byteOffset':len(buf)})
        buf.extend(mv)
        a={'bufferView':len(gl['bufferViews'])-1,'componentType':comp,'count':count,'type':kind}
        if extra: a.update(extra)
        gl['accessors'].append(a)
        return len(gl['accessors'])-1
    ni={n:i for i,n in enumerate(objs)}
    nv=nt=0
    for name,ob in objs.items():
        g=nodes[name]; m=ob.data
        n={'name':name,'translation':[round(x,5) for x in _t(ob.location)]}
        gl['nodes'].append(n)
        if g.parent: gl['nodes'][ni[g.parent]].setdefault('children',[]).append(ni[name])
        else: gl['scenes'][0]['nodes'].append(ni[name])
        if not m:continue
        count=len(m.vertices); nv+=count
        xyz=[tuple(round(x,4) for x in _t(v.co)) for v in m.vertices]
        lim={'min':list(map(min,zip(*xyz))),'max':list(map(max,zip(*xyz)))}
        pos=emit(array('f',(x for p in xyz for x in p)),count,5126,'VEC3',lim)
        ns=emit(array('f',(round(x,4) for a in m.attributes['Form'].data for x in _t(a.vector))),count,5126,'VEC3')
        cs=emit(array('H',(round(x*65535) for a in m.color_attributes['Lacquer'].data for x in a.color)),count,5123,'VEC4',{'normalized':True})
        cavity=m.attributes.get('Cavity')
        fs=emit(array('B',(round(x*255) for i,a in enumerate(m.attributes['Finish'].data) for x in (a.vector[0],a.vector[1],cavity.data[i].value if cavity else 0,1))),count,5121,'VEC4',{'normalized':True})
        m.calc_loop_triangles()
        nt+=len(m.loop_triangles)
        ind=emit(array('H' if count<65536 else 'I',(v for f in m.loop_triangles for v in f.vertices)),len(m.loop_triangles)*3,5123 if count<65536 else 5125,'SCALAR')
        n['mesh']=len(gl['meshes'])
        gl['meshes'].append({'name':name,'primitives':[{'attributes':{'POSITION':pos,'NORMAL':ns,'COLOR_0':cs,'_FINISH':fs},'indices':ind,'material':int(g.glass)}]})
    while len(buf)%4:buf.append(0)
    gl['buffers']=[{'byteLength':len(buf)}]
    js=json.dumps(gl,separators=(',',':'),ensure_ascii=False).encode()
    js+=b' '*((-len(js))%4)
    with open(target,'wb') as f:
        f.write(struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(buf),len(js),b'JSON'))
        f.write(js); f.write(struct.pack('<I4s',len(buf),b'BIN\x00')); f.write(buf)
    print('GLB:',len(objs),'pivots,',nv,'vertices,',nt,'triangles.',os.path.getsize(target),'bytes')
