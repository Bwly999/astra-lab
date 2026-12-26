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
    head=max(owner.h,22 if size>13 else 19)
    inline = ((crowded or size<=13) and p.length(n["owner"],size-.5,True)*1.05+
              p.length(n["name"],size+1,True)*1.05+46<inner)
    if inline:
        ow=p.length(n["owner"],size-.5,True)*1.05+2
        name=p.label(n["name"],inner-ow-42,size+1,True,size)
        owner=p.label(n["owner"],ow,size-.5,True,11)
        head=max(head,name.h)
    h=head+(0 if inline else name.h+4)+detail.h+(16 if size>13 else 10)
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
    yy=y+extra+(6 if spec["detail"].size>13 else 3)
    head=spec["head"]
    mark=min(22,head)
    p.rect(x+9,yy+(head-mark)/2,28,mark,accent)
    p.put(spec["key"],x+9,yy,DARK if gate else PAPER,k+"id","center",head)
    p.put(spec["owner"],x+w-9-spec["owner"].w,yy,accent,k+"owner","right",head)
    if spec["inline"]:
        p.put(spec["name"],x+43,yy,fg,k+"name",span=head)
        yy+=head+4
    else:
        yy+=head+4
        yy+=p.put(spec["name"],x+9,yy,fg,k+"name")+4
    p.put(spec["detail"],x+9,yy,hint,k+"detail")


def segment(p, g, a, b, size, gap, bonus=0, repeat=None):
    repeat=bool(a) if repeat is None else repeat
    layers=g.layers
    if b<=a:
        return None
    lead=min(122,WIDTH/(b-a+1)-gap/2) if repeat else 0
    weights=[1+bonus*(len(layers[i])-1) for i in range(a+int(repeat),b+1)]
    unit=(WIDTH-(b-a)*gap-lead)/sum(weights)
    widths=([lead] if repeat else [])+[unit*z for z in weights]
    if min(widths)<113:
        return None
    specs={}
    edges=[]
    height=0
    for i in range(a,b+1):
        group=layers[i]
        w=widths[i-a]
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
            for e in g.links[v]:
                when=p.label(e["when"],gap-10,size,True,max(11.5,size-1),True)
                tag=p.label(pair(e),gap-8,size-.5,True,11)
                height=max(height,(when.h+tag.h+20)*count-8)
                edges.append((e,when,tag))
    return dict(a=a,b=b,widths=widths,gap=gap,h=height,specs=specs,edges=edges)


def draw_segment(p, g, plan, y, h):
    x=LEFT
    ports={}
    for i in range(plan["a"],plan["b"]+1):
        layer=g.layers[i]
        height=(h-8*(len(layer)-1))/len(layer)
        w=plan["widths"][i-plan["a"]]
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
    if not g.extras:
        return [],0
    space=(WIDTH-84)/len(g.extras)
    records=[]
    for e in g.extras:
        t=g.nodes[e["to"]]
        w=space-100
        if w<100:
            return None,0
        msg=p.label(e["when"],w,s+1,True,max(s-1,11.5),True)
        dest=p.label(t["name"]+" · "+t["owner"],w,s,False,11.5,True)
        tag=p.label(pair(e),81,s+1,True,11)
        records.append((e,tag,msg,dest,space))
    if len(records)==1:
        e,tag,msg,dest,space=records[0]
        if p.length(msg.text,s+1,True)<305 and p.length(dest.text,s)<380:
            return records,max(msg.h,dest.h,tag.h)+13
    return records,max(max(tag.h,msg.h+dest.h+1) for e,tag,msg,dest,space in records)+13


def draw_loops(p,g,records,h):
    if not records:
        return
    y=p.bottom-h
    all_back=all(g.back(e) for e,*_ in records)
    caption=p.tr("RETURN","返回路径") if all_back else p.tr("OTHER LINKS","其他流转")
    p.rect(LEFT,y,84,h,RUST if all_back else DARK)
    p.text(LEFT+3,y,78,caption,12.5,PAPER,True,align="center",span=h,floor=11)
    x=LEFT+84
    for i,(e,tag,msg,dest,w) in enumerate(records):
        ink,fill=(RUST,PEACH) if g.back(e) else (SEA,FOAM)
        p.rect(x,y,w,h,fill)
        if i:
            p.line(x,y+7,x,y+h-7,HAIR,1)
        p.put(tag,x+4,y,ink,e["id"]+".pair","center",h)
        if h < msg.h+dest.h+3:
            p.text(x+95,y,323,msg.text,msg.size,ink,True,e["id"]+".when",span=h)
            p.text(x+420,y,392,dest.text,dest.size,INK,span=h,floor=11.5)
        else:
            top=y+(h-msg.h-dest.h-1)/2
            p.put(msg,x+89,top,ink,e["id"]+".when")
            p.put(dest,x+89,top+msg.h+1,INK)
        p.items[-1]["refs"]=[e["to"]+".name",e["to"]+".owner"]
        x+=w


def simple(g):
    """Validate straight lanes before drawing anything. No ambiguous crossings.

    Order a sequence of parallel actions by edge matching. A direct bypass
    that skips a layer goes into a separately labelled, condition-bearing row.
    """
    if len(g.layers)<2 or max(map(len,g.layers))>3:
        return False
    g.links={}
    g.extras=[]
    for v in g.order:
        g.links[v]=[]
        for edge in g.outgoing[v]:
            if not g.back(edge) and g.layer[edge["to"]]==g.layer[v]+1:
                g.links[v].append(edge)
            else:
                g.extras.append(edge)
    for i in range(len(g.layers)-1):
        group=g.layers[i]
        following=g.layers[i+1]
        if len(group)>1 and len(following)>1:
            if len(group)!=len(following) or any(len(g.links[v])!=1 for v in group):
                return False
            order=[g.links[v][0]["to"] for v in group]
            if set(order)!=set(following):
                return False
            g.layers[i+1]=order
        else:
            for v in group:
                dest=[e["to"] for e in g.links[v]]
                if len(dest)!=len(following) or set(dest)!=set(following):
                    return False
    return True


def layout_cost(option):
    # Prefer legible, unbroken names and conditions when heights are close.
    wraps=sum(t["name"].text.count("\n") for t in option["specs"].values())
    labels=sum(when.text.count("\n") for _,when,_ in option["edges"])
    return option["h"]+.055*abs(option["gap"]-122)+2*wraps+2*labels


def layout_options(p,g,a,b,size,repeat):
    has_branch = any(len(g.layers[i])>1 for i in range(a,b+1))
    factors = (0,.42,.87,1.25) if has_branch else (0,)
    return [segment(p,g,a,b,size,gap,extra,repeat)
            for gap in (138,116,104,96,84,160) for extra in factors]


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
                options = layout_options(p,g,a,b,size,bool(a))
                possible=[t for t in options if t]
                if not possible:
                    break
                cache[a,b]=min(possible,key=lambda t:layout_cost(t))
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


def entry_row(p, g, size):
    """Keep a preparatory singleton out of the tall fork/join columns."""
    if len(g.layers)!=4 or [len(layer) for layer in g.layers[:2]]!=[1,1]:
        return False
    if len(g.layers[2])<2 or len(g.layers[-1])!=1:
        return False
    v=g.layers[0][0]
    n=g.nodes[v]
    e=g.links[v][0]
    loops,loop_h=loop_plan(p,g,size)
    if loops is None:
        return False
    labels=[p.label(n["name"],223,size+2,True,size,True),
            p.label(n["owner"],223,size,True,size-1),
            p.label(n["detail"],320,size,False,None,True),
            p.label(e["when"],174,size,True,size-1,True),
            p.label(pair(e),75,size,True,11)]
    name,owner,detail,when,direction=labels
    row_h=max(name.h+owner.h+4,detail.h,when.h,direction.h)+22
    available=p.room-row_h-12-(loop_h+9 if loop_h else 0)
    plans=[plan for plan in layout_options(p,g,1,3,size,False)
           if plan and plan["h"]<=available and min(plan["widths"])>=161]
    if not plans:
        return False
    plan=min(plans,key=lambda t:layout_cost(t)+sum((w-220)**2 for w in t["widths"])*.006)
    k=v+"."
    t=p.top
    p.rect(LEFT,t,WIDTH,row_h,FOAM)
    p.rect(LEFT+12,t+row_h/2-13,32,26,SEA)
    p.text(LEFT+12,t,32,v,size,PAPER,True,k+"id","center",row_h,11)
    y=t+(row_h-name.h-owner.h-3)/2
    p.put(name,LEFT+56,y,INK,k+"name")
    p.put(owner,LEFT+56,y+name.h+3,SEA,k+"owner")
    p.put(detail,LEFT+287,t,SUB,k+"detail",span=row_h)
    p.line(LEFT+620,t+11,LEFT+620,t+row_h-11,"A2CAC4",1)
    p.put(when,LEFT+630,t,INK,e["id"]+".when","center",row_h)
    p.put(direction,LEFT+810,t,SEA,e["id"]+".pair","center",row_h)
    draw_segment(p,g,plan,t+row_h+12,available)
    draw_loops(p,g,loops,loop_h)
    return True


def diagram(c):
    g=Graph(c)
    if not simple(g):
        return None
    for size in (15,14.5,14,13.5,13,12.5,12,11.5):
        p=Page(c)
        p.frame(p.tr("Routes & owners","流转与责任人"),compact=size<13)
        if entry_row(p,g,size):
            return [p]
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
