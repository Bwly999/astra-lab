"""The routing mechanism, terminals, and No. 7, a brass courier swallow."""
from hall import *

def emblem(x,y,z,r,co='gilt'):
    for s in [-1,1]:
        for i in range(3):
            pts=[(.05,-.29+i*.21),(.44,-.08+i*.21),(.94-i*.13,.56-.14*i),(.55-i*.08,.47-.17*i),(.17,.18-.16*i)]
            shape([(x+s*a*r,y+b*r) for a,b in pts],z,.012,co)
    kite(x,y,z+.024,.112*r,.48*r,co)
    ball((x,y+.31*r,z+.031),(.105*r,.105*r,.052*r),'sun',10,6)

def pedestal():
    node('Plinth')
    for h,r,d,c,b in [(.095,1.06,.17,'darkbrass',.025),(.196,.983,.055,'gilt',.014),(.272,.896,.16,'bronze',.036),(.366,.824,.062,'gold',.019),(.739,.774,.694,'duck',.013),(1.11,.818,.10,'bronze',.018),(1.196,.91,.09,'gilt',.022),(1.264,.852,.058,'navy',.009),(1.322,.814,.071,'brass',.012)]:
        cyl((0,h,0),r,d,c,48,b)
    for i in range(48):
        a=i*tau/48; x=.788*sin(a); z=.788*cos(a)
        if z>-.61 and (z<.611 or abs(x)>.38):
            rod((x,.39,z),(x,1.104,z),.019 if i%2 else .037,'gold' if not i%2 else 'rib',7)
            if i%2:ball((x,.74,z),(.026,.11,.026),'gilt',7,4)
        if i%2==0:ball((.92*sin(a),.176,.92*cos(a)),.032,'sun',7,4)
        if i%3==0:box((.826*sin(a),1.26,.826*cos(a)),(.061,.061,.067),'amber',R=turn(a))
    for y,r,c in [(.15,1.033,'gold'),(.452,.783,'gilt'),(1.03,.783,'gilt'),(1.175,.899,'sun'),(1.32,.824,'gilt')]:
        ring((0,y,0),r,.021,c,56)
    disc((0,.733,.782),.369,.089,'bronze',36,.014)
    disc((0,.733,.831),.318,.038,'wine',36)
    XY((0,.733,.862),.322,.021,'gilt',32)
    emblem(0,.74,.859,.314)
    for s in [-1,1]:star(s*.465,.744,.681,.086,'amber')
    # Glass tube, fluted canopy, supports, landing pad
    cyl((0,1.371,0),.721,.051,'navy',48,.013)
    for r in [.44,.53,.66]:ring((0,1.398,0),r,.011,'gilt',52)
    cyl((0,1.416,0),.408,.034,'vermilion',40,.012)
    for i in range(4):
        a=(i+.5)*tau/4; x=.775*sin(a);z=.775*cos(a)
        rod((x,1.343,z),(x,2.571,z),.034,'gold')
        for y in [1.39,2.48]:cyl((x,y,z),.065,.112,'brass',10,.014)
        ball((x,2.07,z),(.048,.12,.048),'sun',10,5)
    for y,r,h,c in [(2.524,.842,.078,'gilt'),(2.594,.89,.083,'bronze'),(2.651,.872,.039,'gilt'),(2.724,.761,.116,'rib'),(2.801,.708,.065,'gold'),(2.891,.61,.093,'gilt')]:
        lathe((0,y,0),[(-h/2,r),(h/2,r*.985)],c,48,caps=False)
        ring((0,y+h*.43,0),r-.018,.019,'sun' if c=='gilt' else 'gold',48,k=5)
    for i in range(24):
        a=i*tau/24
        rod((.827*sin(a),2.622,.827*cos(a)),(.61*sin(a),2.95,.61*cos(a)),.026,'gold',7,.014)
        ball((.775*sin(a),2.713,.775*cos(a)),.031,'amber',7,4)
    node('Vitrine',(0,0,0),'Plinth',True)
    lathe((0,0,0),[(1.362,.737),(2.509,.737),(2.90,.51),(3.732,.51)],'glass',56,caps=False)
    # route controller, on the north face
    node('Console')
    for p,size,c in [((0,.75,-.754),(1.136,.75,.175),'bronze'),((0,.755,-.848),(1.081,.69,.048),'navy')]:
        box(p,size,c,.021)
    for x in [-.495,.495]:
        for y in [.47,1.041]:disc((x,y,-.88),.029,.022,'sun',10)
    for x,y,r,c in [(-.164,.773,.275,'gold'),(-.164,.773,.244,'sea'),(.311,.76,.148,'gold'),(.311,.76,.125,'wine')]:
        disc((x,y,-.884 if c=='gold' else -.917),r,.049,c,32,.012)
    for i in range(13):
        a=pi*i/12
        rod((-.164+.184*cos(a),.773+.184*sin(a),-.948),(-.164+.214*cos(a),.773+.214*sin(a),-.948),.009,'linen',5)
    # positions of the three physical routes
    for x,y,c in [(-.421,.773,'ruby'),(-.164,1.03,'honey'),(.093,.773,'iced')]:
        disc((x,y,-.955),.034,.031,c,12)
    shape([(.311,.854),(.225,.698),(.397,.698)],-.954,.036,'sun')
    node('Arrow',(-.164,.773,-.962),'Console')
    shape([(-.039,.039),(-.038,.152),(0,.206),(.038,.152),(.039,.039)],0,.036,'sun')
    disc((0,0,0),.091,.048,'darkbrass')
    disc((0,0,-.028),.061,.025,'ink')
    node('Winder',(.311,.76,-.986),'Console')
    for s in [-1,1]:
        rod((.03*s,0,0),(.09*s,0,0),.022,'gold')
        ball((.087*s,0,0),.029,'sun',9,5)
    # Travelling side pull stays full-size as the tambour shutter rolls up.
    # The recessed cam must fit behind the closed shutter, including its axle.
    node('Grip',(.316,.746,-1.205),'Console')
    for x in [-.076,.076]:rod((x,0,0),(x,0,.063),.016,'gold',8)
    rod((-.099,0,0),(.099,0,0),.026,'gilt',10)
    for x in [-.092,.092]:ball((x,0,0),.032,'gold',10,6)
    node('Cover',(0,1.111,-1.116),'Console')
    box((0,-.357,0),(1.128,.707,.061),'darkbrass',.019)
    box((0,-.357,-.046),(1.025,.589,.039),'duck',.009)
    trim(0,-.357,-.076,.957,.535,'brass',.019)
    for x in [-.355,-.267,.267,.355]:
        box((x,-.364,-.081),(.018,.342,.015),'gilt')
    star(0,-.349,-.083,.159,'gilt')
    for i in range(7):box((0,-.113-.079*i,-.064),(.914,.006,.008),'navy')
    node('Cam',(4.312,1.102,2.672))
    # A visibly asymmetric crescent, not a generic key.
    XY((0,0,0),.091,.03,'switch',20,8,pi*.242,pi*1.516)
    XY((0,0,.006),.092,.012,'sun',20,6,pi*.242,pi*1.516)
    for s in [-1,1]:ball((.065,s*.061,0),.025,'sun',8,5)
    disc((-.036,0,0),.046,.058,'sapphire',14,.009)
    rod((-.033,0,-.061),(-.033,0,.072),.019,'gilt')
    node('CamTray',(4.312,1.018,2.672))
    box((0,0,0),(.402,.053,.312),'brass',.012)
    box((0,.034,0),(.373,.024,.283),'navy')

def pneumatic():
    node('Rails')
    y=3.854
    for sign in [-1,1]:
        x=4.92*sign
        # elbow follows the exact path used by the simulation
        pts=[(0,y,0),(x-sign*.82,y,0)]+[(sign*(4.1+.82*sin(pi*k/32)),y-.82+.82*cos(pi*k/32),0) for k in range(1,17)]+[(x,2.147,0)]
        for z in [-.505,.505]:
            path([(p[0],p[1],z) for p in pts],.021,'brass',7)
        for dy in [-.5,.5]:
            path([(0,y+dy,0),(4.1*sign,y+dy,0)]+[(sign*(4.1+(.82+dy)*sin(pi*k/32)),y-.82+(.82+dy)*cos(pi*k/32),0) for k in range(1,17)]+[(x+dy*sign,2.154,0)],.028,'gold',8)
        for i,(px,py,pz) in enumerate(pts[1:-1]):
            if i%4!=0:continue
            ring((px,py,pz),.511,.047,'gold',24,turn(-sign*(pi/2-i*pi/32),'Z'))
        for k in range(4):
            xx=sign*(.818+k*.855)
            for dx,d,c in [(0,.055,'bronze'),(-.052,.019,'gilt'),(.052,.019,'gilt')]:
                ring((xx+dx,y,0),.517,d,c,30,turn(pi/2,'Z'))
            for z in [-.52,.52]: ball((xx,y,z),.062,'honey' if k%2 else 'sun',10,6)
            if k in (1,3):
                for dz in [-.155,.155]:rod((xx,4.286,dz),(xx,8.56,dz),.021,'darkbrass')
                ball((xx,4.417,0),.075,'gilt',8,5)
            ring((x,2.336+k*.196,0),.521,.025,'bronze' if k%2 else 'gilt',26)
        for j in [0,1]:
            color=('scarlet' if sign<0 else 'turq')
            for s in [-1,1]:
                rod((sign*(2.116+.168*j),y+s*.098,.508),(sign*(2.224+.168*j),y,.518),.021,color)
    for i in range(5):
        z=-.66-i*.721
        XY((0,y,z),.513,.043,'gold',28)
        XY((0,y,z-.058),.516,.015,'sun',28)
    for x in [-.503,.503]:rod((x,y,-.382),(x,y,-3.637),.031,'brass')
    for yy in [y-.503,y+.503]:rod((0,yy,-.38),(0,yy,-3.67),.026,'gold')
    # Central junction
    for h,r in [(3,.526),(3.24,.544),(4.382,.578),(4.47,.496)]:
        ring((0,h,0),r,.043,'gilt',28)
    for dx in [-.51,.51]:
        for z in [-.5,.5]:
            rod((dx,3.324,z),(dx,4.37,z),.039,'bronze')
            for h in [3.321,4.389]:ball((dx,h,z),.072,'sun',9,6)
    for h in [3.32,4.37]:
        for z in [-.515,.515]:box((0,h,z),(1.14,.053,.067),'gold')
    cyl((0,4.533,0),.548,.147,'bronze',32,.031)
    cyl((0,4.642,0),.399,.136,'gold',36,.038)
    rod((0,4.713,0),(0,4.98,0),.304,'brass',18,.068)
    ball((0,5.072,0),.113,'honey')
    node('Tubes',(0,0,0),'Rails',True)
    for sign in [-1,1]:
        x=4.92*sign
        path([(.51*sign,y,0),(4.1*sign,y,0)]+[(sign*(4.1+.82*sin(pi*k/32)),y-.82+.82*cos(pi*k/32),0) for k in range(1,17)]+[(x,2.146,0)],.496,'glass',26)
    rod((0,y,-.482),(0,y,-3.687),.496,'glass',24,caps=False)
    box((0,y,0),(1.003,1.003,1.003),'glass')
    node('Flag',(0,3.854,.544),'Rails')
    disc((0,0,0),.299,.081,'rib',32)
    XY((0,0,.043),.271,.019,'brass')
    shape([(-.101,-.074),(.101,-.074),(0,.204)],.054,.014,'amber')
    for sign in [-1,1]: receiver(sign)

def receiver(s):
    x=s*4.92; k='Return' if s<0 else 'Archive'; c='red' if s<0 else 'teal'; edge='wine' if s<0 else 'spruce'
    node(k,(x,0,0))
    for y,h,w,d,co in [(.132,.239,1.878,1.55,'darkbrass'),(.293,.097,1.754,1.484,'gold'),(.625,.615,1.67,1.444,edge),(.965,.094,1.713,1.442,'gold'),(1.04,.081,1.626,1.418,'navy'),(2.214,.129,1.778,1.492,'gold'),(2.337,.132,1.646,1.343,edge)]:
        if y>2:
            for j in [-1,1]:
                box((0,y,j*.615),(w,h,.195),co,.018)
                box((j*.735,y,0),(.24,h,1.318),co,.018)
        else:box((0,y,0),(w,h,d),co,.027)
    for u in [-1,1]:
        box((.698*u,1.606,0),(.282,1.18,1.378),c,.027)
        box((.694*u,1.606,.694),(.074,1.09,.085),'gold',.016)
        kite(.696*u,1.603,.754,.079,.236,'sun')
    box((0,1.61,-.638),(1.186,1.217,.096),'ink')
    for u in [-1,1]:
        frame(.383*u,.63,.727,.715,.507,c,edge)
        box((.383*u,.657,.813),(.298,.16,.038),'gold')
        box((.383*u,.657,.837),(.242,.113,.019),'linen')
        box((.383*u,.513,.843),(.143,.047,.078),'brass')
    cyl((0,1.111,0),.533,.09,'bronze',32,.022)
    cyl((0,1.168,0),.427,.048,edge,32)
    ring((0,1.196,0),.39,.018,'gilt',28)
    ring((0,2.441,0),.523,.052,'gold',32)
    for u in [-1,1]:
        node(k+('A' if u<0 else 'B'),(u*.283,1.628,.607),k)
        frame(0,0,0,.558,1.119,'brass',c)
        for i in range(4):
            box((0,.229-i*.155,.091),(.337,.043,.042),edge)
            box((0,.241-i*.155,.118),(.342,.017,.019),'gilt')
        kite(0,-.356,.092,.071,.089,'gold')
    node(k+'Glass',(0,0,0),k,True)
    box((0,1.61,.536),(1.09,1.03,.021),'glass')
    node(k)
    disc((0,2.297,.729),.25,.062,edge,24)
    XY((0,2.297,.768),.224,.02,'gilt',26)
    if s<0:
        XY((0,2.298,.785),.123,.03,'amber',20,8,.212*pi,1.578*pi)
        star(.064,2.3,.79,.048,'sun')
    else:
        kite(0,2.3,.79,.113,.155,'iced')
        kite(0,2.3,.804,.057,.086,'teal')

def swallow():
    # Body pivot and wing pivots. At rest the wingspan is 1.24 m.
    node('Seven',(0,1.768,0))
    ball((0,0,0),(.168,.177,.282),'gilt',24,14,turn(-.20,'X'))
    ball((0,-.021,.087),(.143,.153,.218),'paper',20,12)
    ball((0,.135,.161),(.163,.153,.164),'gold',24,14)
    ball((0,.121,.19),(.155,.119,.15),'sun',20,12)
    ball((0,.19,.156),(.161,.106,.162),'teal',20,10)
    for s in [-1,1]:
        ball((s*.115,.161,.258),(.054,.06,.049),'bronze',14,8)
        ball((s*.121,.169,.268),(.045,.05,.046),'ink',14,8)
        ball((s*.135,.186,.303),.014,'bulb',8,5)
        ball((s*.114,.114,.257),(.039,.02,.029),'scarlet',10,6)
        for i in range(3):
            rod((s*.119,.206+i*.021,.121),(s*(.197-.014*i),.237+i*.033,-.005-.027*i),.034,'gold' if i%2 else 'gilt',8,.004)
        # forked tail
        for i in range(3):
            a=V((s*.037,-.045,-.154));b=V((s*(.189-.052*i),-.124+i*.017,-.391+.038*i))
            R=basis(b-a)
            ball((a+b)*.5,(.041,(b-a).length*.54,.024),'gold' if i==0 else ('teal' if i==1 else 'gilt'),12,7,R)
        rod((s*.087,-.134,.047),(s*.096,-.319,.014),.017,'bronze')
        for j in [-1,1]:rod((s*.096,-.319,.014),(s*.092+j*.044,-.329,.107),.011,'gold')
        ring((s*.096,-.262,.025),.024,.009,'ruby',10)
    rod((0,.138,.314),(0,.12,.45),.05,'bronze',6,.003)
    rod((0,.148,.316),(0,.122,.451),.041,'gilt',6,.002)
    XY((0,-.007,.298),.068,.013,'gold',24)
    disc((0,-.007,.302),.058,.021,'vermilion',20)
    kite(0,-.007,.318,.031,.05,'ruby')
    for s in [-1,1]:
        node('WingL' if s<0 else 'WingR',(.137*s,.04,-.03),'Seven')
        ball((s*.04,.015,0),(.083,.08,.112),'bronze',16,9)
        ball((s*.087,.023,0),(.051,.052,.061),'gilt',14,8)
        for i in range(6):
            u=i/5
            a=V((s*.039,.011,.035-u*.104)); b=V((s*(.47-.177*u),.196-.06*u,-.115-.17*u))
            q=b-a; R=basis(q)
            ball((a+b)/2,(.065,q.length*.544,.039),'sun' if i%2==0 else 'gold',14,8,R)
            ball((a+b)/2+V((0,.016,.006)),(.042,q.length*.467,.026),'teal' if i%2 else 'gilt',12,7,R)
            rod(a+V((0,.041,0)),b+V((0,.013,0)),.011,'sun',6,.004)
        rod((s*.023,.035,.076),(s*.461,.194,-.079),.031,'gilt',12,.013)
        for i in range(2):
            a=V((s*(.194+i*.043),.126+.018*i,.045-.022*i))
            b=V((s*(.132+i*.042),.086+.013*i,-.179-.035*i))
            rod(a,b,.019,'vermilion',9)
            ball(a,.022,'ruby',9,6)

def mechanics():
    pedestal();pneumatic();swallow()
