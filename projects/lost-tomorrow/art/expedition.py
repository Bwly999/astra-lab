"""Build and render the original ruins, title, survey map and wake.
blender -b -t 2 -P art/expedition.py -- arrival 960 6
"""
from pathlib import Path
import sys, random, os
sys.path.insert(0,str(Path(__file__).resolve().parent))
from forge import *
from bpy_extras.object_utils import world_to_camera_view
import json

ROOT=Path(__file__).resolve().parents[1]
ARGS=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
MODE=ARGS[0] if ARGS else 'arrival'
WIDTH=int(ARGS[1]) if len(ARGS)>1 else 960
SAMPLES=int(ARGS[2]) if len(ARGS)>2 else 5
MAP=MODE=='survey'
DAWN=MODE=='wake'
sc=clear_scene()
sc.render.resolution_x=WIDTH
sc.render.resolution_y=round(WIDTH*(.72 if MAP else .625))
sc.cycles.samples=SAMPLES
sc.cycles.use_denoising=False
sc.render.image_settings.quality=86 if WIDTH>1200 else 93
sc.cycles.sample_clamp_indirect=6
rng=random.Random(7621)
R=rng.uniform
P=rng.choice
b=Forge()
EYE=V((23,-55,52) if MAP else ((-9,-36,8.2) if DAWN else (0,-37,4.1)))
TARGET=V((1,3,3) if MAP else ((6,12,5.8) if DAWN else (0,8,8.1)))
RING=V((10,10,9.2))
SUNP=RING+V((-1.8,0,1.3) if DAWN else (.6,0,1.42))
SD=(SUNP-EYE).normalized()
cam=camera(sc,EYE,TARGET,40 if MAP else 34)
if MAP:
    cam.data.type='ORTHO'
    cam.data.ortho_scale=68
def atmosphere():
    t=Painter(sc.world)
    d=t.n('TexCoord').outputs['Generated']
    split=t.n('SeparateXYZ')
    t.set(split,0,d);h=split.outputs[2]
    sat=t.op('ADD',t.op('MULTIPLY',h,1.32),.12)
    fog=t.ramp(sat,[(0,'abbeb0'),(.09,'c6dacd'),(.20,'50747b'),(.49,'112a40'),(.85,'080d18')] if not DAWN else
                     [(0,'f9b688'),(.1,'ffd590'),(.29,'b87755'),(.65,'674656'),(1,'203451')])
    scale=t.vec('MULTIPLY',d,(1,1,5))
    clouds=t.noise(scale,3,7,.68,.34)
    detail=t.noise(scale,9,5,.63,.4)
    veil=t.ramp(t.op('ADD',clouds,t.op('MULTIPLY',detail,.34)),[(.43,'ffffff'),(.78,'546879'),(.94,'1e333e')])
    bg=t.mix(.84,fog,veil,'MULTIPLY')
    dst=t.vec('DISTANCE',d,SD)
    noise=t.noise(d,36,4,.6)
    dd=t.op('ADD',dst,t.op('MULTIPLY',t.op('SUBTRACT',noise,.5),.012))
    sun=t.ramp(dd,[(0,'fffddd'),(.068,'fff7e6'),(.079,'ffb560'),(.135,'c47a41'),(.26,'5a3422'),(.44,'20191c'),(.6,'000000')])
    sun=t.mix(1,sun,(4.45,3.95,3.2,1),'MULTIPLY')
    corona=t.op('MULTIPLY',t.op('POWER',t.op('MAXIMUM',.0004,t.op('ABSOLUTE',t.op('SUBTRACT',dst,.067))),-.90),.037)
    sun=t.mix(corona,sun,'ffd8a2','ADD')
    bg=t.mix(1,bg,sun,'ADD')
    if not DAWN and not MAP:
        planet=t.ramp(t.op('MULTIPLY',dst,10),[(0,'0b1920'),(.37,'13252e'),(.58,'253a40'),(.635,'604b36'),(.655,'ad7043'),(.669,'ffdf88')])
        bg=t.mix(t.op('LESS_THAN',dst,.0669),bg,planet)
    lights=t.n('Background');t.set(lights,'Color',bg);t.set(lights,'Strength',1.05)
    ambient=t.n('Background');t.set(ambient,'Color','b9deff' if MAP else '98bde1');t.set(ambient,'Strength',.5 if MAP else .34)
    path=t.n('LightPath')
    mix=t.mixshader(t.op('MAXIMUM',path.outputs['Is Camera Ray'],path.outputs['Is Glossy Ray']),ambient.outputs[0],lights.outputs[0])
    t.set(t.n('OutputWorld'),'Surface',mix)
atmosphere()
def material(name,dark,lit=None,metal=.05,rough=.55,scale=1,glow=0):
    m=bpy.data.materials.new(name)
    t=Painter(m)
    geom=t.n('NewGeometry')
    xyz=geom.outputs['Position']
    if glow:
        t.material(t.emit(dark,glow))
        return m
    if name=='water':
        noise=t.noise(t.vec('MULTIPLY',xyz,(.7,3.1,.9)),1.9,6,.58,.12)
        swell=t.noise(t.vec('MULTIPLY',xyz,(.5,1,1)),.9,4,.52,.25)
        surf=t.pbr(t.mix(swell,dark,lit),.46,.135,t.op('ADD',noise,t.op('MULTIPLY',swell,2.2)),.69,.035)
    elif lit:
        noise=t.noise(xyz,scale,6,.65,.22)
        fine=t.noise(xyz,scale*10,4,.57)
        blend=t.op('ADD',noise,t.op('MULTIPLY',fine,.24))
        col=t.ramp(blend,[(.24,dark),(.51,dark),(.73,lit),(.93,lit)])
        surf=t.pbr(col,metal,rough,fine,.48,.04 if scale<4 else .018)
    else:
        surf=t.pbr(dark,metal,rough)
    # Analytic aerial perspective also works on reflected rays. No volume grid.
    dist=t.n('CameraData').outputs['View Distance']
    prox=t.op('MAXIMUM',0,t.op('SUBTRACT',dist,44 if MAP else 17))
    amt=t.op('SUBTRACT',1,t.op('EXPONENT',t.op('MULTIPLY',prox,-.005 if MAP else -.009)))
    sep=t.n('SeparateXYZ')
    t.set(sep,0,xyz)
    height=t.op('MAXIMUM',0,sep.outputs[2])
    low=t.op('EXPONENT',t.op('MULTIPLY',height,-.19))
    amt=t.op('MULTIPLY',amt,t.op('ADD',.55,t.op('MULTIPLY',low,.65)))
    if MAP:
        haze='598184'
    else:
        sun=t.vec('DISTANCE',geom.outputs['Incoming'],-SD)
        haze=t.ramp(sun,[(0,'ffd591'),(.12,'f0ba7a'),(.25,'8f8775'),(.49,'47626e'),(.82,'254451')] if not DAWN else
                          [(0,'ffdaa0'),(.16,'ffc090'),(.39,'a47568'),(.83,'503f51')])
    t.material(t.mixshader(amt,surf,t.emit(haze,1.0)))
    return m

M={
 'basalt':material('basalt','0a1218','34464b',.1,.69,1.6),
 'rock':material('rock','141d22','425356',.05,.8,.7),
 'stone':material('stone','313636','898570',.09,.63,1.1),
 'pale':material('pale','70634b','c8b683',.12,.52,1.3),
 'oxide':material('oxide','101f23','307576',.43,.38,2.2),
 'bronze':material('bronze','284345','906338',.68,.45,1.8),
 'gold':material('gold','81532d','fbd98d',.76,.32,2.8),
 'canvas':material('canvas','641c10','ee5724',.02,.62,2.3),
 'cloth':material('cloth','ed3212','ff7828',.01,.55,6),
 'water':material('water','092434','0d4249'),
 'glass':material('glass','ffac4a',glow=4.2),
 'lamp':material('lamp','ffd799',glow=8.2),
 'light':material('light','7ee2ce',glow=1.8),
 'grey':material('grey','1c2734',None,.22,.64)
}
def banner(p,length,width,wind=1,m='canvas'):
    p=V(p)
    # Torn strips bend in three dimensions around the fixed lintel.
    v=[];f=[]
    for i in range(10):
        t=i/9
        for j in range(20):
            u=j/19
            mul=(1-.11*abs(sin(i*13.46))*u**10)
            ox=wind*(.12*sin(u*7+t)*u+.25*u*u)
            v.append(p+V(((t-.5)*width+ox*length,width*(.061*sin(t*14+u*2)+u*.25*sin(u*9)), -length*u*mul)))
            if i<9 and j<19:
                c=i*20+j;f.append((c,c+1,c+21,c+20))
    b.geo(v,f,m)
    for i in range(4):
        a=int(R(0,9))*20+19
        b.rod(v[a],v[a]+V((.04,0,-R(.04,.35))),width*.007,m,4)
def temple():
    b.group('The west alignment ring')
    b.frame(RING,rz(radians(-9))@rx(radians(-5)))
    for rad,w,d,y,mat,start,end in [
        (9.22,.76,1.85,0,'basalt',-174,167),(8.83,.32,1.55,0,'bronze',-170,165),
        (9.7,.28,1.45,0,'oxide',-179,149),(9.72,.08,.19,-.84,'gold',-175,160),
        (8.51,.13,.24,-.6,'gold',-210,148),(8.42,.08,.1,-.76,'bronze',-204,151),
        (8.02,.42,.74,.31,'oxide',-138,200),(7.77,.13,.19,-.02,'gold',-134,200),
        (7.62,.068,.09,.14,'glass',-132,198),
        (7.38,.075,.14,.19,'bronze',-66,151),(6.87,.078,.28,.24,'gold',-125,124),
        (10.15,.067,.10,.19,'bronze',-87,125),(10.28,.026,.07,.17,'gold',-61,124)
    ]:
        b.band((0,y,0),rad,w,d,mat,145,radians(start),radians(end),ch=min(.052,w*.18))
    for i in range(84):
        a=i*TAU/84
        if 2.78<a<3.36:continue
        mat=P(['stone','bronze','oxide','oxide','bronze'])
        b.band((0,-.97,0),9.14,.56,.24,mat,4,a,a+.069,ch=.048)
        b.box(polar(a,9.12,-1.13),(.38,.07,.065),'gold',ry(-a))
        for j in (1,2,3,4):
            a2=a+.014*j
            b.box(polar(a2,8.96,-1.115),(.13,.078,.026),'gold' if i%3 else 'bronze',ry(-a2))
        if i%3==0:
            b.rod(polar(a,8.1),polar(a,9.54),.11,'bronze',7)
            b.box(polar(a,9.37,-.17),(1.51,2.22,.26),'oxide',ry(-a),.075)
            b.rod(polar(a,9.37,-1.35),polar(a,9.37,-1.28),.15,'gold',8)
            b.rod(polar(a,9.37,-1.39),polar(a,9.37,-1.30),.07,'lamp' if i%9==0 else 'basalt',8)
        if i%7==0:
            b.box(polar(a,8.13),(.87,1.39,.38),'bronze',ry(-a),.06)
            b.box(polar(a,8.06,-.75),(.58,.1,.21),'glass',ry(-a))
        if i%2==0:
            b.box(polar(a,7.93,-.14),(.23,.17,.04),'gold',ry(-a))
    # Broken graduated finials, suspension cables and pendulous index.
    for a in [0,.52,1.05,pi/2,2.09,3.68,4.19,5.24,5.76]:
        b.box(polar(a,9.74),(.86,2.15,.45),'bronze',ry(-a),.08)
        b.rod(polar(a,9.86),polar(a,11.22 if a<2.1 else 10.55),.23,'gold',7,.026)
    for a in (1.23,1.33,1.48,1.57,1.79,1.96,2.12,.9,.74,2.36):
        p=polar(a,8,-.2)
        q=p+V((0,0,-R(.32,3.15)))
        b.rod(p,q,.017,'bronze',5)
        b.rod(q,q-Z*R(.13,.52),.078,'gold',5,.015)
    b.band((0,-.2,6.5),.73,.18,.55,'bronze',36,ch=.04)
    b.band((0,-.52,6.5),.59,.045,.1,'glass',34)
    b.rod((0,-.2,7.4),(0,-.2,5.1),.081,'gold',6,.019)
    for i in range(32):
        a=R(2.65,3.47)
        k=R(.08,.45)
        b.box(polar(a,R(8.75,10.23),R(-.5,.5)),(k,k*1.22,k*.8),P(['basalt','oxide','gold']),ry(R(0,6))@rx(R(0,2)),.033)
    b.identity()
def basalt(x,y,r,h,m='basalt',bottom=-.75,n=8):
    theta=R(0,TAU)
    verts=[];faces=[]
    radii=[r*R(.78,1.12) for _ in range(n)]
    sl=R(-.24,.24)
    dx=R(-.07,.07)*h;dy=R(-.07,.07)*h
    for j,(scale,z) in enumerate([(1.19,bottom),(.94,h*.83),(.81,h)]):
        for i in range(n):
            a=TAU*i/n+theta
            w=radii[i]*scale
            q=V((x+w*cos(a)+dx*j*.5,y+w*sin(a)+dy*j*.5,z))
            if j==2:q.z+=sl*w*sin(a)+R(-.09,.09)*r
            verts.append(q)
            if j<2:
                a0=i+n*j;a1=(i+1)%n+n*j
                faces += [(a0,a1,a1+n,a0+n)]
    faces.append(tuple(range(2*n,3*n)))
    b.geo(verts,faces,m)

def cliffs():
    b.group('Salt spires')
    # Layers of basalt teeth.
    for row in range(3):
        for i in range(70):
            x=R(-115,115);y=R(49,78)+row*31
            h=R(4,11)+row*2
            h+=(sin(x*.13+row)**2)*R(1,18)
            h*=min(1,.15+abs(x-(y+37)*.226)/37)
            basalt(x,y,R(1.4,9),h,P(['rock','basalt']))
    for x,y,r,h in [(-18,2,5,10),(-28,20,8,17),(-19,23,6,12),(-8,34,6,18),
                     (23,25,3,8),(34,28,7,17),(23,0,3,10),(29,8,5,15),
                     (-16,-12,3,5),(12,-17,1.5,2.5),(17,-22,2.5,5)]:
        for j in range(38):
            a=R(0,TAU)
            r1=r*R(.02,1.2)
            u=x+cos(a)*r1;v=y+sin(a)*r1
            basalt(u,v,R(.12,.45)*r,h*R(.73,1.42)*(1-.57*r1/r),P(['rock','basalt','basalt']),n=rng.randint(5,9))
    for i in range(460):
        x=R(-40,40);y=R(-25,37)
        if 4<x<12 and y<9 and R(0,1)<.92:continue
        if DAWN and y<8:continue
        r=R(.12,.85)
        basalt(x,y,r,r*R(.25,1.15),'basalt',n=rng.randint(5,7))
def tower(x,y,w,h,tall=False,m='stone',lit=True):
    # Clustered towers taper in two setbacks and wear a copper crown.
    b.box((x,y,h*.47),(w,w*1.04,h),P(['rock','basalt','stone']),rz(R(-.07,.07)),.1)
    for i in range(3):
        z=h*(.2+i*.24)
        b.box((x,y,z),(w*1.08,w*1.12,.14),P(['oxide','basalt','bronze']))
    for u in range(4):
        a=u*pi*.5
        p=V((x,y,0))+rz(a)@V((w*.42,-w*.5,0))
        b.box(p+Z*h*.49,(w*.18,w*.16,h*1.01),m,rz(a),.05)
        if lit and R(0,1)<.65:
            for j in range(rng.randint(1,5)):
                q=V((x,y,h*R(.51,.86)))+rz(a)@V((w*R(-.29,.29),-w*.532,0))
                b.box(q,(w*.055,.06,h*.065),'glass' if j%2 else 'gold',rz(a))
    for i in range(4):
        b.box((x,y,h+.16*i),(w*(1.16-.13*i),w*(1.19-.13*i),.16),['bronze','oxide','stone',m][i],ch=.037)
    if tall:
        b.rod((x,y,h+.5),(x,y,h+1.3),w*.29,'bronze',8,w*.14)
        b.rod((x,y,h+1.3),(x,y,h+2.65),.08,'gold',6,.022)
        b.ball((x,y,h+2.57),.082,'lamp',7,5)
        b.rod((x-w*.5,y-w*.59,h+.1),(x+w*.5,y-w*.59,h+.1),.05,'gold')
        banner((x,y-w*.62,h+.12),h*.6,w*.58)
def quay(x,y,w,h,z,tiers=4):
    for i in range(tiers):
        b.box((x,y,z-i*.25),(w+.38*i,h+.38*i,.29),['stone','bronze','rock','basalt'][i%4],ch=.062)
    b.box((x,y,z*.5-.49),(w+.36*tiers,h+.36*tiers,z+.04),'basalt',ch=.13)
def pier(a,c,w,steps=18):
    a,c=V(a),V(c)
    d=c-a;r=atan2(-d.x,d.y)
    for i in range(steps):
        p=a+d*((i+.5)/steps)
        b.box(p,(w,d.length/steps*.969,.36),'stone' if i%4 else 'rock',rz(r),.04)
        if i%4==0:
            for side in [-1,1]:
                q=p+rz(r)@V((w*.47*side,0,0))
                b.box((q.x,q.y,q.z*.5),(.32,.32,q.z+1.1),'rock',rz(r))
                b.box(q+Z*.58,(.33,.32,.15),'bronze',rz(r))
                b.box(q+Z*.68,(.18,.18,.06),'glass',rz(r))
def town():
    b.group('Resonance port')
    quay(10,10,21,4,1.6)
    quay(10,9,8,8,2.25)
    for i in range(8):
        b.box((10,5.5-.37*i,2.15-.2*i),(6.9+.18*i,.46,.28),'rock' if i%3 else 'stone',ch=.03)
    for side in [-1,1]:
        x=10+side*8.4
        tower(x,9.8,3.75,6.2,False,'bronze')
        tower(x+side*1.9,8.4,1.5,7.6,True,'stone')
        tower(x-side*1.66,8.11,1.11,5.95,True,'oxide')
        for i in range(7):
            x1=10+side*(2.9+.49*i)
            b.box((x1,7.1,1.6),(.51,2.98,2.6-i*.21),'stone',ch=.1)
        a=V((x,8.1,7.36));q=V((10+side*5.8,9.5,14.3))
        b.line([a.lerp(q,i/14)-Z*sin(i*pi/14)*.75 for i in range(15)],.032,'bronze',5)
        banner((x+.29*side,7.7,6.07),4.7,.94)
    for i in range(6):
        b.rod((9.1+i*.34,9.2,2.3),(9.1+i*.34,9.2,4+sin(i*1.5)*.71),.087,'gold',6)
    b.band((10,7.9,3.75),1.25,.24,.48,'bronze',42,ch=.06)
    b.band((10,7.61,3.75),1.03,.055,.15,'glass',42)
    b.rod((10,7.8,2.3),(10,7.8,4.58),.079,'lamp',8)
    # Discrete survey destinations across the port.
    for x,y,w,h,n in [(-11,-6,5,2.1,3),(-3,4,6,3.3,4),
                        (-12,14,5,5.3,6),(18,-6,5,3.2,5),(1,-13,4,2,3),
                        (21,13,4,3.5,5),(8,23,8,3,10),(-13,26,8,4,9)]:
        if DAWN and y<7:continue
        quay(x,y,w,w*.72,1.2)
        for i in range(n):
            tower(x+R(-.42,.42)*w,y+R(-.32,.32)*w,R(.64,1.68),h*R(.73,1.54),i==0)
        if n%2:
            b.band((x,y-1.2,h+1),1.16,.2,.39,'bronze',42,ch=.045)
            b.band((x,y-1.42,h+1),1.13,.044,.051,'gold',36)
        else:
            b.rod((x,y,h+.68),(x,y,h+1.),1.32,'oxide',12,1.06)
            b.rod((x,y,h+1.),(x,y,h+1.22),1.06,'gold',12,.82)
    for a,c in [((-10,-6,1),(-3,4,1.2)),((-3,4,1.2),(-12,14,1.3)),
                ((-12,14,1.3),(2,10,1.4)),((-3,4,1.2),(6,10,1.4)),
                ((-10,-6,1),(1,-13,1)),((1,-13,1),(8,-7,1.2)),
                ((18,-6,1),(17,10,1.2)),((18,-6,1),(8,-7,1.2))]:
        if not DAWN:pier(a,c,1.15,17)
    for j in range(64):
        x=R(-37,34);y=R(13,44)
        if abs(x-10)<9 or .135 < x/(y+37) < .32:continue
        w=R(1.3,3.5);h=R(1,10)
        tower(x,y,w,h,j%5==0,lit=j%2==0)
    if DAWN:return
    # Long axial causeway. Cracked stones sit at alternating depths.
    for j in range(37):
        p=V((2.15+j*.212,-27+.8*j,.49+.045*sin(j*1.34)))
        for k in range(4):
            q=p+V(((k-1.5)*.87,R(-.022,.022),R(-.045,.045)))
            b.box(q,(.846,.777,.56),P(['rock','basalt','stone']),rz(-.249+R(-.04,.04)),.025)
        if j%4==0:
            for side in [-1,1]:
                q=p+V((1.81*side,0,0))
                h=R(.7,1.6)
                b.box(q+Z*(h*.5-.48),(.5,.59,h+.57),'basalt',rz(-.25),.06)
                b.box(q+Z*(h-.19),(.48,.54,.09),'gold',rz(-.25))
                b.box(q+Z*(h-.13),(.28,.32,.071),'gold',rz(-.25))
    # Flag masts and silvery drops on the approach.
    for i in range(4):
        x,y,h=[(-3.7,-18,6.3),(12.7,-15,5.3),(14.9,-10,3.2),(-1.1,-10,4.5)][i]
        basalt(x,y,1.1,.93)
        b.rod((x,y,0),(x,y,h+.5),.13,'bronze',9,.062)
        b.rod((x-.18,y,h),(x+1.29,y,h),.053,'gold',7)
        banner((x+.61,y,h),h*.68,1.06)
        b.rod((x,y,h+.5),(x,y,h+.82),.1,'gold',6,.012)
def surveyor():
    b.group('The surveyor')
    b.frame((4.31,-19,.83),rz(-.23),.98)
    for s in (-1,1):
        b.rod((s*.14,s*.034,.041),(s*.12,-.02,.86),.062,'grey',9,.112)
        b.ball((s*.14,.055+s*.034,.072),(.092,.15,.084),'basalt')
        b.rod((s*.21,0,1.28),(s*.35,.068,.9),.094,'bronze',9,.067)
    b.rod((0,0,.68),(0,0,1.3),.21,'grey',11,.23)
    b.ball((0,0,1.47),(.17,.172,.208),'grey')
    b.rod((0,0,1.3),(0,0,1.34),.224,'gold',12)
    # Folded signal cloak.
    v=[];f=[]
    for j in range(11):
        t=j/10
        for i in range(13):
            a=i*pi/12
            rho=.22+t*.13
            v.append((cos(a)*rho+.25*t*t,-sin(a)*rho+.039*cos(7*a+t)-.045-t*.19,1.33-t*.89+t**4*.06*sin(a*3)))
            if i<12 and j<10:
                k=i+j*13;f.append((k,k+1,k+14,k+13))
    b.geo(v,f,'cloth')
    b.line([(0,-.12,1.33),(.37,-.27,1.32),(.7,-.29,1.39),(.9,-.27,1.34),(1.22,-.26,1.38)],.042,'cloth',5)
    b.rod((.44,.13,.01),(.34,.06,1.62),.018,'gold',6)
    b.ball((.34,.06,1.61),.043,'lamp')
    b.identity()
def wake():
    b.group('Districts on the tide')
    for x,y,z in [(2,-15,.91),(-6,-9,.82),(-13,-2,.57),(4,-3,.62),(-9,6,.6),(13,0,.55),(-1,4,.47)]:
        b.frame((x,y,.02),rz(.25),z)
        for i in range(3):
            b.box((0,0,.36+i*.31),(7+i*.8,2.8+.42*i,.36),['basalt','bronze','oxide'][i],ch=.18)
        for j in range(-3,4):
            w=R(.74,1.1);h=R(1,2.35)
            b.box((j,0,1.1+h*.5),(w,2,h),'pale',ch=.12)
            b.box((j,0,1.1+h),(w+.14,2.2,.17),'bronze',ch=.05)
            for s in (-1,1):
                b.box((j+s*.12,-1.02,1.66),(.13,.07,.34),'glass')
        b.rod((0,0,2),(0,0,6),.072,'bronze',8)
        b.rod((-1.62,0,5.9),(1.65,0,5.9),.058,'gold')
        banner((0,0,5.87),2.85,2.63)
        for side in (-1,1):
            b.line([(side*4,0,1.2),(0,0,5.8)],.025,'bronze')
            for i in range(17):
                u=side*(2.2+i*.4)
                b.rod((u,.12+i*.62,.04),(u+side*.45,.78+i*.62,.04),.027,'pale',5)
    b.identity()
b.group('Tide')
b.box((0,0,-.09),(400,400,.18),'water')
cliffs()
town()
temple()
if not MAP and not DAWN:surveyor()
if DAWN:wake()
b.group('Migratory birds')
for j in range(35):
    p=V((R(-2,7),R(5,17),R(5,10)))
    w=R(.045,.21)
    b.geo([p,p+V((-w,0,w*.57)),p+V((0,-.04,w*.43)),p+V((w,0,w*.38))],[(0,1,2),(0,2,3)],'grey')
obs=b.build(M)
light('Last sun',(29,37,25),(0,0,0),3.1 if not MAP else 4.4,'ffda96',.095,'SUN')
light('Copper wash',(-11,-10,18),RING,5100 if not MAP else 8350,'a2dffb',17)
light('Inner bounce',(10,5,10),(10,7,3),3100,'ffac56',9)
light('Tide fires',(10,6,2.35),(10,8,1),300,'ff852e',1,'POINT')
light('Marker lamp',(4.9,-18,3.25),(4,-19,2.),64,'fff4c8',.8,'POINT')
light('Cloak bounce',(4.1,-20,2.09),(4,-19,2.),53,'ffc181',.8,'POINT')
if DAWN:light('Wind',(-8,-22,7),(-2,-5,1),2800,'ffd59d',9)
bpy.context.view_layer.update()
spots=[(1,-13,3),(-11,-6,3),(-12,14,7),(-3,4,4),(18,-6,4.8),(10,9,8.3)]
print('LANDMARKS',[(round(p.x,4),round(1-p.y,4)) for p in [world_to_camera_view(sc,cam,V(p)) for p in spots]],flush=True)
print('SCENE',sum(len(o.data.vertices) for o in obs),'vertices',flush=True)
out=ROOT/'.work'/'renders'
out.mkdir(parents=True,exist_ok=True)
sc.render.filepath=str(out/f'{MODE}-{WIDTH}.webp')
if 'save' in ARGS:
    bpy.ops.wm.save_as_mainfile(filepath=str(out/f'{MODE}.blend'),compress=True)
if 'no-render' not in ARGS:
    bpy.ops.render.render(write_still=True)
