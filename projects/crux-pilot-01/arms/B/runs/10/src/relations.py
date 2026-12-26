"""Find source-supported like-for-like pairs; encode only comparable quantities."""
from dataclasses import dataclass
import math
from itertools import combinations
import re

from analysis import CUES, GAPS, PROJECTED, cue, metric_order, priority, relevance
from surface import (Page, LEFT, WIDTH, RIGHT, INK, TEXT, SUB, HAIR, SEA, RUST,
                     PAPER, PLUM, GRAY, FOAM, PEACH, LILAC)

NUMBER = r"(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]+)?"
READING = re.compile(r"("+NUMBER+r")\s*([a-zA-Z\u4e00-\u9fff][a-zA-Z\u4e00-\u9fff/³²·]*)")



@dataclass(frozen=True)
class Quantity:
    n: float
    unit: str
    delta: float | None


def quantity(m):
    value = READING.fullmatch(m["value"].strip())
    if not value or cue(m) in PROJECTED+GAPS+("quote","scope"):
        return None
    # Never infer scale from an arbitrary word following a number.
    unit = r"(?:m?s|secs?|seconds?|mins?|minutes?|h|hrs?|hours?|days?|weeks?|km|m|cm|mm|kg|g|t|m³|[kMG]?L|[kMG]?Wh?|units?|items?|cases?|calls?|trips?|trucks?|people|visits?|orders?|次|件|台|单|箱|辆|例|人|个|份|宗|笔|起|分钟|小时|秒|天|日|周|吨|千克|米|公里|千瓦时|升|毫升|立方米)(?:/(?:s|d|h|day|hr|min|日|天|小时))?"
    if not re.fullmatch(unit,value[2]):
        return None
    n = float(value[1].replace(",",""))
    if not math.isfinite(n):
        return None
    comp = m["comparison"].strip()
    delta = None
    if "±" in comp:
        radius = READING.fullmatch(comp.removeprefix("±").strip())
        if not comp.startswith("±") or not radius or radius[2] != value[2]:
            return None
        delta = float(radius[1].replace(",",""))
        if not math.isfinite(n+delta) or delta <= 0 or delta > n:
            return None
    return Quantity(n,value[2],delta)


def shared(a, b):
    def tokens(s):
        return re.findall(r"[a-z0-9]+|[\u4e00-\u9fff]",s.lower())
    left,right = tokens(a),tokens(b)
    if left==right:
        return 0
    stats = r"\b(?:median|average|mean|p[0-9]+|total|maximum|minimum|daily|weekly|monthly|annual|target|planned|peak)\b|均值|平均|峰值|中位|预计|计划|目标|累计|合计|每月|每年"
    if set(re.findall(stats,a.lower()))!=set(re.findall(stats,b.lower())):
        return 0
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
        if len(words)*2>=min(len(left),len(right)) and len(words)+2>=max(len(left),len(right)):
            common=max(common,len("".join(useful)))
    return common


def select(data):
    pairs=[]
    for a,b in combinations(data,2):
        q,r = quantity(a), quantity(b)
        if q is None or r is None or q.unit!=r.unit or max(q.n,r.n)<=0:
            continue
        if (q.delta is None)!=(r.delta is None):
            continue
        strength=shared(a["name"],b["name"])
        if strength < 3 or min(priority(a),priority(b))>1 or priority(a)>priority(data[0]):
            continue
        upper = max(q.n+(q.delta or 0),r.n+(r.delta or 0))
        if any(0<v.n<upper*.009 or (v.delta and v.delta<upper*.025) for v in (q,r)):
            continue
        pairs.append((priority(a),-strength,a["name"],b["name"],a,b,q,r))
    if not pairs:
        return None
    _,_,_,_,a,b,q,r=min(pairs,key=lambda t:t[:4])
    return [(a,q),(b,r)]


def comparison(p, x, y, w, h, pair, size):
    intervals = pair[0][1].delta is not None
    p.rect(x,y,w,h,GRAY)
    p.rect(x,y,w,2,INK)
    p.text(x+12,y+4,138,p.tr("Measure","指标"),12,SUB,True,span=21)
    p.text(x+154,y+4,94,p.tr("Reading","读数"),12,SUB,True,span=21)
    compare = p.tr("Interval","区间") if intervals else p.tr("Comparison","比较")
    legend = (p.tr("Point ± interval  ·  zero at left","点为读数，横线为区间，零起点") if intervals
              else p.tr("Bars show readings from zero","柱长表示读数，零起点"))
    p.text(x+259,y+4,98,compare,12,SUB,True,span=21)
    p.text(x+362,y+4,w-370,legend,12,SUB,True,span=21)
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
    tone,light=feature_style(m)
    p.rect(x,y,w,h,light)
    p.rect(x,y,w,2,tone)
    if re.match(r"^[-+−±]",m["comparison"]):
        # A signed comparator is not part of the main value.
        heading=p.label(m["name"],w-26,size+2,True,size,True)
        value=p.label(m["value"],w*.45-16,size+11,True,size+3)
        reference=p.label(m["comparison"],w*.55-26,size+4,True,size-1)
        note=p.label(m["note"],w-26,size-1)
        middle=max(value.h,reference.h)
        free=(h-heading.h-middle-note.h-16)/4
        if free>=3:
            top=y+free
            p.put(heading,x+13,top,INK,key+"name")
            top+=heading.h+free
            p.text(x+13,top,w*.45-16,p.tr("Reading","读数"),11.5,SUB,True)
            p.text(x+w*.45+10,top,w*.55-26,p.tr("Comparison","比较"),11.5,SUB,True)
            top+=16
            p.put(value,x+13,top,tone,key+"value",span=middle)
            p.line(x+w*.45,top,x+w*.45,top+middle,HAIR,1)
            p.put(reference,x+w*.45+10,top,INK,key+"comparison",span=middle)
            p.put(note,x+13,top+middle+free,TEXT,key+"note")
            return True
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
    kind = cue(m)
    if kind in GAPS:
        return "limits"
    if kind in PROJECTED:
        return "projections"
    if priority(m)==0:
        return "priority"
    if kind in ("scope","interval"):
        return "scope"
    if kind=="quote":
        return "quote"
    if kind=="reported":
        return "reported"
    return "context"


GROUPS = {
    "limits":("Data limits","数据限制",RUST,PEACH),
    "projections":("Ranges & estimates","范围与估算",PLUM,LILAC),
    "priority":("Priority","重点核查",RUST,PEACH),
    "scope":("Scope","统计口径",SEA,FOAM),
    "quote":("Quote","报价",SEA,FOAM),
    "reported":("Reported","报告值",SUB,GRAY),
    "context":("Context","补充依据",SUB,GRAY)
}
FIELDS=("name","value","comparison","note")


def grouped(data):
    bins={}
    for row in data:
        bins.setdefault(category(row),[]).append(row)
    positions={k:i for i,k in enumerate(GROUPS)}
    return sorted(bins.items(),key=lambda t:(min(map(priority,t[1])),positions[t[0]]))


def heading(p,cat,items):
    en,zh,ink,bg = GROUPS[cat]
    cues={cue(m) for m in items}
    if len(cues)==1 and cat in ("projections","scope"):
        en,zh=CUES[cue(items[0])]
    return p.label(p.tr(en,zh),86,12.5,True,11.5,True),ink,bg


def table_options(p, data, size, pad):
    # Widths respond to long labels and comparisons. Preserve generous note
    # space when the numeric columns are short, including for mixed scripts.
    groups = grouped(data)
    separate = len(groups)>1
    prefix = 95 if separate else 0
    free = WIDTH-prefix-5*10
    ideals = [max(p.length(m[k],size+(1.5 if k=="value" else 0),i<2) for m in data)*1.05
              for i,k in enumerate(FIELDS[:3])]
    auto = [max(lo,min(hi,v)) for v,lo,hi in zip(ideals,(135,88,100),(201,142,152))]
    choices = [auto,(165,104,124),(187,124,126),(148,126,151),(175,100,107)]
    for widths in choices:
        cols=(*widths,free-sum(widths))
        if cols[-1]<275:
            continue
        full=[]
        used=0
        penalty=0
        for group,items in groups:
            tag,ink,bg=heading(p,group,items)
            rows=[]
            for item in items:
                boxes=[]
                for i,(field,w) in enumerate(zip(FIELDS,cols)):
                    sz = size+(1.5 if field=="value" else 0)
                    floor=max(11.5,sz-1.5) if i<3 else None
                    box=p.label(item[field],w,sz,i<2,floor,True)
                    boxes.append(box)
                    penalty+=(sz-box.size)*3+box.text.count("\n")*(3 if i<3 else 1)
                rows.append((item,boxes,max(box.h for box in boxes)+pad))
            extent = sum(row[-1] for row in rows)
            h = max(tag.h+5,extent) if separate else extent
            full.append((tag,ink,bg,h,rows))
            used+=h
        yield used,penalty+used*.013,cols,prefix,full


def supporting(p,y,data,size):
    if not data:
        return False
    cap=p.bottom-y-23
    options=[v for v in table_options(p,data,size,8) if v[0]<=cap]
    if not options:
        return False
    used,_,cols,prefix,plan=min(options,key=lambda v:v[1])
    padding=(cap-used)/len(data)
    titles=[p.tr("Measure","指标"),p.tr("Reading","数值或状态"),
            p.tr("Reference","比较与基准"),p.tr("Notes and scope","说明与口径")]
    if prefix:
        p.text(LEFT+4,y,86,p.tr("Type","类别"),11.5,SUB,True,align="center",span=21)
    x=LEFT+prefix+10
    for w,title in zip(cols,titles):
        p.text(x,y,w,title,11.5,SUB,True,span=21)
        x+=w+10
    y+=23
    p.line(LEFT,y,RIGHT,y,SUB,1)
    for tag,ink,bg,h,rows in plan:
        ht=h+padding*len(rows)
        if prefix:
            p.rect(LEFT,y+.7,prefix,ht-1.4,bg)
            p.put(tag,LEFT+4,y,ink,align="center",span=ht)
        spread=(ht-sum(row[-1] for row in rows))/len(rows)
        for m,cells,rh in rows:
            height=rh+spread
            x=LEFT+prefix+10
            if priority(m)==0:
                p.rect(LEFT+prefix,y+3,3,height-6,RUST)
            for field,box in zip(FIELDS,cells):
                tone=RUST if priority(m)==0 else (ink if ink!=SUB else INK)
                color=SUB if field=="note" else (tone if field=="value" else INK)
                p.put(box,x,y,color,m["id"]+"."+field,span=height)
                x+=box.w+10
            y+=height
            p.line(LEFT+prefix,y,RIGHT,y)
    return True


def feature_style(m):
    typ=cue(m)
    if typ in GAPS:
        return RUST,PEACH
    if typ in PROJECTED:
        return PLUM,LILAC
    if typ in ("scope","reported"):
        return INK,GRAY
    return (RUST,PEACH) if priority(m)==0 else (SEA,FOAM)


def contrasts(p, focus, h, s):
    # Two self-contained findings. Signed change is always separate from
    # the reading and explanation; no implied scale between unlike measures.
    specs=[]
    w=(WIDTH-14)/2
    for m in focus:
        k=cue(m)
        topic=p.tr(*CUES[k]) if k in GAPS+PROJECTED+("quote","reported","interval") else ""
        tag=p.label(topic,102,12.5,True,11.5) if topic else None
        name=p.label(m["name"],w-30-(110 if tag else 0),s+3,True,s,True)
        reading=p.label(m["value"],w*.51-16,s+12,True,s+3,True)
        comp=p.label(m["comparison"],w*.49-26,s+2,True,s-1,True)
        note=p.label(m["note"],w-30,s,False,None,True)
        specs.append((m,name,tag,reading,comp,note))
    top=max(max(name.h,(tag.h if tag else 0)) for m,name,tag,_,_,_ in specs)
    mid=max(max(r.h,c.h) for _,_,_,r,c,_ in specs)
    base=max(note.h for *_,note in specs)
    margin=(h-top-mid-base)/4
    if margin<7:
        return False
    for i,(m,name,tag,r,comp,note) in enumerate(specs):
        x=LEFT+i*(w+14)
        tone,bg=feature_style(m)
        p.rect(x,p.top,w,h,bg)
        p.rect(x,p.top,w,2,tone)
        key=m["id"]+"."
        y=p.top+margin
        p.put(name,x+15,y,INK,key+"name",span=top)
        if tag:
            p.put(tag,x+w-117,y,tone,align="right",span=top)
        y+=top+margin
        p.put(r,x+15,y,tone,key+"value",span=mid)
        p.line(x+w*.51+3,y+2,x+w*.51+3,y+mid-2,HAIR,1.3)
        p.put(comp,x+w*.51+14,y,INK,key+"comparison",span=mid)
        y+=mid+margin
        p.put(note,x+15,y,TEXT,key+"note")
    return True


def features(p,duo,focus,rest,s,ratio):
    h=p.room*ratio
    if duo:
        if not comparison(p,LEFT,p.top,592,h,duo,s):
            return False
        if not highlight(p,focus[0],LEFT+605,p.top,291,h,s):
            return False
    elif not contrasts(p,focus,h,s):
        return False
    return supporting(p,p.top+h+7,rest,s-.5)


def evidence_spread(c,duo,focus,rest):
    """Use a second sheet only when a full, readable one-page view fails.

    Minimise splits within a basis category. Keep relevant limitations and
    high-priority items close to the focal evidence. Never split a record.
    """
    if len(rest)<4:
        return None
    cut_points=list(range(1,len(rest)-1))
    def cost(k):
        split=category(rest[k-1])==category(rest[k])
        spill=sum(1 for m in rest[k:] if priority(m)==0)
        return (spill,abs(k-.4*len(rest))+.7*split,-k)
    for s in (15,14,13,12.5):
        for k in sorted(cut_points,key=cost):
            if not 1<=k<=5 or len(rest)-k>8:
                continue
            q=Page(c)
            q.frame(q.tr("Supporting evidence","补充依据与口径"))
            if not supporting(q,q.top,rest[k:],s-.5):
                continue
            for ratio in (.49,.42,.55,.61):
                p=Page(c)
                p.frame(p.tr("Decision evidence","决策要点"))
                if features(p,duo,focus,rest[:k],s,ratio):
                    return [p,q]
    return None


def relational(c):
    ordered=metric_order(c["metrics"], c)
    duo=select(ordered)
    if duo:
        chosen={r["id"] for r,q in duo}
        rest=[m for m in ordered if m["id"] not in chosen]
        focus=[rest[0]]
        rest=rest[1:]
    else:
        focus=ordered[:2]
        # Put the available reading before an equally important data limit.
        if priority(focus[0])==priority(focus[1]) and cue(focus[0]) in GAPS and cue(focus[1]) not in GAPS:
            focus.reverse()
        rest=ordered[2:]
    has_focus = priority(ordered[0])<2 or relevance(ordered[0],c)>0
    if len(rest)<=8 and has_focus:
        for s in (15.5,15,14.5,14,13.5,13,12.5):
            for ratio in (.43,.39,.46,.36,.51,.55):
                p=Page(c)
                p.frame(p.tr("Evidence & limits","决策依据与口径"))
                if features(p,duo,focus,rest,s,ratio):
                    return [p]
    if not duo or not has_focus:
        for size in (15,14,13.5,13):
            p=Page(c)
            p.frame(p.tr("Evidence & limits","决策依据与口径"))
            if supporting(p,p.top,ordered,size):
                return [p]
    if has_focus:
        return evidence_spread(c,duo,focus,rest)
    return None
