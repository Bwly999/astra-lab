"""Find source-supported like-for-like pairs; encode only comparable quantities."""
from dataclasses import dataclass
import itertools
import re

from analysis import CUES, cue, metric_order, priority
from surface import (Page, LEFT, WIDTH, RIGHT, INK, TEXT, SUB, HAIR, SEA, RUST,
                     PAPER, PLUM, GRAY, FOAM, PEACH, LILAC)

NUMBER = r"(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]+)?"
READING = re.compile(r"("+NUMBER+r")\s*([a-zA-Z\u4e00-\u9fff][a-zA-Z\u4e00-\u9fff/³²·]*)")
PROJECTED = ("forecast","estimate","model","range")
GAPS = ("pending","basis","suppressed","unknown")


@dataclass(frozen=True)
class Quantity:
    n: float
    unit: str
    delta: float | None


def quantity(m):
    value = READING.fullmatch(m["value"].strip())
    if not value or cue(m) in PROJECTED+GAPS:
        return None
    n = float(value[1].replace(",",""))
    comp = m["comparison"].strip()
    delta = None
    if "±" in comp:
        radius = READING.fullmatch(comp.removeprefix("±").strip())
        if not comp.startswith("±") or not radius or radius[2] != value[2]:
            return None
        delta = float(radius[1].replace(",",""))
        if delta <= 0 or delta > n:
            return None
    return Quantity(n,value[2],delta)


def shared(a, b):
    def tokens(s):
        return re.findall(r"[a-z0-9]+|[\u4e00-\u9fff]",s.lower())
    left,right = tokens(a),tokens(b)
    common=0
    for reverse in (False,True):
        if reverse:
            left,right = left[::-1],right[::-1]
        words=[]
        for x,y in zip(left,right):
            if x!=y:
                break
            words.append(x)
        useful = [w for w in words if w not in ("the","average","total","count","mean","number","per","rate")]
        common=max(common,len("".join(useful)))
    return common


def select(data):
    pairs=[]
    for a,b in itertools.combinations(metric_order(data),2):
        q,r = quantity(a), quantity(b)
        if q is None or r is None or q.unit!=r.unit or max(q.n,r.n)<=0:
            continue
        if (q.delta is None)!=(r.delta is None):
            continue
        strength=shared(a["name"],b["name"])
        if strength < 3 or min(priority(a),priority(b))>1:
            continue
        pairs.append((priority(a),-strength,a["name"],b["name"],a,b,q,r))
    if not pairs:
        return None
    _,_,_,_,a,b,q,r=min(pairs,key=lambda t:t[:4])
    return [(a,q),(b,r)]


def comparison(p, x, y, w, h, pair, size):
    unit = pair[0][1].unit
    intervals = pair[0][1].delta is not None
    p.rect(x,y,w,h,GRAY)
    p.rect(x,y,w,2,INK)
    caption = (p.tr("Values and ± intervals","数值与正负区间") if intervals else
               p.tr("Direct comparison","同口径对照"))
    p.text(x+12,y+4,323,caption,12.5,SUB,True,span=21)
    p.text(x+w-249,y+4,237,p.tr("From zero","从零起算")+"  ·  "+unit,12,SUB,True,align="right",span=21)
    top = y+25
    step = (h-26)/2
    high = max(q.n+(q.delta or 0.) for m,q in pair)
    chart = x+362
    extent = w-386
    for i,(m,q) in enumerate(pair):
        k=m["id"]+"."
        tone=RUST if priority(m)==0 else SEA
        row = top+i*step
        if i:
            p.line(x+12,row,x+w-12,row)
        name = p.label(m["name"],138,size+1,True,12.5)
        value = p.label(m["value"],94,size+2,True,13)
        comp = p.label(m["comparison"],91,size,True,12)
        note = p.label(m["note"],w-24,size-1)
        upper = max(name.h,value.h,comp.h)
        pad = (step-upper-note.h-2)/2
        if pad < 0:
            return False
        p.put(name,x+12,row+pad,INK,k+"name",span=upper)
        p.put(value,x+154,row+pad,tone,k+"value",span=upper)
        p.put(comp,x+259,row+pad,tone,k+"comparison",span=upper)
        p.put(note,x+12,row+pad+upper+2,SUB,k+"note")
        mid = row+pad+upper/2+1
        point = chart+q.n/high*extent
        p.line(chart,mid,chart+extent,mid,"B9C9D0",1.2)
        p.line(chart,mid-6,chart,mid+6,SUB,1)
        if intervals:
            dist = q.delta/high*extent
            p.line(point-dist,mid,point+dist,mid,tone,2.4)
            for tip in (point-dist,point+dist):
                p.line(tip,mid-5,tip,mid+5,tone,1.7)
            p.rect(point-4.5,mid-4.5,9,9,tone,kind="ellipse")
        elif point>chart:
            p.rect(chart,mid-4,point-chart,8,tone)
    return True


def highlight(p,m,x,y,w,h,size):
    key=m["id"]+"."
    tone,light=(RUST,PEACH) if priority(m)==0 else (SEA,FOAM)
    p.rect(x,y,w,h,light)
    p.rect(x,y,w,2,tone)
    attrs=[("name",size+2,True), ("value",size+11,True),
           ("comparison",size,True),("note",size-1,False)]
    content=[p.label(m[field],w-26,s,b,12 if field!="note" else None) for field,s,b in attrs]
    extra = (h-sum(t.h for t in content))/6
    if extra<1:
        return False
    cursor=y+extra*1.3
    for item,(field,s,b) in zip(content,attrs):
        p.put(item,x+13,cursor,INK if field=="name" else (SUB if field=="note" else tone),key+field)
        cursor+=item.h+extra*(1.5 if field=="comparison" else .85)
    return True


def category(m):
    if cue(m) in PROJECTED:
        return 0
    if cue(m) in GAPS:
        return 1
    return 2


def supporting(p,y,data,size):
    en = ["Ranges &\nestimates","Data limits","Context"]
    zh = ["范围与估算","数据限制","补充依据"]
    groups = [(idx,list(g)) for idx,g in itertools.groupby(sorted(data,key=category),category)]
    rows = []
    for idx,group in groups:
        for m in group:
            cells=[]
            for k,w,s,b in [("name",165,size,True),("value",103,size+1.5,True),
                            ("comparison",121,size,False),("note",366,size,False)]:
                cells.append(p.label(m[k],w,s,b, max(11.5,s-2) if k!="note" else None))
            rows.append((idx,m,cells,max(t.h for t in cells)+8))
    gap=(p.bottom-y-sum(r[-1] for r in rows))/len(rows)
    if gap<0:
        return False
    for idx,group in itertools.groupby(rows,key=lambda r:r[0]):
        part=list(group)
        h=sum(row[-1]+gap for row in part)
        fg,bg = [(PLUM,LILAC),(RUST,PEACH),(SUB,GRAY)][idx]
        header=p.label(p.tr(en[idx],zh[idx]),84,12.5,True,12,True)
        if header.h+2>h:
            return False
        p.rect(LEFT,y,95,h-1,bg)
        p.put(header,LEFT+6,y,fg,align="center",span=h)
        for idx,m,cells,rh in part:
            ht = rh+gap
            for dx,field,box in zip((106,280,396,525),("name","value","comparison","note"),cells):
                color=SUB if field=="note" else (fg if field=="value" and idx!=2 else INK)
                p.put(box,LEFT+dx,y,color,m["id"]+"."+field,span=ht)
            y+=ht
            p.line(LEFT+99,y,RIGHT,y)
    return True


def relational(c):
    ordered=metric_order(c["metrics"])
    duo=select(ordered)
    if not duo:
        return None
    rest=[m for m in ordered if all(m["id"]!=r["id"] for r,q in duo)]
    for s in (15,14.5,14,13.5,13,12.5):
        for ratio in (.41,.45,.38,.49,.54):
            p=Page(c)
            p.frame(p.tr("Evidence & limits","决策依据与口径"))
            h=p.room*ratio
            if not comparison(p,LEFT,p.top,592,h,duo,s):
                continue
            if not highlight(p,rest[0],LEFT+605,p.top,291,h,s):
                continue
            if supporting(p,p.top+h+10,rest[1:],s-.5):
                return [p]
    return None
