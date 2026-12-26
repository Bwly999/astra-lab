from hall import *

def transform_current(group,R):
    group.v=[tuple(R@V(v)) for v in group.v]; group.n=[tuple(R@V(v)) for v in group.n]
def sidewall(x,label):
    g=node(label,(x,0,.6))
    # Each wing has a high arched staff doorway to a short corridor
    for a,b in [(-5.86,-1.18),(1.18,5.86)]:
        box(((a+b)/2,H/2,-.11),(b-a,H,.21),'spruce')
    box((0,5.91,-.16),(2.4,5.84,.31),'sea')
    for side in [-1,1]:
        for u in [1.32,5.56]:pillar(side*u,.06)
        for i in range(4):
            t=(1.87+i*1.01)*side
            for j in range(5):
                y=.5+.51*j
                frame(t,y,.023,.982,.488,'walnut','mahogany' if (i+j)%2 else 'leather')
                box((t,y+.037,.119),(.34,.15,.032),'bronze')
                box((t,y+.037,.139),(.24,.091,.017),'linen')
                box((t,y-.091,.159),(.13,.047,.07),'gilt')
        box((side*3.396,2.9,.16),(4.18,.15,.43),'walnut',.018)
        box((side*3.396,2.98,.16),(4.18,.04,.46),'brass')
        # Deco ribbed light panes
        for j in range(3):
            a=side*(2.19+1.24*j)
            frame(a,4.82,.036,1.178,3.47,'rib','duck')
            for k in [-1,0,1]:
                w=a+.244*k
                box((w,4.97,.148),(.15,1.94-.518*abs(k),.049),'lightblue')
                kite(w,5.96-.259*abs(k),.156,.077,.204,'gold')
                kite(w,3.98+.259*abs(k),.156,.077,.204,'gold')
    for y,c,h in [(7.18,'rib',.15),(7.35,'gold',.051),(7.78,'darkbrass',.14),(8.14,'gilt',.072)]:
        box((0,y,.24),(11.76,h,.46),c)
    for s in [-1,1]:
        box((s*1.168,1.5,.15),(.16,3,.24),'gold',.018)
        box((s*1.10,1.5,-.19),(.12,3,.58),'walnut')
        box((s*1.2,1.5,-1.6),(.14,3,3),'rib')
    box((0,1.5,-3.04),(2.5,3,.17),'ink')
    box((0,.004,-1.5),(2.5,.03,3.1),'wood')
    box((0,2.99,.11),(2.49,.18,.32),'gold',.021)
    for i in range(-3,4):kite(i*.25,3.41,.17,.095,.164+.34*(1-abs(i)*.31),'gilt')
    for j in [-1,1]:
        for d in [.17,.36]:
            rod((j*d,.27,-2.93),(j*d,2.78,-2.93),.031,'lightblue')
    transform_current(g,turn(pi/2 if x<0 else -pi/2))
    for s in [-1,1]:
        g=node(label+('A' if s<0 else 'B'),(0,0,0),label)
        frame(s*.542,1.48,0,1.071,2.93,'walnut','duck')
        frame(s*.542,1.99,.069,.9,1.52,'brass','sea')
        kite(s*.542,1.99,.17,.176,.52,'gold')
        for a in [-1,1]: kite(s*.542+a*.221,1.99,.17,.026,.47,'brass')
        rod((s*.18,.81,.197),(s*.18,1.19,.197),.032,'sun')
        transform_current(g,turn(pi/2 if x<0 else -pi/2))
def frontwall():
    g=node('South',(0,0,FRONT))
    box((0,H/2,-.11),(15,H,.22),'sea')
    for i in [-1,1]:
        for x in [2.12,4.63,7.05]:pillar(i*x,0)
        for x in [3.33,5.84]:
            frame(i*x,2.18,0,1.92,3.95,'walnut','spruce')
            for u in [-.66,-.34,0,.34,.66]:
                height=1.84-.7*abs(u)
                box((i*x+u,2.16,.14),(.245,height,.05),'lightblue')
                kite(i*x+u,2.16+.55*height,.17,.12,.27,'gold')
                kite(i*x+u,2.16-.55*height,.17,.12,.27,'gold')
            box((i*x,.74,.13),(2.0,.12,.32),'gold')
        frame(.925*i,1.79,.065,1.81,3.55,'mahogany','walnut')
        frame(.925*i,2.27,.141,1.44,2.01,'bronze','sail')
        for u in [-.48,-.24,0,.24,.48]:
            box((.925*i+u,2.27,.248),(.053,1.81,.065),'rib')
        kite(.925*i,2.27,.296,.26,.6,'gilt')
        rod((.22*i,.83,.297),(.22*i,1.41,.297),.042,'gilt')
    for y,c in [(3.61,'walnut'),(3.7,'gold'),(5.61,'rib'),(5.81,'gold'),(7.78,'gold')]:
        box((0,y,.21),(15,.108,.338),c)
    XY((0,3.71,.29),1.824,.081,'gilt',34,7,0,pi)
    for i in range(1,12):
        a=i*pi/12
        rod((.31*cos(a),3.71+.31*sin(a),.22),(1.79*cos(a),3.71+1.79*sin(a),.22),.031,'brass')
    transform_current(g,turn(pi))
def lamp(x,y,z,chain=0):
    if chain:
        rod((x,y+.29,z),(x,y+chain,z),.021,'bronze')
    lathe((x,y,z),[(-.29,.12),(-.22,.212),(.16,.236),(.243,.126),(.28,.062)],'bulb',10)
    for h,r,d in [(-.235,.213,.031),(-.32,.108,.053),(.197,.238,.046),(.292,.096,.045)]:
        cyl((x,y+h,z),r,d,'brass',12)
    for j in range(6):
        a=j*tau/6
        rod((x+.201*cos(a),y-.246,z+.201*sin(a)),(x+.236*cos(a),y+.22,z+.236*sin(a)),.013,'gold')
    ball((x,y-.369,z),(.044,.09,.044),'gilt',8,5)
def lights():
    node('Pendant')
    for s in [-1,1]:
        for x,y,z in [(2.43,3.71,-4.21),(6.42,3.58,-4.2),(3.14,4.45,2.12),(6.47,4.48,3.77),(2.14,3.28,5.62)]:
            if z>5:node('SouthLamp')
            lamp(s*x,y,z,8.45-y)
            node('Pendant')
    node('Ceiling')
    box((0,H,.67),(15,.35,11.62),'night')
    for i in range(6):
        z=-4.87+i*2.159
        box((0,8.34,z),(15.02,.273,.29),'rib',.031)
        box((0,8.17,z),(15.02,.047,.21),'bronze')
        for s in [-1,1]:
            rod((7.28*s,6.26,z),(5.42*s,8.19,z),.071,'gold',8)
    for i in range(4):
        ring((0,8.055,0),1.61+.51*i,.039,'gold',52)
    for j in range(16):
        a=tau*j/16
        rod((1.61*cos(a),8.06,1.61*sin(a)),(3.21*cos(a),8.06,3.21*sin(a)),.023,'brass')
def city():
    node('Skyline')
    # The harbor is separate geometry beyond the windows, with real parallax.
    for k,z in enumerate([-36,-23,-14]):
        for i in range(-12,13):
            x=i*2.51+rand.random(); h=rand.uniform(1.1,8.7)-k*.91
            w=rand.uniform(1.6,2.5); co=['cloud','sail','deep'][k]
            box((x,h*.5-2,z),(w,h+4,1.92),co)
            if i%2:
                box((x,h+.23,z),(w*.72,.48,1.13),co)
                rod((x,h+.42,z),(x,h+rand.uniform(1.5,3.84),z),.042,co,6,.011)
            if i%3:
                for j in range(4):
                    for m in range(int(max(0,h*1.39))):
                        if rand.random()>.54: continue
                        x0=x+(j-1.5)*.405; y=h-.49-m*.624
                        c=rand.choice(['amber','honey','mist','mist'])
                        poly([(x0-.092,y-.133,z+.99),(x0+.092,y-.133,z+.99),(x0+.092,y+.133,z+.99),(x0-.092,y+.133,z+.99)],c,(0,0,1))
    # Two navigation towers and a distant suspension bridge
    for x in [-8.9,9.07]:
        z=-21.57
        rod((x,-1,z),(x,8.62,z),.92,'sail',8,.46)
        for y,r,h,c in [(8.68,.79,.22,'sail'),(9.15,.46,.787,'honey'),(9.57,.688,.073,'deep')]:
            cyl((x,y,z),r,h,c,8)
        rod((x,9.61,z),(x,11.29,z),.63,'sail',8,.039)
        ball((x,11.37,z),.095,'ruby')
    for z in [-20.01,-19.81]:
        path([((i-10)*.89,3+.058*(i-10)**2,z) for i in range(21)],.049,'sail')
    for i in range(21):rod(((i-10)*.89,2.81,-19.9),((i-10)*.89,3+.058*(i-10)**2,-19.9),.035,'deep')
    box((0,2.72,-19.91),(19,.24,.304),'sail')
    # enamel moon and hints of cirrus
    disc((-15,14,-41),2.6,.22,'iced',52)
    for i in range(34):
        x=rand.uniform(-32,32); y=rand.uniform(6,18)
        box((x,y,-40),(rand.uniform(1,9),rand.uniform(.035,.29),.19),'cloud')
def architecture():
    make_floor();make_back();sidewall(-W,'West');sidewall(W,'East');frontwall();lights();city()
