"""A two-lane guide for a clean fork and rejoin.

The form is chosen from the edges, not a presumed order, role, or ID.
The agenda never implies an exclusive choice or simultaneous execution.
"""
from graph import Rail, direction
from layout import Frame, INK, SLATE, TEAL, TINT, NAVY, BLUE, PALE, LINE, WHITE


def lanes(g):
    """A pair of complete unambiguous paths between two shared stages."""
    if g.back or any(len(level)>2 for level in g.layers):
        return None
    twins = [j for j, group in enumerate(g.layers) if len(group)==2]
    if not twins or twins[0]==0 or twins[-1]==len(g.layers)-1:
        return None
    if twins[-1]-twins[0]+1 != len(twins):
        return None
    left, right = twins[0], twins[-1]+1
    pre = [level[0] for level in g.layers[:left]]
    post = [level[0] for level in g.layers[right:]]
    tracks = [[level[z] for level in g.layers[left:right]] for z in range(2)]
    expected = []
    for part in (pre, post, *[[pre[-1], *t, post[0]] for t in tracks]):
        expected.extend(zip(part, part[1:]))
    if sorted(expected) != sorted((e["from"],e["to"]) for e in g.edges):
        return None
    return pre, tracks, post


class Fork:
    def __init__(self, d, g, groups, f, size):
        self.f, self.g, self.s = f, g, size
        self.pre, self.tracks, self.post = groups
        self.rail = Rail(d, g, g.ids, diagram=False)
        self.links = {(e["from"], e["to"]):e for e in g.edges}
        self.head = 23.
        self.left = self.rail.rx*2+22
        self.half = (f.w-18)/2
        self.hs = max(11.5,size-2)
        self.steps = {}
        self.transitions = {}
        # Keep the columns of the common steps aligned across the fork.
        shared = self.pre+self.post
        self.name_w = min(215, max(151,max(d.width(g.nodes[k]["name"],size+1.25,True)
                                         for k in shared)+9))
        self.owner_w = min(162, max(114,max(d.width(g.nodes[k]["owner"],size,True)
                                           for k in shared)+10))
        self.next_x = self.left+self.name_w+self.owner_w+36
        self.content_h = 0.
        for k in shared:
            n = g.nodes[k]
            name = d.fit(n["name"],self.name_w,size+1.25,size,True)
            owner = d.fit(n["owner"],self.owner_w,size,size-1,True)
            detail = d.block(n["detail"],f.w-self.next_x-8,size)
            h = max(name.h,owner.h,detail.h, self.rail.ry*2)+11
            self.steps[k] = (name, owner, detail, h)
            self.content_h += h
        for group in (self.pre, self.post):
            for a,b in zip(group, group[1:]):
                e = self.links[a,b]
                mark = d.block(direction(e),d.width(direction(e),size-.5,True)+1,size-.5,True)
                when = d.block(e["when"], f.w-self.left-mark.width-32, size-.5, True)
                h = max(mark.h,when.h)+8
                self.transitions[a,b] = (mark,when,h)
                self.content_h += h
        self.panels = []
        for k in range(len(self.tracks[0])+1):
            # Each band describes the transition down to the next row.
            pairs, steps = [], []
            for path in self.tracks:
                keys = [self.pre[-1], *path, self.post[0]]
                e = self.links[keys[k],keys[k+1]]
                mark = d.block(direction(e), d.width(direction(e),size,True)+2,size,True)
                target_size = size+3.25 if not k else size
                when = d.fit(e["when"], self.half-mark.width-44,target_size,size-.5,True)
                pairs.append((mark,when,e))
                if k+1 < len(keys)-1:
                    key = keys[k+1]
                    n = g.nodes[key]
                    inner = self.half-self.left-13
                    owner_w = min(inner*.46,d.width(n["owner"],size,True)+4)
                    owner = d.fit(n["owner"],owner_w,size,size-1,True)
                    name = d.fit(n["name"],inner-owner_w-11,size+2.,size,True)
                    note = d.block(n["detail"],inner,size)
                    steps.append((name,owner,note,key))
            h1 = max(max(p[0].h,p[1].h) for p in pairs)+(13 if k==0 else 10)
            h2 = 0
            if steps:
                h2 = max(max(p[0].h,p[1].h)+p[2].h+19 for p in steps)
            self.panels.append((pairs,steps,h1,h2))
            self.content_h += h1+h2
        self.h = self.head+self.content_h+39

    def chain(self, d, group, y, extra):
        x, w = self.f.x, self.f.w
        for j, key in enumerate(group):
            name, owner, detail, h = self.steps[key]
            h += extra
            cy = y+h/2
            self.rail.badge(d, x+self.left*.5, cy, key)
            d.center_y(x+self.left,cy,name,INK,key+".name")
            d.center_y(x+self.left+self.name_w+18,cy,owner,TEAL,key+".owner")
            d.center_y(x+self.next_x,cy,detail,SLATE,key+".detail")
            y += h
            if j < len(group)-1:
                after = group[j+1]
                mark,when,h = self.transitions[key,after]
                e = self.links[key,after]
                d.rect(x+self.left-8,y,w-self.left+8,h,PALE)
                d.arrow([(x+self.left/2, y-2),(x+self.left/2,y+h+2)],TEAL,1.8,5.5)
                d.center_y(x+self.left,y+h/2,mark,TEAL,e["id"]+".pair")
                d.center_y(x+self.left+mark.width+15,y+h/2,when,INK,e["id"]+".when")
                y += h
        return y

    def draw(self, d, page, total):
        f, s = self.f,self.s
        x,w = f.x,f.w
        f.draw(d.tr("Routes & responsibilities", "路径与分工"),page,total)
        slack = max(0, f.h-self.h)
        extra = slack/(len(self.pre)+len(self.post)+len(self.tracks[0])*2)
        y = f.start
        d.rect(x,y,w,self.head,PALE)
        for at, width, label in ((self.left,self.name_w,d.tr("Step","步骤")),
                                 (self.left+self.name_w+18,self.owner_w,d.tr("Owner","负责人")),
                                 (self.next_x,w-self.next_x,d.tr("Instructions","操作要点"))):
            d.text(x+at,y+self.head/2,width,label,self.hs,SLATE,True)
        y = self.chain(d,self.pre,y+self.head,extra)
        mid = x+w/2
        centers = (x+self.half/2,x+w-self.half/2)
        d.line(mid,y,mid,y+7,"507985",1.4)
        d.line(centers[0],y+7,centers[1],y+7,"507985",1.4)
        for cx in centers:
            d.arrow([(cx,y+7),(cx,y+19)],"507985",1.4,5.5)
        y += 20
        for j, (pairs,steps,h1,h2) in enumerate(self.panels):
            if steps:
                h2 += extra*2
            for idx, (mark,when,e) in enumerate(pairs):
                a = x+idx*(self.half+18)
                ink,bg = (TEAL, "DCEFEA") if idx==0 else (BLUE, "E1EDF5")
                d.rect(a,y,self.half,h1,ink if not j else bg)
                cy = y+h1/2
                d.center_y(a+13,cy,when, WHITE if not j else INK,e["id"]+".when")
                d.center_y(a+self.half-mark.width-13,cy,mark,
                           WHITE if not j else ink,e["id"]+".pair","right")
                d.line(a+self.half-mark.width-22,y+7,a+self.half-mark.width-22,
                       y+h1-7,"8BB6B7" if not j else "94B4BB")
                if steps:
                    name,owner,detail,key = steps[idx]
                    d.rect(a,y+h1,self.half,h2,"F2F8F6" if idx==0 else "F2F6FA")
                    title_h = max(name.h,owner.h)
                    ty = y+h1+(h2-title_h-detail.h-5)/2
                    self.rail.badge(d,a+self.left/2,ty+title_h/2,key)
                    d.center_y(a+self.left,ty+title_h/2,name,INK,key+".name")
                    d.center_y(a+self.half-owner.width-13,ty+title_h/2,
                               owner,ink,key+".owner","right")
                    d.put(a+self.left,ty+title_h+5,detail,SLATE,key+".detail")
            y += h1+h2
        for cx in centers:
            d.line(cx,y,cx,y+7,"507985",1.4)
        d.line(centers[0],y+7,centers[1],y+7,"507985",1.4)
        d.arrow([(mid,y+7),(mid,y+18)],"507985",1.4,5.5)
        self.chain(d, self.post, y+19,extra)


def fork_plan(d, g, frames):
    groups = lanes(g)
    if groups is None:
        return None
    for f in frames[:2]:
        for size in (15.,14.5,14.,13.5):
            plan = Fork(d,g,groups,f,size)
            if plan.h <= f.h:
                return plan
    return None
