"""Route C. Lay out the directed layers, with explicit return destinations."""
from itertools import combinations
from analysis import Graph, pair
from surface import (Page, LEFT, WIDTH, RIGHT, INK, TEXT, SUB, DARK, MINT, HAIR,
                     SEA, RUST, PAPER, PLUM, GRAY, FOAM, PEACH, LILAC)


def partitions(layers, limit=4):
    """Allow a wrap only at a shared vertex that can carry the handoff."""
    n = len(layers)
    for rows in (1,2,3):
        for cuts in combinations([j for j in range(1,n-1) if len(layers[j])==1],rows-1):
            boundary=(0,)+cuts+(n-1,)
            spans=list(zip(boundary,boundary[1:]))
            if max(b-a+1 for a,b in spans)<=limit:
                yield spans


def node_spec(p, n, w, size, repeat=False, crowded=False):
    if repeat:
        key=p.label(p.tr("From ","承接 ")+n["id"],w-14,size,True,11)
        name=p.label(n["name"],w-14,size+1,True,size-1,True)
        return dict(key=key,name=name,h=key.h+name.h+23)
    inner=w-18
    key = p.label(n["id"],28,size,True,11)
    owner = p.label(n["owner"],inner-34,max(11.5,size-.5),True,11,True)
    name = p.label(n["name"],inner,size+2,True,size,True)
    detail = p.label(n["detail"],inner,size,False,None,True)
    head=max(owner.h,22)
    inline = (crowded and p.length(n["owner"],size-.5,True)*1.05+
              p.length(n["name"],size+1,True)*1.05+46<inner)
    if inline:
        ow=p.length(n["owner"],size-.5,True)*1.05+2
        name=p.label(n["name"],inner-ow-42,size+1,True,size)
        owner=p.label(n["owner"],ow,size-.5,True,11)
        head=max(head,name.h)
    h=head+(0 if inline else name.h+4)+detail.h+16
    return dict(key=key,name=name,owner=owner,detail=detail,head=head,inline=inline,h=h)


def draw_node(p,n,spec,x,y,w,h):
    gate=n["type"]=="gate"
    entry=n["type"] in ("start","end")
    bg,fg,accent,hint=(DARK,PAPER,MINT,"DFEFEE") if gate else (
        (FOAM,INK,SEA,SUB) if entry else (GRAY, INK, SEA, SUB))
    k=n["id"]+"."
    if "detail" not in spec:
        p.rect(x,y,w,h,PAPER,SEA,1.2)
        yy=y+(h-spec["h"]+15)/2
        p.put(spec["key"],x+7,yy,SEA,k+"id","center")
        p.put(spec["name"],x+7,yy+spec["key"].h+8,INK,k+"name","center")
        return
    p.rect(x,y,w,h,bg)
    extra=(h-spec["h"])/2
    yy=y+extra+6
    head=spec["head"]
    p.rect(x+9,yy+(head-22)/2,28,22,accent)
    p.put(spec["key"],x+9,yy,DARK if gate else PAPER,k+"id","center",head)
    p.put(spec["owner"],x+w-9-spec["owner"].w,yy,accent,k+"owner","right",head)
    if spec["inline"]:
        p.put(spec["name"],x+43,yy,fg,k+"name",span=head)
        yy+=head+4
    else:
        yy+=head+4
        yy+=p.put(spec["name"],x+9,yy,fg,k+"name")+4
    p.put(spec["detail"],x+9,yy,hint,k+"detail")


def segment(p, g, a, b, size, gap):
    repeat=bool(a)
    layers=g.layers
    if b<=a:
        return None
    lead=min(122,WIDTH/(b-a+1)-gap/2) if repeat else 0
    w=(WIDTH-(b-a)*gap-lead)/(b-a+1-int(repeat))
    if w<116:
        return None
    specs={}
    edges=[]
    height=0
    for i in range(a,b+1):
        group=layers[i]
        first=repeat and i==a
        total=0
        for j,v in enumerate(group):
            spec=node_spec(p,g.nodes[v],lead if first else w,size,first,len(group)>1)
            specs[v]=spec
            total=max(total,spec["h"])
        height=max(height,(total+8)*len(group)-8)
        if i==b:
            continue
        count=max(len(group),len(layers[i+1]))
        for v in group:
            for e in g.forward(v):
                when=p.label(e["when"],gap-10,size,True,max(11.5,size-1),True)
                tag=p.label(pair(e),gap-8,size-.5,True,11)
                height=max(height,(when.h+tag.h+24)*count-8)
                edges.append((e,when,tag))
    return dict(a=a,b=b,w=w,first=lead or w,gap=gap,h=height,specs=specs,edges=edges)


def draw_segment(p, g, plan, y, h):
    x=LEFT
    ports={}
    for i in range(plan["a"],plan["b"]+1):
        layer=g.layers[i]
        height=(h-8*(len(layer)-1))/len(layer)
        w=plan["first"] if i==plan["a"] else plan["w"]
        for j,v in enumerate(layer):
            yy=y+j*(height+8)
            draw_node(p,g.nodes[v],plan["specs"][v],x,yy,w,height)
            ports[v]=x,yy+height/2,w,len(layer)
        x+=w+plan["gap"]
    for e,when,tag in plan["edges"]:
        x0,y0,w0,n0=ports[e["from"]]
        x1,y1,w1,n1=ports[e["to"]]
        x0+=w0
        mid=y0 if n0>1 else y1
        line=mid+(when.h-tag.h)/2
        p.put(when,x0+5,line-when.h-6,INK,e["id"]+".when","center")
        p.line(x0,line,x1-8,line,SEA,1.6)
        p.poly([(x1-9,line-4),(x1-1,line),(x1-9,line+4)],SEA)
        p.put(tag,x0+4,line+4,SEA,e["id"]+".pair","center")


def loop_plan(p,g,s):
    if not g.returns:
        return [],0
    space=(WIDTH-84)/len(g.returns)
    records=[]
    for e in g.returns:
        t=g.nodes[e["to"]]
        w=space-100
        if w<100:
            return None,0
        msg=p.label(e["when"],w,s+1,True,max(s-1,11.5),True)
        dest=p.label(t["name"]+" · "+t["owner"],w,s,False,11.5,True)
        tag=p.label(pair(e),81,s+1,True,11)
        records.append((e,tag,msg,dest,space))
    return records,max(max(tag.h,msg.h+dest.h+1) for e,tag,msg,dest,space in records)+13


def draw_loops(p,g,records,h):
    if not records:
        return
    y=p.bottom-h
    p.rect(LEFT,y,WIDTH,h,PEACH)
    p.rect(LEFT,y,84,h,RUST)
    p.text(LEFT+3,y,78,p.tr("RETURN","返回路径"),12.5,PAPER,True,align="center",span=h)
    x=LEFT+84
    for i,(e,tag,msg,dest,w) in enumerate(records):
        if i:
            p.line(x,y+7,x,y+h-7,"CFAE9E",1)
        p.put(tag,x+4,y,RUST,e["id"]+".pair","center",h)
        top=y+(h-msg.h-dest.h-1)/2
        p.put(msg,x+89,top,RUST,e["id"]+".when")
        p.put(dest,x+89,top+msg.h+1,INK)
        p.items[-1]["refs"]=[e["to"]+".name",e["to"]+".owner"]
        x+=w


def simple(g):
    # In the straight-arrow layout every port must have an unambiguous lane.
    if len(g.layers)<2 or max(map(len,g.layers))>3:
        return False
    for i,layer in enumerate(g.layers[:-1]):
        if len(layer)>1 and len(g.layers[i+1])>1:
            return False
        for v in layer:
            dest=[e["to"] for e in g.forward(v)]
            if not dest or len(dest)!=len(set(dest)) or set(dest)!=set(g.layers[i+1]):
                return False
    return True


def plan_map(p,g,size):
    loops,h=loop_plan(p,g,size)
    if loops is None:
        return None
    room=p.room-(h+9 if loops else 0)
    candidates=[]
    cache={}
    for spans in partitions(g.layers):
        segments=[]
        for a,b in spans:
            if (a,b) not in cache:
                options=[segment(p,g,a,b,size,gap) for gap in (138,116,96,84,160)]
                possible=[t for t in options if t]
                if not possible:
                    break
                cache[a,b]=min(possible,key=lambda t:t["h"]+.06*abs(t["gap"]-122))
            segments.append(cache[a,b])
        if len(segments)!=len(spans):
            continue
        used=sum(t["h"] for t in segments)+13*(len(segments)-1)
        if used<=room:
            candidates.append((used+len(spans)*19,segments,room-used))
    if not candidates:
        return None
    _,segments,extra=min(candidates,key=lambda r:r[0])
    return segments,extra,loops,h


def diagram(c):
    g=Graph(c)
    if not simple(g):
        return None
    for size in (15,14.5,14,13.5,13,12.5,12,11.5):
        p=Page(c)
        p.frame(p.tr("Routes & owners","流转与责任人"),compact=size<13)
        plan=plan_map(p,g,size)
        if not plan:
            continue
        spans,extra,loops,h=plan
        y=p.top
        for j,layout in enumerate(spans):
            if j:
                p.line(LEFT,y-6.5,RIGHT,y-6.5,HAIR,1)
            total=layout["h"]+extra/len(spans)
            draw_segment(p,g,layout,y,total)
            y+=total+13
        draw_loops(p,g,loops,h)
        return [p]
    return None
