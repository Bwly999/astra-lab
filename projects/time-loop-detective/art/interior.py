"""Furniture, tools, books, service counter and passenger greenery."""
from post import *

def books(x,y,z,n=3,w=.41):
    for i in range(n):
        R=turn(rand.uniform(-.17,.17))
        c=rand.choice(['wine','duck','teal','leather','cedar'])
        h=.054+rand.random()*.049
        for a in [0,h]:box((x,y+a,z),(w,.016,w*.69),c,R=R)
        box((x,y+h*.5,z),(w*.93,h-.009,w*.66),'linen',R=R)
        box(V((x,y+h*.5,z))+R@V((0,0,w*.324)),(w,h,.037),c,R=R)
        for j in [-.34,.34]:
            box(V((x,y+h*.5,z))+R@V((j*w,0,w*.357)),(.021,h,.009),'gold',R=R)
        y+=h+.013
def envelope(x,y,z,a=0,c='paper',scale=1):
    R=turn(a)
    o=V((x,y,z));w=.223*scale;h=.135*scale
    box(o,(w*2,.009,h*2),c,R=R)
    for s in [-1,1]:
        rod(o+R@V((s*w,.007,-h)),o+R@V((0,.007,h*.27)),.004,'oak',5)
    cyl(o+R@V((0,.011,h*.27)),.037*scale,.013,'red',12)
def shade(x,y,z,c='teal'):
    for h,r,d,co in [(.032,.188,.062,'bronze'),(.072,.148,.044,'gilt'),(.115,.085,.065,'bronze'),(.382,.024,.541,'gold'),(.621,.044,.062,'gilt')]:
        cyl((x,y+h,z),r,d,co,18,.007)
    path([(x,y+.585,z),(x,y+.799,z),(x,y+.876,z+.053),(x,y+.899,z+.172),(x,y+.826,z+.223)],.019,'gold')
    lathe((x,y+.588,z+.224),[(0,.274),(.049,.266),(.178,.166),(.216,.081),(.273,.051)],c,20)
    ring((x,y+.595,z+.224),.271,.018,'gilt',26)
    ball((x,y+.588,z+.23),(.214,.05,.202),'bulb')
    ball((x,y+.509,z+.23),.086,'bulb')
    rod((x+.213,y+.574,z+.227),(x+.213,y+.365,z+.227),.006,'gold',6)
    ball((x+.213,y+.349,z+.227),.018,'brass')
def desk(s):
    X=4.21*s;Z=3.25; width=3.24
    node('Claims' if s<0 else 'Bench',(X,0,Z))
    box((0,.492,0),(3.016,.833,1.188),'walnut',.026)
    for i in [-1,0,1]:
        frame(.927*i,.485,.608,.88,.684,'cedar','mahogany')
        for j in [-1,0,1]:
            kite(.927*i+.156*j,.484,.694,.062,.169-.041*abs(j),'bronze')
    for y,w,d,h,c in [(.067,3.106,1.27,.113,'shadow'),(.152,3.084,1.24,.043,'brass'),(.822,3.087,1.264,.065,'gold'),(.913,width,1.414,.143,'mahogany'),(.977,width-.049,1.391,.034,'oak')]:
        box((0,y,0),(w,h,d),c,.012)
    for z in [-.516,.526]:
        box((0,.996,z),(3.077,.006,.019),'brass')
    # bankers' blotting mat
    box((0,.998,.022),(1.799,.012,1.13),'spruce' if s>0 else 'wine',.004)
    for x in [-.839,.839]:box((x,1.006,0),(.017,.007,1.03),'brass')
    for z in [-.511,.511]:box((0,1.006,z),(1.69,.007,.017),'brass')
    shade(1.236*s,.993,-.297,'teal' if s>0 else 'wine')
    books(s*1.182,1.005,.367,4,.586)
    if s<0:
        books(1.134,1.003,-.184,3,.534)
        for i in range(7):envelope(.951+rand.uniform(-.16,.167),1.008+i*.011,.392+rand.uniform(-.076,.075),.1*i)
        # sealing wax, inkwell and quill
        cyl((-.691,1.047,-.219),.092,.093,'navy',10,.02)
        cyl((-.691,1.112,-.219),.06,.051,'gold',10)
        rod((-.691,1.121,-.219),(-.905,1.624,-.351),.014,'paper',7,.005)
        for s0 in [-1,1]:
            ball((-.826+.038*s0,1.466+.014*s0,-.321),(.057,.223,.016),'ivory' if s0>0 else 'linen',11,6,turn(.34,'Z'))
        cyl((-.731,1.034,.221),.093,.068,'gold',10)
        ball((-.731,1.148,.221),(.068,.129,.068),'mahogany')
        for j in range(3):envelope(-.071+.251*j,1.013+j*.012,.424,j*.062)
    else:
        # brass escapements, mainsprings and a watchmaker's screwdriver
        for x,z,r in [(-1.17,-.32,.228),(-.983,.074,.143),(-.74,.275,.11),(-1.335,.213,.081)]:
            ring((x,1.046,z),r,.026,'brass',22)
            for i in range(16):
                a=tau*i/16
                box((x+r*sin(a),1.046,z+r*cos(a)),(.032,.054,.077),'gold',R=turn(a))
                if i%4==0:rod((x,1.046,z),(x+r*sin(a),1.046,z+r*cos(a)),.016,'brass',7)
            cyl((x,1.041,z),.037,.067,'bronze',12)
        for i in range(2):
            a=V((.497+i*.169,1.046,-.372));b=V((.666+i*.094,1.046,.221))
            rod(a,b,.022,'chrome',8);rod(a,mix(a,b,.462),.051,'cedar' if i else 'red',10)
        envelope(.52,1.018,.399,-.347,'linen',1.132)
    trim(0,.494,.711,1.096,.466,'gold',.028)
    box((0,.494,.726),(1.066,.438,.034),'rib',.014)
def documents():
    # An embossed ledger with a hinged cover. The actual name is printed on its page in the renderer.
    node('Ledger',(-4.144,1.022,3.061))
    box((0,0,0),(.844,.03,.625),'leather',.011)
    box((0,.035,0),(.805,.068,.599),'linen',.013)
    for i in range(4):
        box((.399,.014*i+.011,0),(.015,.004,.598),'oak')
    for u in [-1,1]:
        box((u*.366,.074,0),(.008,.01,.537),'gold')
    node('LedgerLid',(-.409,.083,0),'Ledger')
    box((.41,0,0),(.849,.032,.634),'red',.013)
    for w in [-.243,.246]:box((.41,.018,w),(.745,.009,.011),'gilt')
    for dx in [.069,.756]:box((dx,.018,0),(.009,.009,.497),'gilt')
    ring((.413,.022,0),.154,.015,'gilt',28)
    for dx in [-.071,0,.071]:box((.413+dx,.024,0),(.031,.013,.182-.072*abs(dx)/.071),'gold')
    # Folding keepsake
    node('Portrait',(3.609,1.032,2.912))
    box((0,0,0),(.504,.05,.497),'bronze',.014)
    box((0,.03,0),(.47,.024,.467),'paper',.008)
    node('LocketLid',(0,.038,-.243),'Portrait')
    box((0,0,.243),(.513,.034,.51),'teal',.014)
    ring((0,.023,.243),.159,.017,'gold',32)
    for s in [-1,1]:
        box((.205*s,.024,.243),(.014,.009,.432),'gold')
        box((0,.024,.243+.21*s),(.423,.009,.012),'gold')
    # Portrait inside the lid, sculpted in relief
    discR=turn(pi,'X')
    box((0,-.028,.238),(.444,.022,.44),'linen')
    cyl((0,-.042,.259),.17,.011,'dusk',24,scale=(.91,1,1))
    ball((0,-.054,.267),(.089,.018,.108),'hair',14)
    ball((0,-.068,.247),(.073,.012,.079),'skin',14)
    ball((0,-.082,.303),(.084,.016,.037),'hair',14)
    for s in [-1,1]:
        ball((s*.029,-.084,.242),.009,'ink',7,4)
        ball((s*.076,-.082,.267),(.021,.013,.063),'hair',10,6)
    ball((0,-.067,.145),(.121,.019,.052),'jade',12)
    for x in [-.043,.043]:
        ring((x,-.091,.316),.041,.008,'gold',16)
    node('Receipt',(-4.514,1.023,3.618))
    box((0,0,0),(.47,.012,.227),'ivory')
def palm(x,z,sz):
    y=.55*sz
    lathe((x,0,z),[(0,.218*sz),(.104*sz,.241*sz),(.454*sz,.358*sz),(.49*sz,.37*sz),(.57*sz,.357*sz)],'teal',15)
    for h,r in [(y*.14,.244),(y*.82,.336),(y,.36)]:ring((x,h,z),r*sz,.025*sz,'gold',18,k=5)
    cyl((x,y+.021,z),.306*sz,.035,'shadow',16)
    for i in range(14):
        a=i*2.42; u=V((sin(a),0,cos(a))); w=V((cos(a),0,-sin(a)))
        h=rand.uniform(.66,1.54); r=.893-.37*(h-.5)
        org=V((x,y,z))+u*.057
        def center(f): return org+(u*(r*f*f)+V((0,h*(f+.25*sin(pi*f)),0)))*sz
        cs=['darkleaf','leaf','lightleaf','leaf'][i%4]
        pts=[center(k/7) for k in range(8)]
        path(pts,.011*sz,'leaf',5)
        for j in range(2,7):
            for s in [-1,1]:
                def edge(k):return center(k/7)+w*s*(.114*sz*sin((k-2)*pi/5))+V((0,-.016,0))
                poly([pts[j],pts[j+1],edge(j+1),edge(j)],cs,(0,1,0))
def bench(x,z,s):
    for dx in [-1.089,1.089]:
        for dz in [-.224,.224]:rod((x+dx,.009,z+dz),(x+dx,.513,z+dz),.051,'gold')
        rod((x+dx,.496,z-.251),(x+dx,1.227,z-.328),.047,'bronze')
        path([(x+dx,.435,z+.25),(x+dx,.749,z+.251),(x+dx,.799,z+.19),(x+dx,.796,z-.32)],.038,'gold')
    box((x,.459,z),(2.4,.18,.782),'wine',.053)
    for i in range(3):box((x,.665+.184*i,z-.303),(2.34,.161,.096),'mahogany',.019)
    for j in [-.61,0,.61]:ball((x+j,.523,z),(.04,.031,.041),'brass')
    # forgotten suitcase
    xx=x+.601*s
    box((xx,.84,z+.045),(.838,.574,.282),'suede',.047)
    for dx in [-.278,.278]:
        box((xx+dx,.84,z+.042),(.075,.586,.311),'leather',.011)
        box((xx+dx,.88,z+.208),(.09,.089,.029),'gold',.007)
    path([(xx-.108,1.124,z),(xx-.106,1.206,z),(xx+.106,1.206,z),(xx+.106,1.124,z)],.022,'bronze')
    box((xx,.851,z+.191),(.263,.151,.012),'linen',R=turn(.199,'Z'))

def interior():
    desk(1);desk(-1);documents()
    node('Plants')
    for x in [-1,1]:
        palm(6.151*x,-3.672,1.28);palm(6.49*x,4.62,1.077)
        palm(1.701*x,-4.02,.798)
        bench(x*4.03,-3.991,x)
    # queue posts next to central circle, leaving a clear path from the worktables
    node('Rope')
    for s in [-1,1]:
        pts=[(s*1.59,1,2.921),(s*.891,1,3.265),(s*.138,1,3.474)]
        for x,y,z in pts:
            cyl((x,.069,z),.155,.111,'bronze',16,.017)
            cyl((x,.525,z),.026,.845,'brass',12)
            for h in [.155,.875]:cyl((x,h,z),.05,.125,'gold',12,.013)
            ball((x,.996,z),.081,'gilt',12,7)
        for a,b in zip(pts,pts[1:]):
            path([mix(a,b,i/10)-V((0,.092+.217*sin(i*pi/10),0)) for i in range(11)],.031,'red',8)
