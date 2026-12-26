"""Route B. First read about the decision itself, then the working detail."""
import re
from analysis import CUES, Graph, cue, metric_order, priority, pair, split_rows
from surface import (Page, LEFT, RIGHT, WIDTH, INK, SUB, SEA, RUST, HAIR,
                     PLUM, PAPER, DARK, FOAM, PEACH, LILAC, GRAY)


def affinity(c, m):
    """Prefer focal rows semantically close to the request. No new claims."""
    brief = (c["decision"]+" "+c["task"]).lower()
    words = re.findall(r"[a-z]{4,}|(?=([\u4e00-\u9fff]{2}))", "")
    def terms(s):
        return set(re.findall(r"[a-z]{4,}",s)) | set(re.findall(r"(?=([\u4e00-\u9fff]{2}))",s))
    common = (terms(m["name"].lower()) & terms(brief))-{"this","that","from","with","over","cost"}
    return (2-priority(m))*3+min(3,len(common))*2 + (cue(m) in ("quote","unknown","pending","suppressed","model","forecast"))


def focus_cards(p, metrics):
    n = len(metrics)
    gap = 18
    w = (WIDTH-gap*(n-1))/n
    y = p.top
    content = []
    for m in metrics:
        t = cue(m)
        tone = RUST if priority(m)==0 else (PLUM if t in ("model","forecast","estimate","range") else SEA)
        content.append((m,tone))
    for s in (1,.95,.9,.82,.75):
        rows = [[p.label(CUES[cue(m)][p.zh].upper(),w-30,13,True),
                 p.label(m["name"], w-30, 21*s, True, 16, True),
                 p.label(m["value"], w-30, 35*s, True, 20, True),
                 p.label(m["comparison"], w-30, 18*s, True, 14, True),
                 p.label(m["note"],w-30, max(13,16*s),False,None,True)]
                for m,_ in content]
        heights = [max(t.h for t in group) for group in zip(*rows)]
        if sum(heights)+56<=p.room:
            break
    padding = (p.room-sum(heights))/8
    for j, ((m, tone),cells) in enumerate(zip(content,rows)):
        x = LEFT + j*(gap+w)
        key = m["id"]+"."
        p.rect(x,y,w,p.room,GRAY)
        p.rect(x,y,w,4,tone)
        cursor = y + 6 + padding
        for i,(cell,field,clr) in enumerate(zip(cells,(None,"name","value","comparison","note"),
                                             (tone, INK, tone, INK, SUB))):
            p.put(cell, x+15, cursor, clr, key+field if field else None)
            cursor += heights[i]+padding*(1,1.1,.35,1.85,.6)[i]
            if i==3:
                p.line(x+15,cursor-padding,x+w-15,cursor-padding,HAIR,1)


def evidence(c):
    ordered = sorted(metric_order(c["metrics"]), key=lambda m:-affinity(c,m))
    count = min(3,len(ordered)-3)
    p = Page(c)
    p.frame(p.tr("Decision drivers","决策要点"))
    focus_cards(p,ordered[:count])
    rest = ordered[count:]
    guide = Page(c)
    guide.frame(guide.tr("Supporting evidence","其他证据"))
    for s in (16,15,14,13,12,11):
        content = []
        for m in rest:
            cells = [guide.label(m["name"], 230, s+1, True, s-1),
                     guide.label(CUES[cue(m)][p.zh],230,12,True),
                     guide.label(m["value"],169,s+3,True,14),
                     guide.label(m["comparison"],169,s,False,s-1),
                     guide.label(m["note"],447,s,False)]
            h = max(cells[0].h+cells[1].h+2,cells[2].h+cells[3].h+2,cells[4].h)+12
            content.append((m,cells,h))
        groups = split_rows([it[-1] for it in content],guide.room,2)
        if groups and len(groups)==1:
            break
    pages = [p]
    for a,b in groups:
        q = Page(c).frame(guide.tr("Supporting evidence","其他证据"))
        y = q.top
        gap = (q.room - sum(it[-1] for it in content[a:b]))/(b-a)
        for m,cells,h in content[a:b]:
            h += gap
            k = m["id"]+"."
            tone = PLUM if cue(m) in ("forecast","model","range","interval") else SEA
            ty = y+(h-cells[0].h-cells[1].h-2)/2
            q.put(cells[0],LEFT+8,ty,INK,k+"name")
            q.put(cells[1],LEFT+8,ty+cells[0].h+2,tone)
            ty = y+(h-cells[2].h-cells[3].h-2)/2
            q.rect(LEFT+251,y+1,182,h-2,GRAY)
            q.put(cells[2],LEFT+259,ty,tone,k+"value")
            q.put(cells[3],LEFT+259,ty+cells[2].h+2,INK,k+"comparison")
            q.put(cells[4],LEFT+445,y,SUB,k+"note",span=h)
            y += h
            q.line(LEFT,y,RIGHT,y)
        pages.append(q)
    return pages


def pivots(p, g):
    """A local view around each decision point: entrances, owner and exits."""
    nodes = [v for v in g.order if len(g.outgoing[v])>1 or g.nodes[v]["type"]=="gate"]
    nodes.sort(key=lambda v: (-int(any(g.back(e) for e in g.outgoing[v])),
                             -int(g.nodes[v]["type"]=="gate"),-len(g.outgoing[v]),g.pos[v]))
    if not nodes:
        nodes = g.order[:1]
    chosen = sorted(nodes[:3], key=g.pos.get)
    p.rect(LEFT,p.top,WIDTH,26,GRAY)
    for x,w,txt in [(LEFT+5,247,p.tr("Incoming conditions","进入条件")),
                    (LEFT+268,190,p.tr("Decision point","分支与关口")),
                    (LEFT+469,413,p.tr("Condition   /   route   /   next owner","流转条件、路径与下一责任人"))]:
        p.text(x,p.top,w,txt,13,SUB,True,span=26)
    for size in (16,15,14,13,12,11):
        rows=[]
        for v in chosen:
            before,after=[],[]
            for e in g.before(v):
                before.append((e,p.label(pair(e),70,size,True,11),
                               p.label(e["when"],168,size,False,12)))
            for e in g.outgoing[v]:
                n = g.nodes[e["to"]]
                after.append((e,p.label(pair(e),70,size,True,11),p.label(e["when"],163,size,True,12),
                              p.label(n["name"]+" · "+n["owner"],170,size,False,12)))
            n = g.nodes[v]
            center=[p.label(n["id"],38,size+1,True,12), p.label(n["name"],178,size+2,True,13),
                    p.label(n["owner"],138,size,True,12)]
            h = max(sum(max(t.h for t in r[1:])+10 for r in group) for group in (before,after))
            h = max(h,center[1].h+max(center[0].h,center[2].h)+19)
            rows.append((v,center,before,after,h))
        gap=(p.room-26-sum(r[-1] for r in rows))/len(rows)
        if gap>=0:
            break
    y = p.top+26
    for v,mid,before,after,h in rows:
        h += gap
        k = v+"."
        p.rect(LEFT+254,y+2,195,h-4,DARK)
        center=y+(h-mid[1].h-max(mid[0].h,mid[2].h)-5)/2
        p.put(mid[0],LEFT+264,center,"9FF1D9",k+"id")
        p.put(mid[2],LEFT+300,center,"9FF1D9",k+"owner")
        p.put(mid[1],LEFT+264,center+max(mid[0].h,mid[2].h)+5,PAPER,k+"name")
        if not before:
            p.text(LEFT+5,y,235,p.tr("Start","起点"),16,SEA,True,span=h)
        for j,group in enumerate((before,after)):
            if not group:
                continue
            space=(h-sum(max(t.h for t in row[1:]) for row in group))/len(group)
            cursor=y
            for row in group:
                e,direction,cond = row[:3]
                size=max(t.h for t in row[1:])+space
                tone=RUST if g.back(e) else SEA
                if g.back(e):
                    p.rect(LEFT+454,cursor+1,442,size-2,PEACH)
                p.put(direction,LEFT+(632 if j else 4),cursor,tone,e["id"]+".pair",span=size)
                p.put(cond,LEFT+(461 if j else 78),cursor,tone if j else INK,e["id"]+".when",span=size)
                if j:
                    p.put(row[3],LEFT+715,cursor,INK,span=size)
                cursor+=size
                if row is not group[-1]:
                    p.line(LEFT+(454 if j else 0),cursor,LEFT+(896 if j else 249),cursor)
        y += h
        p.line(LEFT,y,RIGHT,y)


def process(c):
    g = Graph(c)
    p = Page(c)
    p.frame(p.tr("Decision points","关键分支"))
    pivots(p,g)
    section = p.tr("Operating sequence","执行清单")
    q = Page(c).frame(section,compact=True)
    for size in (16,15,14,13,12,11.5,11):
        steps = []
        for v in g.order:
            n=g.nodes[v]
            cells = [q.label(n["name"],250,size+1,True,size-1),
                     q.label(n["owner"],128,size,True,size-1),
                     q.label(n["detail"],388,size,False),
                     *[q.label(pair(e)+"   "+e["when"],384,size-1,True,11) for e in g.outgoing[v]]]
            h = max(cells[0].h,cells[1].h)+sum(z.h+2 for z in cells[2:])+13
            steps.append((v,cells,h))
        parts=split_rows([r[-1] for r in steps],q.room,4)
        if parts and len(parts)<=2:
            break
    pages=[p]
    for i,(a,b) in enumerate(parts):
        if i%2 == 0:
            q = Page(c).frame(section,True)
            pages.append(q)
        x = LEFT+458*(i%2)
        y = q.top
        pad=(q.room-sum(t[-1] for t in steps[a:b]))/(b-a)
        for v, cells, h in steps[a:b]:
            h += pad
            k = v+"."
            tone = PLUM if g.nodes[v]["type"]=="gate" else SEA
            q.rect(x,y+6,32,25,tone)
            q.text(x,y+6,32,v,14,PAPER,True,k+"id","center",25,11)
            cursor=y+5+pad*.4
            q.put(cells[0],x+42,cursor,INK,k+"name")
            q.put(cells[1],x+303,cursor,tone,k+"owner","right")
            cursor+=max(cells[0].h,cells[1].h)+2
            q.put(cells[2],x+42,cursor,SUB,k+"detail")
            cursor+=cells[2].h+2
            for e,it in zip(g.outgoing[v],cells[3:]):
                q.put(it,x+42,cursor,RUST if g.back(e) else SEA)
                q.items[-1]["refs"]=[e["id"]+".when",e["id"]+".pair"]
                cursor+=it.h+2
            y+=h
            q.line(x,y,x+432,y)
    return pages
