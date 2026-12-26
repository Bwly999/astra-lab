"""Route A: each decision record carries its own evidence or next steps."""
from reflow import reflow
from analysis import CUES, Graph, cue, cut_costs, metric_order, pair, priority, split_rows
from surface import (Page, LEFT, RIGHT, WIDTH, SEA, PEACH, FOAM, RUST,
                     SUB, INK, PAPER, GRAY, LILAC, PLUM)


def badge(m):
    typ = cue(m)
    if typ in ("pending","suppressed","unknown","basis"):
        return RUST, PEACH
    if typ in ("estimate","model","forecast","range","interval"):
        return PLUM, LILAC
    if typ in ("quote","scope","focus"):
        return SEA, FOAM
    return (RUST,PEACH) if typ=="alert" else (SUB,GRAY)


def measure_row(p, m, size):
    attrs = (("name",164,size+.25,True),("value",109,size+2,True),
             ("comparison",119,size,False),("note",356,size,False))
    content = [p.label(m[key], w, s, b, max(11.5,s-2) if key!="note" else None)
               for key,w,s,b in attrs]
    record = dict(m=m, content=content, flag=p.label(CUES[cue(m)][p.zh], 79, 12, True, 11))
    record["h"] = max(f.h for f in content+[record["flag"]])+10
    return record


def draw_measure(p, row, y, h):
    m = row["m"]
    color, light = badge(m)
    key = m["id"]+"."
    tone = (RUST, SEA, INK)[priority(m)]
    if priority(m)==0:
        p.rect(LEFT, y, WIDTH, h, "FFFAF5")
        p.rect(LEFT, y+2, 3, h-4, RUST)
    bubble = max(row["flag"].h+5,20)
    p.rect(LEFT+9, y+(h-bubble)/2, 81, bubble, light)
    p.put(row["flag"], LEFT+10, y, color, align="center", span=h)
    for pos, field, item in zip((102,276,396,530),("name","value","comparison","note"),row["content"]):
        p.put(item, LEFT+pos,y,tone if field=="value" else (SUB if field=="note" else INK), key+field, span=h)
    p.line(LEFT,y+h,RIGHT,y+h)


def step_row(p, g, v, size):
    n = g.nodes[v]
    owner_w = min(145,max(78,p.length(n["owner"],size,True)*1.05))
    name = p.label(n["name"], 400-owner_w, size+1.5, True, size)
    owner = p.label(n["owner"],owner_w,size,True, max(11,size-1))
    detail = p.label(n["detail"], 411, size, balance=True)
    first = max(name.h, owner.h)
    inbound = g.before(v)
    branches = None
    if len(inbound)>1:
        names = "   ·   ".join(pair(e) for e in inbound)
        branches = p.label(names, 411, max(11.5,size-1), True, 11.5)
    edges = []
    for e in g.outgoing[v]:
        dest = g.nodes[e["to"]]
        label = p.label(pair(e),75,size+.5,True,11.5)
        if g.back(e):
            label = p.label(p.tr("Return ","返回 ")+pair(e),75,size,True,11.5,True)
        line = [p.label(e["when"],162,size,True,max(11.5,size-1),True),
                label, p.label(dest["name"],160,size,False,11.5,True)]
        edges.append((e,line, max(x.h for x in line)+5))
    content_h=first+detail.h+1+(branches.h+2 if branches else 0)
    h = max(content_h+8, sum(x[2] for x in edges)+4)
    return dict(n=n, name=name, owner=owner, detail=detail, edges=edges, first=first,
                h=h, branches=branches, content_h=content_h)


def draw_step(p, g, row, y, h):
    n = row["n"]
    v = n["id"]
    k = v+"."
    gate = n["type"]=="gate"
    color = PLUM if gate else (SUB if n["type"]=="action" else SEA)
    if gate:
        p.rect(LEFT,y,WIDTH,h,"F8F6FC")
    p.rect(LEFT+5,y+h/2-14,32,28,color)
    p.text(LEFT+5,y,32,v,14,PAPER,True,k+"id","center",h,11)
    x = LEFT+47
    top = y+(h-row["content_h"])/2
    p.put(row["name"],x,top,INK,k+"name",span=row["first"])
    p.put(row["owner"],x+411-row["owner"].w,top,color,k+"owner","right",row["first"])
    p.put(row["detail"],x,top+row["first"]+1,SUB,k+"detail")
    if row["branches"]:
        p.put(row["branches"],x,top+row["first"]+row["detail"].h+3,SEA)
        p.items[-1]["refs"]=[e["id"]+".pair" for e in g.before(v)]
    p.line(LEFT+470,y+4,LEFT+470,y+h-4)
    pad = (h-sum(z for e,items,z in row["edges"]))/max(1,len(row["edges"]))
    cursor = y
    for i,(e, items, size) in enumerate(row["edges"]):
        height = size+pad
        color = RUST if g.back(e) else SEA
        if g.back(e):
            p.rect(LEFT+474,cursor+1,WIDTH-474,height-2,PEACH)
        if i:
            p.line(LEFT+475,cursor, RIGHT,cursor)
        p.put(items[0],LEFT+481,cursor,color,e["id"]+".when",span=height)
        p.put(items[1],LEFT+648,cursor,color,e["id"]+".pair","center",height)
        p.put(items[2],LEFT+731,cursor,INK,e["to"]+".name",span=height)
        if "".join(items[2].text.split()) != "".join(g.nodes[e["to"]]["name"].split()):
            p.items[-1]["refs"].append(e["to"]+".owner")
        cursor += height
    if not row["edges"]:
        p.text(LEFT+481,y,390,p.tr("End of path","路径结束"),13,SUB,True,span=h)
    p.line(LEFT,y+h,RIGHT,y+h)


def headings(p, graph):
    if graph:
        headers = [(8,270,"Step & instructions","操作与核对项"),
                   (310,149,"Owner","负责人"),(481,162,"When","满足条件"),
                   (648,75,"Route","流向"), (731,160,"Next step","下一步")]
    else:
        headers = [(10,80,"Basis","信息类型"),(102,164,"Measure","指标"),
                   (276,109,"Reading","数值或状态"),(396,119,"Reference","比较与口径"),
                   (530,356,"What to check","核对说明")]
    p.rect(LEFT,p.top,WIDTH,25,GRAY)
    for dx,w,en,zh in headers:
        align = "right" if en=="Owner" else ("center" if en in ("Route","Basis") else "left")
        p.text(LEFT+dx,p.top,w,p.tr(en,zh),12, SUB, True, align=align,span=25)
    p.line(LEFT,p.top+25,RIGHT,p.top+25, SUB,1)


def register(c, data=None, limit=3):
    graph = Graph(c) if c["kind"]=="process" else None
    if data is None:
        data = graph.order if graph else metric_order(c["metrics"],c)
    costs = cut_costs(data,graph)
    def setup(compact):
        p = Page(c)
        section = p.tr("Steps & handoffs","执行与交接") if graph else p.tr("Evidence","决策依据")
        return p.frame(section,compact)
    best = None
    for size in (15,14.5,14,13.5,13,12.5,12,11.5,11,10,9):
        compact = size < 13
        sample = setup(compact)
        rows = [step_row(sample,graph,d,size) if graph else measure_row(sample,d,size) for d in data]
        height = sample.room-25
        plan = split_rows([row["h"] for row in rows],height,limit,costs)
        if not plan:
            continue
        score = size - 3.1*(len(plan)-1) - (2 if size < 11.5 else 0)
        if not best or score>best[0]:
            best = (score,plan,rows,compact,size)
        if len(plan)==1:
            break
    if best is None or best[-1]<12 or len(best[1])>=3:
        minimum=9 if best is None else best[-1]+.5
        alternative=reflow(c,graph,data,limit,minimum)
        if alternative:
            return alternative
    if best is None:
        raise ValueError("The complete records cannot fit in three readable pages")
    score,plan,rows,compact,size = best
    pages = []
    for a,b in plan:
        p = setup(compact)
        pages.append(p)
        headings(p, graph)
        group = rows[a:b]
        slack = (p.room-25-sum(r["h"] for r in group))/len(group)
        y = p.top+25
        for r in group:
            h = r["h"]+slack
            if graph:
                # At cross-page exits show the destination owner locally,
                # only when the extra reference fits in the allocated row.
                remaining=h-sum(height for _,_,height in r["edges"])-4
                for i,(edge,line,ht) in enumerate(r["edges"]):
                    target=edge["to"]
                    if a<=graph.pos[target]<b:
                        continue
                    node=graph.nodes[target]
                    dest=p.label(node["name"]+" · "+node["owner"],160,line[2].size,False,11.5,True)
                    extra=max(0,dest.h+5-ht)
                    if extra<=remaining:
                        line[2]=dest
                        r["edges"][i]=(edge,line,ht+extra)
                        remaining-=extra
                draw_step(p,graph,r,y,h)
            else:
                draw_measure(p,r,y,h)
            y += h
    return pages
