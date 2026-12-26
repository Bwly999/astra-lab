"""Model six pieces using bpy, bake accessibility and write portable GLB 2.0.
Run from the repository with blender -b -t 2 -P art/relics.py.
No external plugins or texture maps are used.
"""
import sys, json, struct, random
from mathutils.bvhtree import BVHTree
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from forge import *
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets'/'models'
OUT.mkdir(exist_ok=True,parents=True)
site=json.loads((ROOT/'src'/'site.json').read_text())
scene=clear_scene()
paint={
 # sRGB base, metallic, roughness
 'bronze':('b88952',.78,.37),
 'brass':('e8bb73',.78,.34),
 'obsidian':('1e3339',.40,.45),
 'verdigris':('318383',.46,.55),
 'clay':('bb5633',.21,.55),
 'shell':('e6d9b8',.19,.33),
 'salt':('9adbc8',.17,.44),
 'ember':('ff783b',.19,.29),
 'slate':('496267',.2,.71),
 'ash':('a49574',.1,.72),
 'crystal':('63d5cc',.35,.23),
 'oxblood':('662e26',.5,.48)
}
materials={}
for key,(s,metal,rough) in paint.items():
    mat=bpy.data.materials.new(key)
    mat.diffuse_color=rgb(s);mat.metallic=metal;mat.roughness=rough
    p=Painter(mat);p.material(p.pbr(s,metal,rough))
    materials[key]=mat

def dot(x,z,r,y,m='brass',h=.028,n=10):
    b.rod((x,y+.003,z),(x,y-h,z),r,m,n,r*.88)
def disc(r,depth,y,m='obsidian',center=(0,0),n=64):
    x,z=center
    b.rod((x,y+depth/2,z),(x,y-depth/2,z),r,m,n)
def trim(r,w,d,y,m='brass',c=72,center=(0,0),ch=.009):
    b.band((center[0],y,center[1]),r,w,d,m,c,ch=ch)
def stroke(xz,y,m='brass',w=.016,n=6):
    b.line([(x,y,z) for x,z in xz],w,m,n)
def glyph(x,z,k,v,y=-.2,m='brass'):
    """One four-knot bar under the excess studs, with a hollow zero."""
    if not v:
        trim(k*.209,k*.056,k*.084,y,m,16,(x,z),0)
        return
    units=v%4
    for row in range(v//4):
        offset=-.159 if units else (row-(v//4-1)*.5)*.285
        b.box((x,y,z+k*offset),(.73*k,k*.11,k*.09),m,ch=.017)
    for i in range(units):
        dot(x+(i-(units-1)*.5)*k*.25,z+(k*.089 if v>=4 else 0),k*.087,y+.03*k,m,k*.09)
def roof(x,z,y,k,m='brass'):
    stroke([(x+k*a,z+k*h) for a,h in [(-.4,.04),(0,.35),(.4,.04),(.29,.04),(.29,-.22),(-.29,-.22),(-.29,.04),(-.4,.04)]],y,m,.032*k)
    stroke([(x,z-.21*k),(x,z+.012*k)],y,m,.033*k)
def hull(x,z,y,k,m='shell'):
    stroke([(x+a*k,z+h*k) for a,h in [(-.44,.17),(-.26,-.13),(.26,-.13),(.44,.17)]],y,m,.033*k)
    stroke([(x-.42*k,z+.08*k),(x+.42*k,z+.08*k)],y,m,.033*k)
def bird(x,z,y,k,m='brass'):
    stroke([(x+a*k,z+h*k) for a,h in [(-.51,.24),(-.23,.19),(0,-.05),(.18,.16),(.49,.25),(.24,.04),(.055,-.2),(0,-.11),(-.11,-.21),(-.28,.025),(-.51,.24)]],y,m,.023*k)
def wave(x,z,y,k,m='crystal',reps=2):
    for j in range(reps):
        stroke([(x+k*(i/8-.5),z+k*(.06*sin(i*pi*.5)-j*.14)) for i in range(9)],y,m,.026*k)
def star(x,z,y,k,m='brass'):
    for i in range(4):
        a=i*pi/4
        q=V((x,y,z))
        b.rod(q-polar(a,k*(.7 if i%2 else 1)),q+polar(a,k*(.7 if i%2 else 1)),k*.08,m,5)
    dot(x,z,k*.21,y,m,k*.11)
def rimmarks(r,y,num,step=4):
    for i in range(num):
        a=TAU*i/num
        b.box(polar(a,r,y),(.124 if i%step==0 else .056,.028,.016 if i%step else .034),'brass' if i%step else 'shell',ry(-a))
def medallion():
    b.group('01 · Tally of the salt harbor')
    disc(1.16,.234,0,'verdigris')
    trim(1.116,.126,.347,0,'bronze',ch=.021)
    trim(.996,.095,.32,0,'obsidian')
    for side in range(2):
        b.frame((0,0,0),rz(pi*side))
        trim(.919,.053,.093,-.131,'brass')
        trim(.855,.027,.044,-.119,'bronze',ch=0)
        trim(1.164,.026,.051,-.156,'brass')
        rimmarks(1.009,-.167,72,6)
        for i in range(12):
            a=i*pi/6
            x,y,z=polar(a,1.114,-.19)
            dot(x,z,.047,y+.018,'obsidian',.024)
            dot(x,z,.024,y,'brass' if i%3 else 'clay',.022)
        for i in range(12):
            a=pi*(i+.5)/6
            b.box(polar(a,1.108,-.18),(.065,.029,.065),'brass',ry(-a+pi/4))
        trim(.18,.068,.138,-.012,'bronze',24,(0,1.288))
        trim(.18,.023,.042,-.085,'brass',24,(0,1.288),ch=0)
        b.box((0,-.06,1.15),(.31,.22,.133),'bronze',ch=.02)
        if not side:
            bird(0,.48,-.165,.84,'shell')
            for j,v in enumerate(site['code']['sample']):
                x=(j-1.5)*.39
                b.box((x,-.146,-.036),(.359,.081,.454),'obsidian',ch=.034)
                glyph(x,-.05,.37,v,-.2,'brass')
            wave(0,-.43,-.15,1.025,'salt')
            for i in (-1,1):
                dot(i*.52,.46,.042,-.138,'ember')
        else:
            b.box((0,-.14,0),(1.63,.054,.61),'bronze',ch=.032)
            for j,(bundles,units) in enumerate(site['code']['plates']):
                x=.52*(j-1)
                b.box((x,-.184,0),(.48,.069,.54),'obsidian',ch=.03)
                glyph(x,0,.54,bundles*4+units,-.231,'shell')
            for i in (.438,.544):
                stroke([(i,.556),(i-.10,.45),(i,.35)],-.15,'ember',.032)
            stroke([(.29,.45),(-.505,.45)],-.15,'brass',.026)
            stroke([(-.335,.564),(-.505,.45),(-.335,.34)],-.15,'brass',.026)
            hull(0,-.5,-.149,.77)
    b.identity()
    for side in (-1,1):
        x=side*1.22
        b.box((x,0,-.01),(.195,.244,.16),'bronze',ch=.024)
        b.rod((x,0,-.19),(x,0,.19),.068,'brass',8)
        for h in [-.105,.105]:
            trim(.093,.035,.055,-.04,'bronze',14,(x,h),0)
    # Bifurcated copper leaf suspended from the lower clasp.
    trim(.092,.041,.057,0,'brass',16,(0,-1.209),0)
    for i in (-1,1):
        b.rod((0,-.02,-1.246),(i*.106,-.03,-1.515),.055,'clay',5,.012)

def chart():
    b.group('02 · Contour tablet')
    b.box((0,0,0),(2.07,.215,2.55),'slate',ch=.098)
    b.box((0,-.11,0),(1.96,.062,2.43),'obsidian',ch=.032)
    for side in (-1,1):
        x=side*1.044
        b.rod((x,0,-1.34),(x,0,1.34),.093,'bronze',10)
        for z in (-1.26,-.92,.92,1.26):
            b.rod((x,0,z-.06),(x,0,z+.06),.118,'brass',8)
        for j in range(34):
            z=(j-16.5)*.065
            b.box((side*.942,-.156,z),(.064 if j%4==1 else .026,.019,.017),'brass' if j%4==1 else 'bronze')
        b.box((0,-.038,side*1.232),(2.08,.234,.107),'bronze',ch=.025)
    # Traced coastlines. Low plateaus follow the branches of the channel.
    for j in range(3):
        for s in (-1,1):
            path=[(s*(.91-.085*j-.071*abs(sin(i*.39+j*.27))),-.153,.96-i*.079) for i in range(26)]
            b.line(path,.008,'verdigris',4)
    nodes=site['chart']['nodes']
    def pos(i):
        x,z,_=nodes[i]
        return V(((x-50)*.0185,-.168,(50-z)*.023))
    for a,c in site['chart']['edges']:
        b.rod(pos(a),pos(c),.032,'bronze',6)
        b.rod(pos(a)-Y*.025,pos(c)-Y*.025,.014,'crystal',6)
    for i,(_,__,v) in enumerate(nodes):
        x,y,z=pos(i)
        disc(.174,.075,y-.042,'bronze',(x,z),10)
        disc(.146,.055,y-.08,'obsidian',(x,z),10)
        if type(v)==int:glyph(x,z,.278,v,y-.111,'shell')
        elif v=='west':hull(x,z,y-.113,.275)
        elif v=='east':trim(.077,.034,.059,y-.108,'crystal',14,(x,z),0)
        else:wave(x,z+.028,y-.11,.236)
    for i in range(18):
        x=R(.46,.82);z=R(-1.012,-.77)
        b.rod((x,-.129,z),(x+R(-.043,.03),-R(.18,.278),z+R(-.048,.04)),R(.023,.05),'salt',5,.008)
    b.frame((0,0,0),rz(pi))
    for i in range(19):
        x=(i-9)*.103
        b.box((x,-.122,0),(.085,.052,R(1.7,2.26)),'slate' if i%4 else 'verdigris',ch=.009)
    trim(.6,.064,.132,-.156,'bronze',48)
    trim(.29,.027,.087,-.17,'brass',32)
    star(0,0,-.24,.73)
    wave(0,-.81,-.179,1.21)
    b.identity()

def orrery():
    b.group('03 · Double transit armillary')
    trim(1.224,.127,.246,0,'bronze',ch=.028)
    trim(1.13,.054,.083,-.028,'brass')
    trim(1.26,.016,.036,-.126,'shell')
    rimmarks(1.208,-.132,96)
    for i in range(24):
        a=pi+pi*i/12
        p=polar(a,1.336,-.024)
        b.box(p,(.129,.15,.126),'clay' if i%6==0 else 'obsidian',ry(-a),.018)
        dot(p.x,p.z,.034,-.1,'shell')
    for j in (-1,1):
        b.rod((j*.98,0,0),(j*1.5,0,0),.065,'brass',10)
        b.box((j*1.42,0,0),(.17,.239,.33),'bronze',ch=.043)
        star(j*1.42,0,-.139,.106,'ember' if j<0 else 'brass')
    b.rod((0,0,1.39),(0,0,-1.35),.026,'brass',8)
    for i in (-1,1):
        b.ball((0,0,i*1.281),.137,'bronze')
        b.rod((0,0,i*1.341),(0,0,i*1.54),.09,'brass',8,.006)
    # Distinct fractional transit residues engraved on bas-relief plates.
    for j,(key,m,rad,angle,a) in enumerate([('red','clay',1.015,.69,.93),('white','shell',.768,-.86,3.42)]):
        tilt=rz(angle)@rx(.38 if j==0 else -.37)
        b.band((0,0,0),rad,.078,.11,'verdigris' if j else 'bronze',76,rot=tilt,ch=.012)
        b.band(tilt@V((0,-.072,0)),rad,.027,.022,'brass',68,rot=tilt)
        for i in range(site['sky'][key][1]):
            p=tilt@polar(i*TAU/site['sky'][key][1],rad)
            b.ball(p,.046,'salt' if j else 'ember',8,5)
        p=tilt@polar(a,rad)
        b.ball(p,.202 if j else .242,m,20,12)
        b.band(p,.198 if j else .239,.032,.024,'brass',36,rot=tilt@rx(pi*.5))
        p=V((-.61 if j else .61,-.425 if j else -.37,-.65 if j else .65))
        b.rod(p+Y*.04,tilt@polar(3.98 if j else .84,rad),.038,'bronze',8)
        b.box(p,(.76,.081,.357),'bronze',ch=.038)
        b.box(p-Y*.036,(.685,.043,.29),'obsidian',ch=.01)
        dot(p.x-.254,p.z,.062,p.y-.056,m)
        for h,v in enumerate(site['sky'][key]):
            glyph(p.x-.06+h*.243,p.z,.251,v,p.y-.067,m='shell')
        b.box((p.x+.067,p.y-.07,p.z),(.016,.022,.211),'brass')
    b.ball((0,0,0),.275,'obsidian',24,16)
    for a in (pi/2,pi*.29,pi*.71):
        b.band((0,0,0),.282,.018,.031,'brass',38,rot=rx(a))
    for i in (-1,1):
        b.band((0,0,0),.41,.05,.054,'bronze',44,rot=rz(i*.66))
    for i in range(8):
        a=TAU*i/8
        b.rod(polar(a,.324),polar(a,.494 if i%2 else .578),.038,'brass',7,.008)

def mural():
    b.group('04 · Underpainting of the roof boats')
    w=.71
    b.box((0,.085,0),(2.9,.144,1.73),'bronze',ch=.057)
    for s in (-1,1):
        b.box((0,.035,s*.858),(3.04,.22,.103),'bronze',ch=.023)
        b.box((s*1.443,0,0),(.089,.186,1.74),'verdigris',ch=.016)
    for side,y in [(-1,site['mural']['first']),(1,site['mural']['last'])]:
        for j in range(2):
            z=.265-y*.008-j*.103
            stroke([(side*1.4,z),(side*1.49,z)],-.098,'shell' if not j else 'obsidian',.021,5)
    for i,part in enumerate(site['mural']['loose']):
        start=len(b.v)
        x=(i-1.5)*w
        a,c=site['mural']['seams'][part]
        b.box((x,-.049,0),(w-.014,.225,1.645),'ash' if part%2==0 else 'slate',ch=.028)
        b.box((x,-.149,0),(w-.063,.065,1.43),'clay' if part%2 else 'verdigris',ch=.023)
        for j in range(5):
            xx=x+(j-2)*.11
            b.box((xx,-.152,.766),(.052,.051,.06),'shell' if j%2 else 'bronze',ry(.785))
        for s in (-1,1):dot(x+.247*s,-.749,.037,-.17,'bronze')
        if part==0:
            roof(x,.405,-.204,.664,'shell')
            b.box((x,-.193,.25),(.57,.047,.061),'bronze')
        elif part==1:
            roof(x,.421,-.204,.62,'shell')
            hull(x,.216,-.209,.657,'obsidian')
        elif part==2:
            for s in (-1,1):
                roof(x+s*.145,.41,-.202,.28,'shell')
                hull(x+s*.145,.263,-.205,.3,'brass')
            b.box((x,-.212,.373),(.175,.046,.04),'shell')
        else:
            hull(x,.243,-.205,.647,'brass')
            b.rod((x,-.206,.23),(x,-.206,.625),.016,'shell',6)
            stroke([(x,.589),(x+.172,.49),(x,.469)],-.206,'shell',.016)
        for j in range(2):
            pts=[]
            for h in range(10):
                t=h/9
                pts.append((x+(t-.5)*(w-.05),.265-(a*(1-t)+c*t)*.008-.058*sin(t*TAU)-j*.103))
            stroke(pts,-.202,'shell' if not j else 'obsidian',.02,5)
        wave(x,-.587,-.21,.48,'brass')
        pieces.append((start,len(b.v),(x,0)))
    b.frame((0,0,0),rz(pi))
    for i in range(4):
        x=(i-1.5)*w
        b.box((x,-.171,0),(.654,.078,1.57),'obsidian',ch=.041)
        for j in range(7):
            b.box((x,-.218,(j-3)*.194),(.538,.046,.051),'bronze',ry(.04*sin(i*3+j)))
    hull(0,-.075,-.288,2.53,'salt')
    roof(0,.22,-.299,1.14,'clay')
    b.identity()

def machine():
    b.group('05 · The tidal manifold')
    b.box((0,.078,0),(2.45,.412,2.45),'bronze',ch=.108)
    b.box((0,-.106,0),(2.32,.212,2.32),'obsidian',ch=.049)
    for j in (-1,1):
        for k in (-1,1):
            dot(j*1.087,k*1.087,.052,-.216,'brass')
        b.rod((-.74*j,.19,-1.34),(-.74*j,.19,1.34),.112,'verdigris',12)
        for i in range(6):
            z=(i-2.5)*.489
            b.rod((.74*j,.19,z-.046),(.74*j,.19,z+.046),.145,'brass',10)
        b.rod((-1.41,-.228,.68*j),(-.67,-.228,.68*j),.154,'bronze',14)
        b.rod((-1.37,-.228,.68*j),(-1.295,-.228,.68*j),.184,'brass',12)
        b.rod((-1.412,-.228,.68*j),(-1.424,-.228,.68*j),.117,'obsidian',12)
    b.rod((0,-.208,.86),(0,-.208,1.45),.162,'verdigris',14)
    b.rod((0,-.208,1.35),(0,-.208,1.426),.182,'brass',12)
    b.rod((0,-.208,1.45),(0,-.208,1.46),.122,'obsidian',12)
    b.rod((.88,-.208,0),(1.36,-.208,0),.108,'verdigris',14)
    b.rod((1.28,-.208,0),(1.38,-.208,0),.146,'salt',14)
    for i,mask in enumerate(site['gate']['mask']):
        start=len(b.v)
        x,z=(i%3-1)*.68,(1-i//3)*.68
        disc(.32,.139,-.28,'bronze',(x,z),16)
        disc(.268,.095,-.318,'verdigris',(x,z),16)
        trim(.254,.029,.037,-.362,'brass',24,(x,z),0)
        for d in range(4):
            if not (mask>>d)&1:continue
            a=pi/2-(d+site['gate']['initial'][i])*pi/2
            p=V((x,-.389,z))
            b.rod(p,p+polar(a,.322),.072,'brass',8)
            b.rod(p-Y*.045,p-Y*.045+polar(a,.332),.033,'obsidian',7)
        dot(x,z,.089,-.365,'brass',.083,8)
        dot(x,z,.041,-.447,'crystal',.017,8)
        pieces.append((start,len(b.v),(x,z)))
    b.frame((0,0,0),rz(pi))
    disc(.68,.19,-.341,'obsidian')
    trim(.64,.048,.101,-.42,'brass')
    for i in range(7):
        a=i*TAU/7
        p=polar(a,.483,-.447)
        dot(p.x,p.z,.087,p.y,'bronze')
        dot(p.x,p.z,.049,p.y-.021,'obsidian')
    wave(0,.063,-.456,.672)
    b.identity()

def ledger():
    b.group('06 · Berth register and the seventh counterseal')
    b.box((0,0,0),(1.87,.272,2.58),'obsidian',ch=.078)
    for s in (-1,1):
        b.box((s*.868,0,0),(.155,.321,2.66),'bronze',ch=.03)
        for j in range(4):
            z=(j-1.5)*.68
            b.rod((s*.865,0,z-.075),(s*.865,0,z+.075),.176,'brass',8)
        b.box((0,0,s*1.224),(2.13,.34,.183),'verdigris',ch=.035)
        b.box((0,-.179,s*1.224),(1.89,.029,.044),'brass')
        for i in (-1,1):
            dot(.94*i,1.224*s,.059,-.18,'bronze')
    for j,v in enumerate([7,0]):
        z=.709-j*.649
        b.box((0,-.171,z),(1.414,.085,.552),'slate',ch=.022)
        roof(-.388,z+.088,-.228,.49,'shell')
        hull(-.388,z-.077,-.228,.557,'salt')
        b.box((0,-.229,z),(.029,.037,.45),'bronze')
        glyph(.366,z,.582,v,-.234,'brass')
    for j in range(7):
        x=(j-3)*.185
        trim(.082,.024,.045,-.166,'brass',14,(x,-.471),0)
        dot(x,-.47,.046,-.173,'slate')
    bird(0,-.837,-.188,.85,'brass')
    b.frame((0,0,0),rz(pi))
    # Inset left half. Fracture coordinates are shared with the last comparison.
    b.box((0,-.166,0),(1.47,.099,2.062),'slate',ch=.04)
    crack=site['seal']['crack']
    q=[(-.66,.93)]+[(v*.0125,.93-i*.2325) for i,v in enumerate(crack)]+[(-.66,-.93)]
    n=len(q)
    verts=[(x,y,z) for y in (-.227,-.306) for x,z in q]
    # Each strip on the cut faces is convex after splitting horizontally.
    faces=[]
    for i in range(n):
        j=(i+1)%n
        faces.append((i,j,n+j,n+i))
    b.geo(verts,faces,'bronze')
    for i in range(8):
        x,z=q[i+1]; x2,z2=q[i+2]
        b.quad((-.66,-.306,z),(x,-.306,z),(x2,-.306,z2),(-.66,-.306,z2),'bronze')
    stroke([(-.61,.379),(-.32,.31),(-.028,.037),(-.15,-.064),(-.4,.174),(-.61,.379)],-.325,'shell',.023)
    for i,v in enumerate(site['seal']['mark'][:2]):
        glyph(-.48+i*.287,-.48,.327,v,-.316,'obsidian')
    b.identity()

def u8(a):return min(255,max(0,round(a*255)))
def to_glb(mesh,name,ao_rays=14):
    """Write standard position / COLOR_0 / scalar indices. glTF is Y up."""
    mesh.calc_loop_triangles()
    verts=[v.co.copy() for v in mesh.vertices]
    groups=defaultdict(list)
    for tri in mesh.loop_triangles:
        if tri.area<1e-10:continue
        groups[mesh.materials[tri.material_index].name].append(tuple(tri.vertices))
    tree=BVHTree.FromPolygons(verts,[f for fs in groups.values() for f in fs],all_triangles=True)
    rng=random.Random(72)
    # Contact shading, independent of view. Ignore very small self-hits.
    wind=[]
    for i in range(ao_rays):
        a=2.39996323*i
        z=(i+.5)*2/ao_rays-1
        w=sqrt(1-z*z)
        wind.append(V((w*cos(a),w*sin(a),z)))
    ao=[]
    for v in mesh.vertices:
        occlusion=0
        for d in wind:
            if d.dot(v.normal)<.02:continue
            origin=v.co+d*.003
            _,_,_,distance=tree.ray_cast(origin,d,.39)
            if distance is not None: occlusion+=1-distance/.39
        ao.append(u8(max(.3,1-1.48*occlusion/ao_rays)))
    binary=bytearray()
    gl={'asset':{'version':'2.0','generator':'Lost Tomorrow · Blender field studio'},
        'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0,'name':name}],
        'meshes':[{'primitives':[]}],'materials':[],'bufferViews':[],'accessors':[],'buffers':[]}
    def attr(data,num,kind,component,target=34962,**kw):
        while len(binary)%4:binary.append(0)
        i=len(gl['bufferViews'])
        gl['bufferViews'].append({'buffer':0,'byteOffset':len(binary),'byteLength':len(data),'target':target})
        binary.extend(data)
        gl['accessors'].append(dict(bufferView=i,count=num,type=kind,componentType=component,**kw))
        return i
    if pieces:
        gl['meshes'][0]['extras']={'operation':'slide' if name=='fresco' else 'turn',
            'pivots':[p for a,c,p in pieces]}
    for mat,faces in groups.items():
        ids={}
        for f in faces:
            for j in f:ids.setdefault(j,len(ids))
        p=[(verts[i].x,verts[i].z,-verts[i].y) for i in ids]
        pos=attr(b''.join(struct.pack('<fff',*v) for v in p),len(ids),'VEC3',5126,
            min=list(map(min,zip(*p))),max=list(map(max,zip(*p))))
        rgba=attr(b''.join(bytes([ao[i]]*3+[255]) for i in ids),len(ids),'VEC4',5121,normalized=True)
        ind=attr(b''.join(struct.pack('<3H',*(ids[i] for i in f)) for f in faces),len(faces)*3,'SCALAR',5123,34963)
        s,met,rou=paint[mat]
        gl['meshes'][0]['primitives'].append({'attributes':{'POSITION':pos,'COLOR_0':rgba},'indices':ind,'material':len(gl['materials'])})
        # Preserve mechanical membership across the per-material vertex remap.
        # Standard static glTF viewers simply ignore the optional extras fields.
        spans=[]
        for slot,(low,high,_) in enumerate(pieces):
            local=[n for key,n in ids.items() if low<=key<high]
            if not local: continue
            assert len(local)==local[-1]-local[0]+1
            spans.append([slot,local[0],len(local)])
        if spans:
            gl['meshes'][0]['primitives'][-1]['extras']={'spans':spans}
        gl['materials'].append({'name':mat,'doubleSided':True,
            'pbrMetallicRoughness':dict(baseColorFactor=rgb(s),metallicFactor=met,roughnessFactor=rou)})
    while len(binary)%4:binary.append(0)
    gl['buffers'].append({'byteLength':len(binary)})
    data=json.dumps(gl,ensure_ascii=False,separators=(',',':')).encode('utf8')
    data+=b' '*(-len(data)%4)
    glb=struct.pack('<4sIIII',b'glTF',2,28+len(data)+len(binary),len(data),0x4e4f534a)+data+struct.pack('<II',len(binary),0x004e4942)+binary
    (OUT/(name+'.glb')).write_bytes(glb)
    print(name,len(verts),'vertices',len(mesh.loop_triangles),'triangles',len(glb),'bytes',flush=True)
    shade=mesh.color_attributes.new(name='Cavity',type='BYTE_COLOR',domain='POINT')
    for i,v in enumerate(ao):shade.data[i].color=(v/255,v/255,v/255,1)

R=random.Random(7621).uniform
for j,(name,make) in enumerate([('tally',medallion),('tablet',chart),('transit',orrery),('fresco',mural),('valve',machine),('register',ledger)]):
    b=Forge()
    pieces=[]
    make()
    obj=b.build(materials)[0]
    to_glb(obj.data,name)
    obj.location=((j%3-1)*3.83,0,1.82-(j//3)*3.83)
camera(scene,(0,-13,0),(0,0,0),38)
light('Softbox',(-6,-7,5),(0,0,0),1050,'fff2cf',5)
light('Cool fill',(5,-4,-3),(0,0,0),520,'88bcd9',4)
light('Rim',(0,1,4),(0,0,0),600,'ffdb7a',3)
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=rgb('18242c')
scene.render.resolution_x=1160;scene.render.resolution_y=760
scene.render.threads=1
scene.cycles.samples=32
dest=ROOT/'.work'/'renders'
dest.mkdir(parents=True,exist_ok=True)
scene.render.filepath=str(dest/'relics.webp')
if 'save' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=str(dest/'relics.blend'),compress=True)
if 'render' in sys.argv: bpy.ops.render.render(write_still=True)
