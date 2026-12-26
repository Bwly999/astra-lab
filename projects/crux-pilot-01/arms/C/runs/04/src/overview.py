"""Route B: separate the structural overview from a working checklist."""
import math
import re
from layout import X, W, L, INK, SUB, RULE, WHITE, MINT, GREEN, FOG, BLUE, ROSE, RED
from ledger import Ledger
from reading import Graph, ordered, peers, pair, basis, relevance


def interval(row):
    # A point ± half-width, in the very same printed unit. No conversions,
    # no rounding, no invented confidence levels or implied observation dates.
    point = re.fullmatch(r"(\d+(?:\.\d+)?)\s*([^\d\s][^\d]*)",row["value"].strip())
    pm = re.fullmatch(r"±\s*(\d+(?:\.\d+)?)\s*([^\d\s][^\d]*)",row["comparison"].strip())
    if not point or not pm or point[2]!=pm[2]:
        return None
    v, delta = float(point[1]), float(pm[1])
    if not math.isfinite(v+delta) or not 0 < delta <= v:
        return None
    return (v,delta,point[2])


def find_pair(rows):
    for i,a in enumerate(rows):
        for b in rows[i+1:]:
            x,y = interval(a),interval(b)
            if x and y and x[2]==y[2] and peers(a,b):
                if min(x[1],y[1])/max(x[0]+x[1],y[0]+y[1])>.01:
                    return [a,b]
    return []


def money(m):
    return re.search(r"[$¥￥£€]|\b(?:USD|EUR|RMB|CNY|GBP)\b|元",m["value"], re.I)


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

    def evidence(self):
        rows = ordered(self.c)
        intervals = find_pair(rows)
        pool = [m for m in rows if m not in intervals]
        y,h = self.body,self.bottom-self.body
        gap = 10
        if intervals:
            # When a decision involves prices, juxtapose the quote and the
            # range in their original units; never put them on a common axis.
            prices = [m for m in pool if money(m)]
            if len(prices)>=2 and not any(m["priority"]=="alert" for m in pool if m not in prices):
                pool = sorted(prices,key=lambda m:(-relevance(self.c,m),
                              0 if "–" in m["value"] else 1,m["name"]))
            cards = pool[:2]
            w = 399
            if not self.chart(intervals,X,y,W-w-18,h,True):
                return super().evidence()
        else:
            cards = pool[:min(4,len(pool)-2)]
            w = (W-gap)/2
        cols = 1 if intervals else 2
        stride = (h+gap)/math.ceil(len(cards)/cols)
        slots = []
        for k,m in enumerate(cards):
            x = X+W-w if intervals else X+(w+gap)*(k%2)
            yy = y+(k//cols)*stride
            cw = W if len(cards)%2 and k==len(cards)-1 and not intervals else w
            if not self.detail_card(m,x,yy,cw,stride-gap,test=True):
                return super().evidence()
            slots.append((m,x,yy,cw,stride-gap))
        remaining = [m for m in rows if m not in intervals+cards]
        # Do not add a page containing a single stranded metric.
        if len(remaining)<2:
            return super().evidence()
        plan = self.table_plan(remaining,h-26,cap=2,sizes=(15,14.5,14,13.5,13,12,11.5,11))
        if not plan:
            return super().evidence()
        self.page(self.tr("关键依据","Decision evidence"))
        if intervals:
            self.chart(intervals,X,y,W-w-18,h)
        for k,slot in enumerate(slots):
            self.detail_card(*slot,dark=k==0)
        self.draw_table(remaining,plan,y,h-26,self.tr("其他依据与口径","Supporting evidence"))

    def arrow(self,x,y,dirn,color):
        offsets = {"east":[(-7,-4),(-7,4)],"up":[(-4,7),(4,7)],"down":[(-4,-7),(4,-7)]}
        self.poly([(x,y)]+[(x+dx,y+dy) for dx,dy in offsets[dirn]],color)

    def route_index(self,g,forward,returns,test=False):
        # Assign consecutive outgoing links to the same column when possible.
        ncols = 2 if returns else 3
        left_w = 563 if returns else W
        cw = left_w/ncols
        rw = W-left_w-14
        z = 13.25 if self.zh else 13
        pw = max(62,max(self.length(pair(e),z,True)*1.08 for e in forward+returns))
        width = cw-pw-20
        def edgeh(e,w):
            return max(z*L,self.h(e["when"],w,z,True))+9
        heights = [edgeh(e,width) for e in forward]
        from itertools import combinations
        candidates = []
        for cuts in combinations(range(1,len(forward)),ncols-1):
            idx = (0,)+cuts+(len(forward),)
            groups = list(zip(idx,idx[1:]))
            cut_penalty = sum(10 for i in cuts if forward[i-1]["from"]==forward[i]["from"])
            required = max(sum(heights[a:b]) for a,b in groups)
            candidates.append((required+cut_penalty,required,groups))
        if not candidates:
            return 1000
        _,main_h,groups = min(candidates)
        ret_h = []
        for e in returns:
            t = g.nodes[e["to"]]
            ret_h.append(edgeh(e,rw-pw-24)+self.h(t["name"]+"  ·  "+t["owner"],rw-24,12.5)+3)
        high = max(main_h,sum(ret_h))+26
        if test:
            return high
        top = self.bottom-high
        self.rect(X,top,left_w,26,GREEN)
        self.text(X+10,top,left_w-20,self.tr("流转条件","Forward handoffs"),12.5,WHITE,True,v=26)
        for j,(a,b) in enumerate(groups):
            x,yy = X+cw*j, top+26
            if j:
                self.line(x,yy,x,self.bottom)
            extra = (high-26-sum(heights[a:b]))/(b-a)
            for k in range(a,b):
                e = forward[k]
                hh = heights[k]+extra
                self.text(x+9,yy,pw,pair(e),z,GREEN,True,e["id"]+".pair",v=hh)
                self.text(x+pw+11,yy,width,e["when"],z,INK,True,e["id"]+".when",v=hh)
                yy += hh
                self.line(x,yy,x+cw,yy)
        if returns:
            x = X+W-rw
            self.rect(x,top,rw,26,RED)
            self.text(x+10,top,rw-20,self.tr("返回路径与接手人","Return conditions & recipient"),12.5,WHITE,True,v=26)
            yy = top+26
            for e,base in zip(returns,ret_h):
                hh = base+(high-26-sum(ret_h))/len(returns)
                t = g.nodes[e["to"]]
                self.rect(x,yy,rw,hh,ROSE)
                ay = yy+(hh-base)/2
                eh = edgeh(e,rw-pw-24)
                self.text(x+10,ay,pw,pair(e),z,RED,True,e["id"]+".pair",v=eh)
                self.text(x+pw+12,ay,rw-pw-24,e["when"],z,RED,True,e["id"]+".when",v=eh)
                self.text(x+10,ay+eh-2,rw-24,t["name"]+"  ·  "+t["owner"],12.5,INK)
                yy += hh
                self.line(x,yy,x+rw,yy)
        return high

    def map_plan(self,g):
        if not 3<=len(g.layers)<=7 or max(map(len,g.layers))>2:
            return None
        forward = [e for i in g.ids for e in g.forward(i)]
        returns = [e for i in g.ids for e in g.out[i] if g.back(e)]
        if len(returns)>2 or any(g.rank[e["to"]]-g.rank[e["from"]]!=1 for e in forward):
            return None
        if any(len(g.layers[k])==len(g.layers[k+1])==2 for k in range(len(g.layers)-1)):
            return None
        if any(e["from"]==e["to"] for e in returns):
            return None
        lower = self.route_index(g,forward,returns,True)
        gap = 28
        w = (W+gap)/len(g.layers)-gap
        room = self.bottom-self.body-lower-14
        details = {}
        for i in g.ids:
            n = g.nodes[i]
            own_z = self.fit(n["owner"],w-42,12,True,11)
            name_z = self.fit(n["name"],w-14,14,True,12,2)
            head_h = max(19,self.h(n["owner"],w-42,own_z,True))
            name_h = self.h(n["name"],w-14,name_z,True)
            details[i] = (head_h+name_h+17,own_z,name_z,head_h,name_h)
        min_h = max(v[0] for v in details.values())
        band = max(map(len,g.layers))
        capacity = (room-(34 if returns else 6)-12*(band-1))/band
        if capacity<min_h:
            return None
        height = min(capacity, max(min_h+7,65 if band==2 else 86))
        pos = {}
        cy = self.body+room/2
        for j,layer in enumerate(g.layers):
            for k,i in enumerate(layer):
                y = cy-height/2+(k-(len(layer)-1)/2)*(height+12)
                pos[i] = X+j*(w+gap),y
        # Each return uses its own outer rail. Use a rail only when both
        # endpoints are exposed on that side, with no node in the way.
        rails = {}
        for e in returns:
            for side in (-1,1):
                if side not in rails and all(len(g.layers[g.rank[i]])==1 or
                           (pos[i][1]+height/2-cy)*side>0 for i in (e["from"],e["to"])):
                    rails[side] = e
                    break
            else:
                return None
        return forward,returns,rails,w,height,pos,details,room

    def process(self):
        g = Graph(self.c)
        plan = self.map_plan(g)
        if not plan:
            return super().process()
        forward,returns,rails,w,h,pos,details,room = plan
        label = self.tr("流程图与流转条件","Route map & conditions")
        if re.search(r"并行|parallel",self.c["task"],re.I) and max(map(len,g.layers))>1:
            label = self.tr("并行路径与合流条件","Parallel paths & handoffs")
        self.page(label)
        for e in forward:
            sx,sy = pos[e["from"]]
            tx,ty = pos[e["to"]]
            mid = (sx+w+tx)/2
            a,b = sy+h/2, ty+h/2
            self.line(sx+w,a,mid,a,GREEN,1.8)
            if abs(a-b)>1:
                self.line(mid,a,mid,b,GREEN,1.8)
            self.line(mid,b,tx-5,b,GREEN,1.8)
            self.arrow(tx,b,"east",GREEN)
        for sign,e in sorted(rails.items()):
            sx,sy = pos[e["from"]]
            tx,ty = pos[e["to"]]
            sy += h if sign==1 else 0
            ty += h if sign==1 else 0
            sx,tx = sx+w/2,tx+w/2
            ry = self.body+room-3 if sign==1 else self.body+3
            self.line(sx,sy,sx,ry,RED,1.8)
            self.line(sx,ry,tx,ry,RED,1.8)
            self.line(tx,ry,tx,ty+sign*5,RED,1.8)
            self.arrow(tx,ty,"up" if sign==1 else "down",RED)
        for i in g.ids:
            n = g.nodes[i]
            x,y = pos[i]
            gate = n["type"]=="gate"
            _,oz,nz,hh,nh = details[i]
            self.rect(x,y,w,h,INK if gate else MINT if n["type"] in ("start","end") else FOG,
                      INK if gate else "B0CECA")
            yy = y+(h-hh-nh-5)/2
            self.rect(x+7,yy+(hh-19)/2,24,19,WHITE if gate else GREEN)
            self.text(x+8,yy,22,i,self.fit(i,22,12,True,11),INK if gate else WHITE,True,i+".id","center",hh)
            self.text(x+35,yy,w-42,n["owner"],oz,"A8F0DB" if gate else GREEN,True,i+".owner","right",hh)
            self.text(x+7,yy+hh+5,w-14,n["name"],nz,WHITE if gate else INK,True,i+".name",v=nh)
        self.route_index(g,forward,returns)
        try:
            self.handoffs(g,cap=2,section=self.tr("操作明细与责任人","Operating checklist"))
        except ValueError:
            self.slides.clear()
            super().process()

