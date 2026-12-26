"""Route B: separate the structural overview from a working checklist."""
import math
from itertools import combinations
import re
from layout import X, W, INK, SUB, WHITE, MINT, GREEN, FOG, GOLD, CREAM, RED
from ledger import Ledger
from reading import ordered, peers, basis, relevance, tokens, decision_amount


def interval(row):
    # A point ± half-width, in the very same printed unit. No conversions,
    # no rounding, no invented confidence levels or implied observation dates.
    point = re.fullmatch(r"(\d+(?:\.\d+)?)\s*([^\d\s][^\d]*)",row["value"].strip())
    pm = re.fullmatch(r"±\s*(\d+(?:\.\d+)?)\s*([^\d\s][^\d]*)",row["comparison"].strip())
    if not point or not pm or point[2]!=pm[2] or not re.fullmatch(r"[A-Za-z\u4e00-\u9fff%‰µμ°℃²³·/]+",point[2]):
        return None
    v, delta = float(point[1]), float(pm[1])
    if not math.isfinite(v+delta) or not 0 < delta <= v:
        return None
    return (v,delta,point[2])


def comparable(a,b):
    """Only graph close lexical peers, not just two rows with the same unit."""
    if not peers(a,b) or a["name"].strip()==b["name"].strip():
        return False
    shared = tokens(a["name"]) & tokens(b["name"])
    if len(shared)<2:
        return False
    # Explicit limits on comparability take precedence over a shared unit.
    conflict = (r"not (?:directly )?comparable|incomparable|do not compare|cannot (?:be )?compare"
                r"|different (?:bases?|coverage|definitions?|methods?|samples?|denominators?|periods?)"
                r"|(?:method|definition|sample|denominator|coverage) (?:has )?changed"
                r"|不可比|无法比较|不能比较|不要比较|不宜比较|不可直接|不同(?:的)?(?:口径|样本|统计|分母|方法)"
                r"|(?:口径|分母|区间|样本|方法)(?:不一|不同|变化|变更|有变|改变)")
    if any(re.search(conflict,m["note"]+" "+m["comparison"],re.I) for m in (a,b)):
        return False
    terms = (r"\b(?:median|mean|total|average|p\d+|target|maximum|minimum|daily|weekly|monthly|annual|hourly"
             r"|forecast|predicted|planned|cumulative|aggregate|actual|reported|estimated|adjusted|gross|net|per)\b"
             r"|合计|平均|中位数|累计|目标|每月|每年|每日|每周|实际|预计|计划|估算|峰值|最低|最高|总量")
    return set(re.findall(terms,a["name"].lower()))==set(re.findall(terms,b["name"].lower()))


def find_pair(rows):
    for i,a in enumerate(rows):
        for b in rows[i+1:]:
            x,y = interval(a),interval(b)
            if x and y and x[2]==y[2] and comparable(a,b):
                if min(x[1],y[1])/max(x[0]+x[1],y[0]+y[1])>.02:
                    return [a,b]
    return []


def money(m):
    return re.search(r"[$¥￥£€]|\b(?:USD|EUR|RMB|CNY|GBP)\b|元",m["value"], re.I)


def matching_scope(rows):
    """A recognition note can qualify a forecast outside its own row.
    Require a single related financial estimate, not a general similarity
    in priority, units or position. Keep the complete note verbatim."""
    def subjects(text):
        stems = re.findall(r"\b(?:savings?|costs?|expenses?|benefits?|revenues?|income|profits?|loss(?:es)?|fees?)\b|节省|节约|费用|收入|支出|收益|成本|利润",text.lower())
        return {w.removesuffix("s") if w!="losses" else "loss" for w in stems}
    pairs = []
    for r in rows:
        if basis(r,False) not in ("Model","Estimate","Range"):
            continue
        note = r["note"]
        if not re.search(r"\b(?:booked|recogni[sz]ed|accrued|posted|credited)\b|入账|入帐|计入预算|确认收入",note,re.I):
            continue
        links = [m for m in rows if m!=r and money(m) and basis(m,False) in ("Model","Estimate")
                 and subjects(note)&subjects(m["name"])]
        if len(links)==1:
            pairs.append((links[0],r))
    return pairs[0] if len(pairs)==1 else None


def reported_pair(rows):
    """Strict positive point values in the same explicit physical or count
    unit. Percentages, ranges, currencies, models and suppressed data stay
    in text. The bars encode the readings only, never the comparison field."""
    def read(m):
        if money(m) or basis(m,False) not in ("Alert","Focus","Context"):
            return None
        match = re.fullmatch(r"(\d+(?:\.\d+)?)\s*([a-zA-Zµμ°/²³·\u4e00-\u9fff]+)",m["value"].strip())
        if not match:
            return None
        v = float(match[1])
        if not (v>0 and math.isfinite(v)):
            return None
        if re.search(r"per\b|forecast|estimate|model|unknown|missing|not comparable|different (bases|definitions)|预估|估计|模型|预测|口径不同|不可比",m["note"],re.I):
            return None
        return v,match[2]
    for a,b in combinations(rows,2):
        x,y = read(a),read(b)
        if (x and y and x[1]==y[1] and comparable(a,b)
                and min(x[0],y[0])/max(x[0],y[0])>=.025
                and "alert" in (a["priority"],b["priority"])):
            return a,b,x[0],y[0]
    return None


class Overview(Ledger):
    def detail_card(self,row,x,y,w,h,dark=False,test=False):
        p = row["id"]+"."
        tag = basis(row,self.zh)
        fg = WHITE if dark else INK
        color = "A8F0DB" if dark else RED if row["priority"]=="alert" else GREEN
        hint = "E5F3F4" if dark else SUB
        tw, cw = w-34, w-34-90
        name_z = self.fit(row["name"],cw,17,True,14)
        name_h = max(self.h(row["name"],cw,name_z,True),self.h(tag,82,12,True))
        note_h = self.h(row["note"],tw,13.5)
        val_z = self.fit(row["value"],tw*.53,26,True,17)
        val_h = max(self.h(row["value"],tw*.53,val_z,True),
                    self.h(row["comparison"],tw*.44,14,True))
        stack = name_h + val_h + note_h
        if stack+28>h:
            return False
        if test:
            return True
        self.rect(x,y,w,h,INK if dark else FOG)
        gap = min(12,(h-stack-15)/2)
        yy = y+(h-stack-2*gap)/2
        self.text(x+17,yy,cw,row["name"],name_z,fg,True,p+"name",v=name_h)
        self.text(x+w-99,yy,82,tag,12,color,True,a="right",v=name_h)
        yy += name_h+gap
        self.text(x+17,yy,tw*.53,row["value"],val_z,color,True,p+"value",v=val_h)
        self.text(x+w-17-tw*.44,yy,tw*.44,row["comparison"],14,fg,True,p+"comparison","right",val_h)
        yy += val_h+gap
        self.text(x+17,yy,tw,row["note"],13.5,hint,False,p+"note")
        return True

    def chart(self,rows,x,y,w,h,test=False):
        parsed = list(map(interval,rows))
        maximum = max(val+delta for val,delta,u in parsed)
        # Width and absolute position both encode the same linear scale.
        left, span = x+17, w-34
        stride = (h-34)/len(rows)
        for j,(m,(v,d,u)) in enumerate(zip(rows,parsed)):
            r = m["id"]+"."
            a = y+34+j*stride
            color = RED if m["priority"]=="alert" else GREEN
            zw = (span-14)*.51
            zv = self.fit(m["value"],zw,23,True,17)
            name = self.fit(m["name"],span,16,True,14)
            comp = self.fit(m["comparison"],span-zw-12,15,True,13)
            h1 = self.h(m["name"],span,name,True)
            h2 = max(self.h(m["value"],zw,zv,True),self.h(m["comparison"],span-zw-12,comp,True))
            h3 = self.h(m["note"],span,13)
            block = h1+4+h2+29+h3
            if block+8>stride:
                return False
            if test:
                continue
            ay = a+(stride-block)/2
            if j:
                self.line(x,a,x+w,a)
            self.text(left,ay,span,m["name"],name,INK,True,r+"name")
            ay += h1+4
            self.text(left,ay,zw,m["value"],zv,color,True,r+"value",v=h2)
            self.text(left+zw+12,ay,span-zw-12,m["comparison"],comp,INK,True,r+"comparison","right",h2)
            ay += h2
            cy = ay+14
            pos = lambda val:left+span*(val/maximum)
            self.line(left,cy,pos(maximum),cy,"B7C8CF",1.5)
            self.line(left,cy-4,left,cy+4,SUB,1.2)
            self.line(pos(v-d),cy,pos(v+d),cy,color,2.7)
            for value in (v-d,v+d):
                self.line(pos(value),cy-6,pos(value),cy+6,color,1.8)
            self.rect(pos(v)-5,cy-5,10,10,color,WHITE,1,"ellipse")
            self.text(left,ay+29,span,m["note"],13,SUB,False,r+"note")
        if not test:
            self.rect(x,y,w,31,MINT)
            legend = self.tr("同一刻度，左端为零。圆点表示数值，端线表示 ± 区间。",
                             "Shared scale from zero    •    Dot = value    /    End caps = ± interval")
            self.text(left,y,span,legend,12,GREEN,True,v=31)
        return True

    def scope_block(self,group,y,h,test=False):
        """Two model rows share one conspicuous recognition qualification."""
        rows = []
        widths = [217,122,174]
        left = sum(widths)+70
        side = W-left-12
        for j,m in enumerate(group):
            heights = [self.h(m[k],w,z,b) for k,w,z,b in zip(
                ("name","value","comparison"),widths,(15,21,14.5),(True,True,True))]
            note = self.h(m["note"],left-32,13.5)+4 if j==0 else 0
            rows.append((max(heights),max(heights)+note+18))
        scope = group[1]
        nh = self.h(scope["note"],side-34,17,True)
        need = max(nh+45,sum(t for _,t in rows))
        if test:
            return need
        self.rect(X,y,left,h,FOG)
        rx = X+left+12
        self.rect(rx,y,side,h,CREAM)
        self.rect(rx,y,3,h,GOLD)
        sy = y+(h-nh-22)/2
        self.text(rx+17,sy,side-34,self.tr("入账口径","Budget treatment"),12.5,GOLD,True)
        self.text(rx+17,sy+22,side-34,scope["note"],17,INK,True,scope["id"]+".note")
        extra = (h-sum(t for _,t in rows))/len(rows)
        for j,(m,(top,hh)) in enumerate(zip(group,rows)):
            p = m["id"]+"."
            yy = y+9+extra/2
            x = X+16
            for key,w,z in zip(("name","value","comparison"),widths,(15,21,14.5)):
                self.text(x,yy,w,m[key],z,GREEN if key=="value" else INK,True,p+key,v=top)
                x += w+19
            if j==0:
                self.text(X+16,yy+top+4,left-32,m["note"],13.5,SUB,False,p+"note")
                self.line(X+16,y+hh+extra,X+left-16,y+hh+extra)
            y += hh+extra

    def supporting_plan(self,remaining,room):
        group = matching_scope(remaining)
        if group and len(remaining)>2:
            rest = [m for m in remaining if m not in group]
            h = max(room*.40,self.scope_block(group,0,0,True))
            if h<room-75:
                plan = self.table_plan(rest,room-h-40,cap=1,sizes=(15,14,13.5,13,12.5,12))
                if plan:
                    return plan,rest,group,h
        plan = self.table_plan(remaining,room-26,cap=2,sizes=(15,14.5,14,13.5,13,12,11.5,11))
        if plan:
            return plan,remaining,None,0
        return None

    def interval_story(self):
        """Restore the overview only for eligible commensurate intervals."""
        rows = ordered(self.c)
        intervals = find_pair(rows)
        if not intervals or len(rows)<6:
            return False
        pool = [m for m in rows if m not in intervals]
        y,h = self.body,self.bottom-self.body
        # Don't separate an inferred financial link to make space for a chart.
        group = matching_scope(pool)
        hit = decision_amount(self.c,rows)
        if group and any(m["priority"]=="alert" or m["id"] in hit for m in group):
            return False
        pool = [m for m in pool if not group or m not in group]
        prices = [m for m in pool if money(m)]
        if len(prices)>=2 and not any(m["priority"]=="alert" for m in pool if m not in prices):
            pool = sorted(prices,key=lambda m:(m["id"] not in hit,-relevance(self.c,m),
                          0 if basis(m,False)=="Range" else 1,m["name"]))
        cards = pool[:2]
        if len(cards)!=2 or any(m["priority"]=="alert" or m["id"] in hit for m in pool[2:]):
            return False
        gap,w = 10,399
        if not self.chart(intervals,X,y,W-w-18,h,True):
            return False
        stride = (h+gap)/2
        slots = [(m,X+W-w,y+k*stride,w,stride-gap) for k,m in enumerate(cards)]
        if not all(self.detail_card(*slot,test=True) for slot in slots):
            return False
        remaining = [m for m in rows if m not in intervals+cards]
        support = self.supporting_plan(remaining,h)
        if not support:
            return False
        self.page(self.tr("关键依据","Decision evidence"))
        self.chart(intervals,X,y,W-w-18,h)
        for k,slot in enumerate(slots):
            self.detail_card(*slot,dark=k==0)
        self.draw_support(support)
        return True

    def draw_support(self,support):
        y,h = self.body,self.bottom-self.body
        plan,rest,group,rh = support
        if group:
            self.page(self.tr("估算与入账口径","Estimates & budget treatment"))
            self.scope_block(group,y,rh)
            self.draw_table(rest,plan,y+rh+14,h-rh-40)
        else:
            self.draw_table(rest,plan,y,h-26,self.tr("其他依据与口径","Supporting evidence"))
