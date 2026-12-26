"""Architecture and fixtures of the Seventh Sorting Hall."""
from forms import *

W=7.4
BACK=-5.15
FRONT=6.35
H=8.7

def spider(x,y,z,r,c='gold',k=12):
    for i in range(k):
        a=tau*i/k
        rod((x+cos(a)*r*.24,y+sin(a)*r*.24,z),(x+cos(a)*r*.91,y+sin(a)*r*.91,z),.018,c,6)
def trim(x,y,z,w,h,c='gilt',d=.02):
    box((x,y+h/2,z),(w+d,d,.035),c)
    box((x,y-h/2,z),(w+d,d,.035),c)
    for s in (-1,1):box((x+s*w/2,y,z),(d,h,.03),c)
def frame(x,y,z,w,h,c='walnut',inner='shadow'):
    box((x,y,z),(w,h,.09),c,.023)
    box((x,y,z+.056),(w-.14,h-.14,.035),inner,.008)
    trim(x,y,z+.08,w-.2,h-.2,'gold',.018)
def pillar(x,z,h=H):
    box((x,h/2,z),(.39,h,.46),'rib',.04)
    for dx in [-.12,0,.12]:box((x+dx,h/2,z+.239),(.039,h,.032),'brass' if dx==0 else 'sea')
    for y,w,d,c in [(0,.69,.21,'walnut'),(.2,.58,.084,'gold'),(.3,.53,.42,'bronze'),(.72,.53,.055,'gilt'),(1.39,.54,.085,'gold'),(5.68,.54,.088,'gold'),(5.82,.56,.13,'bronze'),(6.0,.64,.08,'gilt'),(7.31,.56,.12,'gold'),(7.48,.63,.19,'darkbrass'),(7.71,.78,.11,'gold')]:
        box((x,y+d/2,z),(w,d,w),c,.014)
    for s in [-1,1]:rod((x+s*.06,5.91,z+.247),(x+s*.58,6.76,z+.19),.044,'gold')
    kite(x,5.5,z+.26,.11,.33,'gilt')
def make_floor():
    node('Mosaic')
    box((0,-.155,.6),(15.15,.29,12.25),'floor')
    for x in [-7,7]:
        for off,d,c in [(0,.48,'rib'),(.13,.025,'brass'),(-.15,.024,'brass')]:
            box((x+off,.001,.6),(d,.01,11.5),c)
    for z in [-4.82,6.01]:
        box((0,.002,z),(14.5,.01,.39),'rib')
        for dz in [-.13,.13]:box((0,.01,z+dz),(14,.01,.027),'gold')
    for r,w,c in [(1.07,.026,'gilt'),(1.23,.009,'gold'),(2.32,.014,'brass'),(2.49,.036,'gold'),(2.55,.008,'sun'),(2.86,.017,'gold'),(3.23,.007,'gold'),(3.26,.014,'gold'),(4.37,.017,'brass')]:
        ring((0,.001,0),r,w,c,96,k=5)
    for i in range(96):
        a=tau*i/96; u=V((cos(a),0,sin(a)));v=V((-sin(a),0,cos(a))); y=V((0,.008,0))
        r=2.68
        box(u*r+y,(.14 if i%2 else .19,.008,.027 if i%3 else .052),'gold' if i%6 else 'sun',R=turn(-a))
        if not i%4:
            w=.18 if i%8 else .29; d=1.96 if i%8 else 2.26
            poly([y+u*1.22,y+u*1.5+v*w,y+u*d],'gold' if i%8 else 'gilt',(0,1,0))
            poly([y+u*1.22,y+u*1.5-v*w,y+u*d],'bronze',(0,1,0))
            poly([y+u*2.88,y+u*3.04+v*.06,y+u*3.21,y+u*3.04-v*.06],'gold',(0,1,0))
            rod(y+u*3.28,y+u*4.33,.008,'brass',5)
    for s in [-1,1]:
        for x in [4.95,5.24]:
            box((s*x,.001,.45),(.022,.009,11.5),'brass')
        for i in range(-4,6):
            box((s*5.09,.012,i+.51),(.108,.009,.108),'gold',R=turn(pi/4))
    # A faded red runner at the passenger entrance
    box((0,.014,5.4),(3.42,.026,1.82),'wine')
    for s in [-1,1]:
        for x in [1.36,1.52]: box((s*x,.03,5.4),(.04,.01,1.82),'gold')
    for z in [4.56,4.66]:box((0,.031,z),(3.34,.009,.03),'gold')
    for i in range(-16,17):
        box((i*.1,.028,4.45),(.045,.011,.117),'ocre')

def arch(x,z,start,r,top):
    # Filled spandrels above a real arch opening.
    for i in range(32):
        a=i*pi/32; b=a+pi/32
        x1=x+r*cos(a); y1=start+r*sin(a); x2=x+r*cos(b);y2=start+r*sin(b)
        poly([(x1,y1,z),(x2,y2,z),(x2,top,z),(x1,top,z)],'sea',(0,0,1))
    for d,r0,co in [(.108,r+.165,'rib'),(.055,r+.084,'brass'),(.048,r-.022,'rib'),(.021,r-.086,'gold')]:
        XY((x,start,z+.08),r0,d,co,40,7,0,pi)
        for s in [-1,1]: rod((x+s*r0,1.36,z+.08),(x+s*r0,start,z+.08),d,co,8)
    for g in [-1,-.5,0,.5,1]:
        dx=g*r*.8
        y=start+sqrt(r*r-dx*dx)
        box((x+dx,(1.46+y)*.5,z),(.065 if g==0 else .046,y-1.46,.078),'rib')
        box((x+dx+.014,(1.46+y)*.5,z+.042),(.012,y-1.46,.014),'brass')
    for y in [1.52,2.0,start-1.40,start-.11,start+.03]:
        box((x,y,z),(2*r,.072,.087),'rib')
        box((x,y+.025,z+.038),(2*r,.014,.016),'brass')
    for j in [1,2,3,4,5,6,7]:
        a=j*pi/8
        rod((x+cos(a)*.31,start+sin(a)*.34,z+.03),(x+r*cos(a),start+r*sin(a),z+.03),.023,'rib',6)
    XY((x,start,z+.057),r*.69,.039,'rib',28,6,0,pi)
    XY((x,start,z+.071),r*.66,.012,'gold',28,5,0,pi)
    XY((x,start,z+.08),.33,.044,'gold',18,6,0,pi)
    kite(x,start,z+.095,.14,.38,'gilt')
    for s in [-1,1]:
        for k in range(3):kite(x+s*(.28+k*.17),start-.22,z+.06,.072,.24-.046*k,'gold')
    # layered valances and heavy curtains
    for s in [-1,1]:
        for i in range(5):
            px=x+s*(r+.075-.084*i)
            rod((px,1.48,z+.21),(px,5.95+i*.12,z+.19),.11,'wine' if i%2 else 'velvet',9,.131)
            rod((px,2.95,z+.22),(px,3.05,z+.22),.122,'gold',9)
        for k in [0,1]:
            pts=[(x+s*(r-.31-.046*k+.16*sin(t*pi/10)),2.96-.42*t/10,z+.32) for t in range(11)]
            path(pts,.019,'gilt')
        rod((x+s*(r-.31),2.53,z+.32),(x+s*(r-.31),2.34,z+.32),.024,'gold',9,.067)
def make_back():
    z=BACK
    node('North')
    for a,b in [(-7.5,-6.35),(-2.54,2.54),(6.35,7.5)]:
        box(((a+b)/2,H/2,z-.09),(b-a,H,.18),'sea')
    box((0,.78,z),(14.92,1.56,.19),'mahogany')
    for i in range(16):frame((i-7.5)*.907,.76,z+.088,.88,1.20)
    for y,d,c in [(.11,.19,'shadow'),(.23,.04,'gold'),(1.36,.078,'bronze'),(1.47,.12,'walnut'),(1.57,.044,'brass'),(7.63,.16,'rib'),(7.91,.13,'gold'),(8.16,.3,'spruce')]:
        box((0,y,z+.16),(15,d,.30),c,.013)
    for x in [-4.445,4.445]:
        arch(x,z,5.43,1.905,H)
        box((x,1.59,z+.22),(4,.078,.54),'wood',.021)
    for x in [-7.13,-6.43,-2.43,2.43,6.43,7.13]:
        pillar(x,z+.27)
    # Back wall deco cascade under the clock
    for s in [-1,1]:
        for j in range(6):
            x=s*(1.19+j*.192)
            h=4.98-j*.32
            box((x,1.58+h/2,z+.08),(.124,h,.102),'duck',.018)
            box((x,1.58+h/2,z+.14),(.024,h,.018),'brass')
            kite(x,1.54+h,z+.18,.079,.23,'gilt')
            kite(x,1.93+j*.12,z+.18,.079,.23,'brass')
        for j in range(3):
            rod((s*1.87,5.95-j*.28,z+.38),(s*2.36,7.49-j*.24,z+.37),.027,'brass')
    # Small access door under nest
    frame(0,1.27,z+.31,2.23,2.52,'darkbrass','rib')
    for s in (-1,1):
        frame(s*.49,1.26,z+.39,.948,2.31,'walnut','mahogany')
        frame(s*.49,1.67,z+.48,.774,1.12,'shadow','duck')
        kite(.49*s,1.67,z+.58,.16,.32,'gold')
        rod((.15*s,.82,z+.63),(.15*s,1.21,z+.63),.033,'gilt')
    for s in [-1,1]:
        for i in range(3):
            x=s*(2.65+.21*i)
            # wainscot base below sconces
            rod((x,.18,z+.5),(x,1.68,z+.5),.029,'gold')
    clock()
def clock():
    y=5.49; z=BACK+.37
    node('Clock')
    for r,h,d,c in [(2.127,.19,-.22,'rib'),(2.04,.21,-.071,'bronze'),(1.97,.14,.05,'gilt'),(1.84,.071,.14,'navy'),(1.64,.041,.19,'honey'),(1.19,.033,.22,'paper'),(.87,.027,.245,'linen'),(.78,.03,.265,'sea')]:
        disc((0,y,z+d),r,h,c,72,.009)
    for r,d,c in [(2.11,.035,'gilt'),(1.92,.028,'sun'),(1.78,.017,'brass'),(1.69,.025,'gilt'),(1.29,.014,'gold'),(1.13,.016,'gold'),(.82,.045,'brass'),(.63,.013,'gold')]:
        XY((0,y,z+.29),r,d,c,72)
    for i in range(60):
        a=-tau*i/60; u=V((-sin(a),cos(a),0))
        p=V((0,y,z+.255))
        if i%5==0:
            box(p+u*1.475,(.074,.28,.045),'navy',.009,turn(a,'Z'))
            ball(p+u*1.755,.049,'amber',8,5)
            box(p+u*1.021,(.076,.081,.049),'bronze',R=turn(a+pi/4,'Z'))
        else: box(p+u*1.56,(.031,.11,.035),'darkbrass',R=turn(a,'Z'))
        if not i%2: ball(p+u*2.02,.034,'sun',7,4)
    for i in range(24):
        a=tau*i/24
        rod((0,y,z+.286),(.59*cos(a),y+.59*sin(a),z+.286),.014,'brass',6)
    for x in [-2.18,2.18]:star(x,7.12,z,.249,'sun')
    for i,(name,l,w,d,c) in enumerate([('Hour',1.09,.115,.359,'ink'),('Minute',1.51,.076,.416,'ink'),('Seconds',1.58,.021,.47,'vermilion')]):
        node(name,(0,y,z+d),'Clock')
        shape([(-w,-.25),(w,-.25),(w*.78,l*.67),(0,l),(-w*.78,l*.67)],0,.046,c)
        if i<2:kite(0,l*.62,.027,w*.42,l*.206,'gilt')
        else:disc((0,-.31,0),.102,.04,c,12)
    node('Clock')
    disc((0,y,z+.53),.142,.13,'gilt',28,.022)
    disc((0,y,z+.61),.067,.065,'bronze',18,.014)
    node('Nest')
    # The brass doors of the normal destination
    frame(0,3.10,z+.52,2.20,1.42,'bronze','ink')
    trim(0,3.1,z+.65,1.99,1.23,'gilt',.055)
    for s in [-1,1]:
        node('NestL' if s<0 else 'NestR',(s*.471,3.10,z+.69),'Nest')
        frame(0,0,0,.93,1.16,'gold','duck')
        for j in range(4):
            kite((j-1.5)*.156,0,.089,.062,.413-.073*abs(j-1.5),'gold')
        disc((-s*.284,0,.135),.084,.09,'gilt',16,.014)
    node('Nest')
    box((0,2.354,z+.58),(2.48,.12,.71),'gold',.024)
    star(0,2.13,z+.53,.16,'gilt')
