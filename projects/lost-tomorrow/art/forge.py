"""Small, deterministic solid-modelling toolkit for the two Blender scenes."""
from math import sin, cos, pi, atan2, sqrt, radians
from mathutils import Vector as V, Matrix
from collections import defaultdict
import bpy

TAU = pi*2
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
I=Matrix.Identity(3)

class Forge:
    """Batch faces into named meshes. The same geometry drives GLB and Cycles."""
    def __init__(self):
        self.shapes={}
        self.identity()
        self.group('Ruins')
    def group(self,name):
        self.name=name
        if name not in self.shapes: self.shapes[name]=([],[],[])
        self.v,self.f,self.m=self.shapes[name]
    def identity(self):
        self.rot=I
        self.pos=V((0,0,0))
        self.k=1
    def frame(self,pos,rot=I,k=1):
        self.pos=V(pos)
        self.rot=rot
        self.k=k
    def geo(self,verts,faces,mat):
        n=len(self.v)
        self.v.extend([self.pos+self.rot@(V(v)*self.k) for v in verts])
        for face in faces:
            self.f.append(tuple(i+n for i in face))
            self.m.append(mat)
    def quad(self,a,b,c,d,m):
        self.geo([a,b,c,d],[(0,1,2,3)],m)
    def box(self,pos,size,m,rot=I,ch=0):
        x,y,z=(s*.5 for s in size)
        p=V(pos)
        if not ch:
            sides=[(-x,-y),(x,-y),(x,y),(-x,y)]
            heights=[(-z,0),(z,0)]
        else:
            ch=min(x*.8,y*.8,z*.8,ch)
            sides=[(-x+ch,-y),(x-ch,-y),(x,-y+ch),(x,y-ch),(x-ch,y),(-x+ch,y),(-x,y-ch),(-x,-y+ch)]
            heights=[(-z,ch*.68),(-z+ch,0),(z-ch,0),(z,ch*.68)]
        n=len(sides)
        v=[p+rot@V((a*(1-off/x),b*(1-off/y),h)) for h,off in heights for a,b in sides]
        f=[tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))]
        for row in range(len(heights)-1):
            for i in range(n):
                a=row*n+i
                b=row*n+(i+1)%n
                f.append((a,b,b+n,a+n))
        self.geo(v,f,m)
    def rod(self,a,b,r,m,n=8,r2=None):
        a,b=V(a),V(b)
        t=(b-a).normalized()
        if t.length<.01:return
        u=t.cross(X if abs(t.x)<.9 else Y).normalized()
        w=t.cross(u)
        if r2 is None:r2=r
        pts=[q+(u*cos(TAU*i/n)+w*sin(TAU*i/n))*rad for q,rad in [(a,r),(b,r2)] for i in range(n)]
        f=[tuple(reversed(range(n))),tuple(range(n,n*2))]
        for i in range(n):
            j=(i+1)%n
            f.append((i,j,j+n,i+n))
        self.geo(pts,f,m)
    def line(self,points,r,m,n=6):
        for a,b in zip(points,points[1:]): self.rod(a,b,r,m,n)
    def beam(self,a,b,w,d,m,ch=0):
        a,b=V(a),V(b)
        self.box((a+b)*.5,(w,d,(b-a).length),m,(b-a).to_track_quat('Z','Y').to_matrix(),ch)
    def band(self,pos,r,w,depth,m,count=80,start=0,end=TAU,rot=I,ch=0):
        """A continuous annulus in the XZ plane, optionally bevelled."""
        x,y=w*.5,depth*.5
        ch=min(ch,x*.95,y*.95)
        section=[(-x,-y),(x,-y),(x,y),(-x,y)] if not ch else [
            (-x+ch,-y),(x-ch,-y),(x,-y+ch),(x,y-ch),
            (x-ch,y),(-x+ch,y),(-x,y-ch),(-x,-y+ch)]
        l=len(section)
        v=[];f=[]
        p=V(pos)
        for i in range(count+1):
            a=start+(end-start)*i/count
            v += [p+rot@V(((r+dr)*cos(a),dh,(r+dr)*sin(a))) for dr,dh in section]
            if i==count: break
            for j in range(l):
                k=i*l+j;u=i*l+(j+1)%l
                f.append((k,u,u+l,k+l))
        if abs(end-start)<TAU-.0001:
            f += [tuple(reversed(range(l))),tuple(range(l*count,l*(count+1)))]
        self.geo(v,f,m)
    def ball(self,p,r,m,n=12,s=7,rot=I):
        if isinstance(r,(float,int)): r=(r,)*3
        p=V(p)
        v=[];f=[]
        for j in range(s+1):
            a=pi*(j/s-.5)
            for i in range(n):
                b=TAU*i/n
                v.append(p+rot@V((cos(a)*cos(b)*r[0],cos(a)*sin(b)*r[1],sin(a)*r[2])))
                if j<s:
                    ii=j*n+i;jj=j*n+(i+1)%n
                    f.append((ii,jj,jj+n,ii+n))
        self.geo(v,f,m)
    def build(self,materials):
        out=[]
        for name,(v,f,m) in self.shapes.items():
            if not v:continue
            mesh=bpy.data.meshes.new(name)
            mesh.from_pydata(v,[],f)
            matmap={mat:i for i,mat in enumerate(dict.fromkeys(m))}
            for mat in matmap:
                mesh.materials.append(materials[mat])
            mesh.polygons.foreach_set("material_index",[matmap[mat] for mat in m])
            mesh.update()
            ob=bpy.data.objects.new(name,mesh)
            bpy.context.collection.objects.link(ob)
            out.append(ob)
        return out

def rx(a):return Matrix.Rotation(a,3,'X')
def ry(a):return Matrix.Rotation(a,3,'Y')
def rz(a):return Matrix.Rotation(a,3,'Z')
def polar(a,r,y=0):return V((cos(a)*r,y,sin(a)*r))
def rgb(s):
    def lin(a):return a/12.92 if a<=.04045 else ((a+.055)/1.055)**2.4
    return tuple(lin(int(s[i:i+2],16)/255) for i in (0,2,4))+(1,)
def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene
    sc.render.engine='CYCLES'
    sc.render.threads_mode='FIXED'; sc.render.threads=2
    sc.cycles.device='CPU'
    sc.cycles.samples=6
    sc.cycles.use_denoising=False
    sc.cycles.use_adaptive_sampling=True
    sc.cycles.max_bounces=3
    sc.cycles.diffuse_bounces=1
    sc.cycles.glossy_bounces=2
    sc.cycles.transmission_bounces=1
    sc.cycles.transparent_max_bounces=2
    sc.render.image_settings.file_format='WEBP'
    sc.render.image_settings.quality=94
    sc.render.resolution_percentage=100
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
    sc.world=bpy.data.worlds.new("Sea of Salt")
    sc.world.use_nodes=True
    return sc

def camera(sc,eye,target,lens=40):
    c=bpy.data.cameras.new("Survey optics")
    c.lens=lens;c.sensor_width=36;c.clip_end=500
    cam=bpy.data.objects.new("Survey optics",c)
    sc.collection.objects.link(cam)
    cam.location=V(eye)
    cam.rotation_euler=(V(target)-cam.location).to_track_quat('-Z','Y').to_euler()
    sc.camera=cam
    return cam

def light(name,loc,target,energy,color,size=6,kind='AREA'):
    l=bpy.data.lights.new(name,kind)
    l.energy=energy;l.color=rgb(color)[:3]
    if kind=='AREA':
        l.shape='DISK';l.size=size
    elif kind=='SUN':l.angle=size
    else:l.shadow_soft_size=size
    ob=bpy.data.objects.new(name,l)
    ob.location=V(loc)
    ob.rotation_euler=(V(target)-V(loc)).to_track_quat('-Z','Y').to_euler()
    bpy.context.collection.objects.link(ob)
    return ob

class Painter:
    def __init__(self,owner):
        owner.use_nodes=True
        self.t=owner.node_tree
        self.t.nodes.clear()
        self.count=0
    def n(self,kind,**kw):
        node=self.t.nodes.new("ShaderNode"+kind)
        node.location=(260*(self.count%5),-300*(self.count//5))
        self.count+=1
        for k,v in kw.items():
            setattr(node,k,v)
        return node
    def set(self,node,index,val):
        if isinstance(val,bpy.types.NodeSocket):self.t.links.new(val,node.inputs[index])
        elif isinstance(val,str):node.inputs[index].default_value=rgb(val)
        elif val is not None:node.inputs[index].default_value=val
    def op(self,op,*vals):
        n=self.n('Math',operation=op)
        for i,val in enumerate(vals):self.set(n,i,val)
        return n.outputs[0]
    def mix(self,t,a,b,mode='MIX'):
        n=self.n('MixRGB',blend_type=mode)
        for i,v in enumerate((t,a,b)):self.set(n,i,v)
        return n.outputs[0]
    def noise(self,vec,scale,detail=4,rough=.58,dis=0):
        n=self.n('TexNoise')
        for k,v in [('Vector',vec),('Scale',scale),('Detail',detail),('Roughness',rough),('Distortion',dis)]:self.set(n,k,v)
        return n.outputs[0]
    def ramp(self,t,pts,mode='EASE'):
        n=self.n('ValToRGB')
        self.set(n,0,t)
        r=n.color_ramp
        r.interpolation=mode
        for i,(x,c) in enumerate(pts):
            stop=r.elements[i] if i<2 else r.elements.new(x)
            stop.position=x
            stop.color=rgb(c) if isinstance(c,str) else c
        return n.outputs[0]
    def vec(self,op,a,b):
        n=self.n('VectorMath',operation=op)
        self.set(n,0,a)
        self.set(n,1,b)
        return n.outputs[1 if op in ('DOT_PRODUCT','DISTANCE') else 0]
    def material(self,shader):
        self.set(self.n('OutputMaterial'),'Surface',shader)
    def emit(self,col,strength=1):
        e=self.n('Emission')
        self.set(e,0,col);self.set(e,1,strength)
        return e.outputs[0]
    def mixshader(self,t,a,b):
        n=self.n('MixShader')
        for i,v in enumerate([t,a,b]):self.set(n,i,v)
        return n.outputs[0]
    def pbr(self,col,metal=0,rough=.55,bump=None,strength=.3,distance=.03):
        p=self.n('BsdfPrincipled')
        self.set(p,'Base Color',col)
        self.set(p,'Metallic',metal);self.set(p,'Roughness',rough)
        if bump is not None:
            b=self.n('Bump')
            self.set(b,'Strength',strength);self.set(b,'Distance',distance)
            self.set(b,'Height',bump)
            self.set(p,'Normal',b.outputs[0])
        return p.outputs[0]
