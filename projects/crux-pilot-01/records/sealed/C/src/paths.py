"""Route C: an evidence sidebar and a compiler for fork/join work instructions."""
from itertools import combinations
import re
from layout import X, W, L, INK, SUB, WHITE, MINT, GREEN, FOG, ROSE, RED
from overview import Overview, reported_pair, matching_scope
from reading import Graph, ordered, peers, pair, basis, relevance, decision_amount


def status(m):
    word = basis(m,False)
    if word in ("Model","Estimate","Range"):
        return "model"
    if word in ("Suppressed","Not mature","Not comparable","Data gap"):
        return "limits"
    return "context"


def select(case):
    """Select whole observations, with rewards for keeping peer rows together."""
    rows = ordered(case)
    hit = decision_amount(case,rows)
    score = [relevance(case,m)+12*(m["id"] in hit) for m in rows]
    k = 3 if len(rows)>=7 else 2
    def utility(idx):
        # A cluster of similar background items must not push the one
        # decision amount or an explicit warning off the main reading path.
        required = sum(rows[i]["priority"]=="alert" or rows[i]["id"] in hit for i in idx)
        related = sum(peers(rows[i],rows[j]) for i,j in combinations(idx,2))
        return (required,sum(score[i] for i in idx)+min(10,related*7))
    best = max(combinations(range(len(rows)),k), key=utility)
    lead = sorted(best,key=lambda j:(-score[j],j))
    selected = [rows[i] for i in lead]
    twin = reported_pair(rows)
    if twin:
        rivals = sorted((m for m in rows if m not in twin[:2]),
                        key=lambda m:(m['priority']!='alert',-relevance(case,m)))
        # Keep an additional alert with the pair. Never displace a decision
        # amount, or bury several other alerts for the sake of a graphic.
        if hit or sum(m["priority"]=="alert" for m in rivals)>1:
            twin = None
        elif len(rows)>=6 or not any(m["priority"]=="alert" for m in rivals):
            selected = list(twin[:2])+rivals[:int(len(rows)>=6)]
        else:
            twin = None
    rest = [m for m in rows if m not in selected]
    return selected,grouped(case,rest),hit,twin


def grouped(case,rest):
    groups = []
    for role in ("limits","model","context"):
        group = [m for m in rest if status(m)==role]
        if group:
            if role=="model":
                group.sort(key=lambda m: ({"Range":0,"Estimate":1,"Model":2}[basis(m,False)],
                                          -relevance(case,m),m["name"]))
            groups.append((role,group))
    return groups


class Paths(Overview):
    def fact_label(self,m,hit):
        if m["id"] in hit:
            return self.tr("建议中的金额","Amount in decision")
        if basis(m,False)=="Not mature":
            return self.tr("待观察","Pending")
        if basis(m,False)=="Not comparable":
            return self.tr("口径限制","Scope limit")
        if (basis(m,False) in ("Alert","Focus","Context")
                and re.search(r"\d",m["value"])
                and re.search(r"matured (?:accounts|cohorts) only|仅.*成熟",m["note"],re.I)):
            return self.tr("已报告","Reported")
        if basis(m,False)=="Suppressed":
            return self.tr("披露限制","Reporting limit")
        return basis(m,self.zh)

    def hero_plan(self,m,w,hit,z):
        tag = self.fact_label(m,hit)
        tw = w-30
        tagw = self.length(tag,11.5,True)*1.07+2
        nw = tw-tagw-10
        nz = self.fit(m["name"],nw,z+2.5,True,z)
        name_h = max(self.h(m["name"],nw,nz,True),self.h(tag,tagw,11.5,True))
        compw = min(tw*.50,max(tw*.30,self.length(m["comparison"],z+.5,True)*1.06+2))
        vw = tw-compw-10
        vz = self.fit(m["value"],vw,z+11,True,z+3)
        value_h = max(self.h(m["value"],vw,vz,True),self.h(m["comparison"],compw,z+.5,True))
        note_h = self.h(m["note"],tw,z)
        return (name_h+value_h+note_h+23,name_h,value_h,tag,tagw,nw,nz,compw,vw,vz)

    def hero(self,m,x,y,w,h,z,plan,main):
        subtotal,name_h,value_h,tag,tagw,nw,nz,compw,vw,vz = plan
        hot = m["priority"]=="alert"
        color = "9CF2D8" if main else RED if hot else GREEN
        bg = INK if main else ROSE if hot else MINT
        text = WHITE if main else INK
        self.rect(x,y,w,h,bg)
        yy = y+7+(h-subtotal)/2
        p = m["id"]+"."
        self.text(x+15,yy,nw,m["name"],nz,text,True,p+"name",v=name_h)
        self.text(x+w-15-tagw,yy,tagw,tag,11.5,color,True,a="right",v=name_h)
        yy += name_h+3
        self.text(x+15,yy,vw,m["value"],vz,color,True,p+"value",v=value_h)
        self.text(x+w-15-compw,yy,compw,m["comparison"],z+.5,text,True,p+"comparison","right",value_h)
        yy += value_h+5
        self.text(x+15,yy,w-30,m["note"],z,"DFEEF3" if main else SUB,False,p+"note")

    def comparison_plan(self,twin,w,z):
        inner = w-30
        rows = []
        for m in twin[:2]:
            name_z = self.fit(m["name"],inner,z+2,True,z)
            head = self.h(m["name"],inner,name_z,True)
            val_z = self.fit(m["value"],inner*.53,z+9,True,z+3)
            val_h = max(self.h(m["value"],inner*.53,val_z,True),
                        self.h(m["comparison"],inner*.44,z+.5,True))
            note = self.h(m["note"],inner,z-.5)
            rows.append((head+val_h+note+29,name_z,head,val_z,val_h))
        return (sum(r[0] for r in rows)+23,rows)

    def comparison_group(self,twin,x,y,w,h,z,plan):
        base,rows = plan
        inner = w-30
        self.rect(x,y,w,h,INK)
        title = self.tr("数值  ·  同一刻度，左端为零","Values  ·  Shared scale from zero")
        self.text(x+15,y+6,inner-82,title,11.5,"B8D8DD",True)
        self.text(x+w-92,y+6,77,self.tr("比较口径","Comparison"),11.5,"B8D8DD",True,a="right")
        y += 23
        for j,(height,name_z,head,val_z,val_h) in enumerate(rows):
            m = twin[j]
            p = m["id"]+"."
            color = "9CF2D8" if j==0 else "E0F6F9"
            yy = y+6+(h-base)/4
            self.text(x+15,yy,inner,m["name"],name_z,WHITE,True,p+"name")
            yy += head+1
            self.text(x+15,yy,inner*.53,m["value"],val_z,color,True,p+"value",v=val_h)
            self.text(x+w-15-inner*.44,yy,inner*.44,m["comparison"],z+.5,WHITE,True,p+"comparison","right",val_h)
            yy += val_h+4
            self.rect(x+15,yy,inner,4,"3B586A")
            self.rect(x+15,yy,inner*(twin[j+2]/max(twin[2:])),4,color)
            self.text(x+15,yy+8,inner,m["note"],z-.5,"E4EFF3",False,p+"note")
            y += height+(h-base)/2
            if not j:
                self.line(x+15,y,x+w-15,y,"486573")

    def sidebar(self,lead,groups,hit,twin):
        room = self.bottom-self.body
        for z in (14,13.5,13,12.5,12,11.5):
            for w in (342,365,321):
                col = W-w-18
                if twin:
                    hero_data = [self.comparison_plan(twin,w,z)]
                    hero_data += [self.hero_plan(m,w,hit,z) for m in lead[2:]]
                else:
                    hero_data = [self.hero_plan(m,w,hit,z) for m in lead]
                extra = room-sum(p[0] for p in hero_data)-8*(len(hero_data)-1)
                if extra<0:
                    continue
                cw = col-18
                # Select the right-hand column widths to keep comparisons
                # and their qualifications next to the corresponding value.
                for p,q in ((.435,.24),(.39,.27),(.46,.26)):
                    widths = [cw*p-7,cw*q-7,cw*(1-p-q)-1]
                    plans = []
                    for label,rows in groups:
                        for m in rows:
                            top = max(self.h(m[k],widths[j],z+dz,b)
                                      for j,(k,dz,b) in enumerate([("name",.5,True),("value",2,True),("comparison",0,False)]))
                            plans.append((m,top,top+self.h(m["note"],cw,z-.5)+8))
                    spare = room-sum(r[-1] for r in plans)-len(groups)*23
                    if spare>=0:
                        return z,w,col,hero_data,extra/len(lead),widths,plans,spare/len(plans)
        return None

    def split_plan(self,lead,groups,hit,twin):
        """Keep the primary decision and all alerts on the first page.
        Keep related budget qualifications on one page and prefer a cut
        between peer groups. Require space for a substantive second page."""
        room = self.bottom-self.body
        rest = [m for _,group in groups for m in group]
        rest.sort(key=lambda m:(m["priority"]!="alert",status(m)!="limits",
                                m["id"] not in hit,-relevance(self.c,m)))
        if len(rest)<5:
            return None
        scope = matching_scope(self.c["metrics"])
        options = []
        for n in range(2,min(len(rest)-3,5)+1):
            first,others = rest[:n],rest[n:]
            if any(m["priority"]=="alert" or m["id"] in hit for m in others):
                continue
            if scope and sum(m in others for m in scope)==1:
                continue
            chosen = grouped(self.c,first)
            plan = self.sidebar(lead,chosen,hit,twin)
            if plan is None or plan[0]<12:
                continue
            support = self.supporting_plan(ordered(self.c,others),room)
            if not support:
                continue
            table = support[0]
            if min(table[3])<11:
                continue
            split = sum(peers(a,b) for a in lead+first for b in others)
            # Clarity before page fill. Favour one support page over two.
            loss = (len(table[1]),split,abs(n+len(lead)-len(others))+
                    (14-plan[0])*2+(15-table[3][0]))
            options.append((loss,plan,chosen,support))
        if not options:
            return None
        _,plan,chosen,support = min(options,key=lambda item:item[0])
        return plan,chosen,support

    def evidence(self):
        if self.interval_story():
            return
        lead,groups,hit,twin = select(self.c)
        plan = self.sidebar(lead,groups,hit,twin)
        if plan:
            return self.draw_sidebar(lead,groups,hit,twin,plan)
        if twin:
            plan = self.sidebar(lead,groups,hit,None)
            if plan:
                return self.draw_sidebar(lead,groups,hit,None,plan)

        # Avoid unnecessary turns where the complete table is legible.
        room = self.bottom-self.body-26
        if not self.table_plan(ordered(self.c),room,cap=1,sizes=(14,13,12)):
            split = self.split_plan(lead,groups,hit,twin)
            if split:
                plan,chosen,support = split
                self.draw_sidebar(lead,chosen,hit,twin,plan)
                self.draw_support(support)
                return
        return super().evidence()

    def draw_sidebar(self,lead,groups,hit,twin,plan):
        z,w,col,hero_data,bonus,widths,plans,pad = plan
        caption = self.tr("关键依据与口径","Evidence for the decision")
        if not self.zh:
            window = re.search(r"\bnext (?:\d+|[a-z]+) (?:shifts?|days?|nights?|weeks?|months?)\b",self.c["task"],re.I)
            if window:
                caption = "Planning window  ·  "+window.group().capitalize()
            elif any(basis(m,False)=="Not mature" for m in self.c["metrics"]):
                caption = "Observation windows"
        self.page(caption)
        y = self.body
        if twin:
            pair_h = hero_data[0][0]+bonus*2
            self.comparison_group(twin,X,y,w,pair_h,z,hero_data[0])
            y += pair_h+8
            lead,hero_data = lead[2:],hero_data[1:]
        for j,(m,metrics) in enumerate(zip(lead,hero_data)):
            h = metrics[0]+bonus
            self.hero(m,X,y,w,h,z,metrics,j==0 and not twin)
            y += h+8
        names = {"model":self.tr("估算与范围","Estimates & ranges"),
                 "limits":self.tr("统计限制","Reporting limits"),
                 "context":self.tr("其他指标","Other indicators")}
        for label,group in groups:
            kinds = {basis(m,False) for m in group}
            if label=="model" and len(kinds)==1:
                names[label] = {"Estimate":self.tr("估算","Estimates"),
                                "Model":self.tr("模型结果","Model output"),
                                "Range":self.tr("数值范围","Ranges")}[next(iter(kinds))]
            elif label=="model" and "Model" in kinds:
                names[label] = self.tr("模型与估算","Models & estimates")
        x,y = X+W-col,self.body
        offsets = [x+9,x+16+widths[0],x+23+widths[0]+widths[1]]
        idx = 0
        for label,group in groups:
            self.rect(x,y,col,23,FOG)
            for pos,ww,s in zip(offsets,widths,(names[label],self.tr("数值","Value"),self.tr("比较与口径","Comparison"))):
                self.text(pos,y,ww,s,self.fit(s,ww,11.75,True,11),SUB,True,v=23)
            y += 23
            for _ in group:
                m,top,h = plans[idx]
                idx += 1
                h += pad
                yy = y+3+pad/2
                tone = {"alert":RED,"normal":INK,"focus":GREEN}[m["priority"]]
                p = m["id"]+"."
                for j,(key,dz,b) in enumerate([("name",.5,True),("value",2,True),("comparison",0,False)]):
                    self.text(offsets[j],yy,widths[j],m[key],z+dz,tone if j==1 else INK,b,p+key,v=top)
                self.text(x+9,yy+top+2,col-18,m["note"],z-.5,SUB,False,p+"note")
                y += h
                self.line(x,y,x+col,y)


    # A staged process must have unambiguous forks and joins. Never create
    # an edge by sorting IDs, or imply an AND/OR where the source is silent.
    def structured(self,g):
        if len(g.layers[0])!=1 or len(g.layers[-1])!=1:
            return False
        for k,layer in enumerate(g.layers):
            if len(layer)>3:
                return False
            if len(layer)>1 and (len(g.layers[k-1])!=1 or len(g.layers[k+1])!=1):
                return False
            for i in layer:
                if len(layer)>1 and len(g.forward(i))!=len(g.out[i]):
                    return False
                if len(g.out[i])-len(g.forward(i))>3:
                    return False
                expected = g.layers[k+1] if k<len(g.layers)-1 else []
                targets = [e["to"] for e in g.forward(i)]
                if sorted(targets)!=sorted(expected):
                    return False
        return True

    def edge_metrics(self,e,w,z):
        pw = max(53,self.length(pair(e),z,True)*1.08+1)
        return pw,max(z*L,self.h(e["when"],w-pw-6,z,True))

    def edge(self,e,x,y,w,h,z,c=GREEN,tc=INK):
        pw,_ = self.edge_metrics(e,w,z)
        self.text(x,y,pw,pair(e),z,c,True,e["id"]+".pair",v=h)
        self.text(x+pw+6,y,w-pw-6,e["when"],z,tc,True,e["id"]+".when",v=h)

    def returns(self,g,i,z):
        entries = [e for e in g.out[i] if g.back(e)]
        if not entries:
            return 0,[]
        mirror = g.mirrors_branches(i,entries)
        w = (W+10)/len(entries)-10 if mirror else W
        data = []
        for e in entries:
            t = g.nodes[e["to"]]
            s = self.tr("返回","Return to ")+t["owner"]+"  ·  "+t["name"]
            ew = min(w*.56,max(w*.40,self.length(pair(e),z,True)*1.08+12+self.length(e["when"],z,True)*1.08))
            tw = w-32-ew
            if not mirror:
                ew,tw = 199,W-272
            eh = self.edge_metrics(e,ew,z)[1]
            hh = self.h(s,tw,z-.5,True)
            data.append((e,w,s,ew,tw,max(eh,hh)+10))
        total = (max if mirror else sum)(r[-1] for r in data)
        return total,data

    def spine(self,g,i,k,z):
        n = g.nodes[i]
        prior = g.incoming(i)
        link = prior[0] if len(prior)==1 else None
        eh = self.edge_metrics(link,199,z)[1] if link else 0
        ow = min(115,max(73,self.length(n["owner"],z,True)*1.06+2))
        nw = 236-ow
        h = max(22,eh,self.h(n["name"],nw,z+1,True),self.h(n["owner"],ow,z,True),
                self.h(n["detail"],370,z-.5))+10
        rh,ret = self.returns(g,i,z)
        return h+rh,link,nw,ow,rh,ret

    def draw_spine(self,g,i,k,y,z,plan,bonus,continued=False):
        n = g.nodes[i]
        base,link,nw,ow,rh,ret = plan
        h = base-rh+bonus
        merge = len(g.incoming(i))>1
        gate = n["type"]=="gate"
        dark = merge or (gate and bool(ret))
        fg = WHITE if dark else INK
        accent = "AEF3DD" if dark else GREEN
        self.rect(X,y,W,h,INK if dark else MINT if gate else FOG)
        if continued:
            self.text(X+12,y,195,self.tr("接上页","Continue from"),z,accent,True,v=h)
        elif link:
            self.edge(link,X+10,y,199,h,z,accent,fg)
        else:
            if k==0:
                tag = self.tr("起点","Start")
                if len(g.forward(i))>1:
                    tag = self.tr("起点  ·  分支准备","Start")
            elif merge and k-1 in g.choice:
                tag = self.tr("任一路径完成后","After either route")
            elif merge:
                tag = self.tr("合流判断" if gate else "分支汇合","Join & check" if gate else "Paths converge")
            else:
                tag = self.tr("步骤","Step")
            self.text(X+12,y,195,tag,z,accent,True,v=h)
        self.line(X+215,y+6,X+215,y+h-6,"527081" if dark else "BBCECD")
        self.rect(X+225,y+h/2-11,29,22,WHITE if dark else GREEN)
        self.text(X+226,y,27,i,self.fit(i,27,z,True,11),INK if dark else WHITE,True,i+".id","center",h)
        self.text(X+262,y,nw,n["name"],z+1,fg,True,i+".name",v=h)
        self.text(X+270+nw,y,ow,n["owner"],z,accent,True,i+".owner","right",h)
        self.text(X+516,y,370,n["detail"],z-.5,"E3F3F4" if dark else SUB,False,i+".detail",v=h)
        y += h
        yy = y
        for j,(e,w,s,ew,tw,height) in enumerate(ret):
            full = w==W
            x = X if full else X+j*(w+10)
            hh = height if full else rh
            self.rect(x,yy,w,hh,ROSE)
            self.edge(e,x+10,yy,ew,hh,z,RED,RED)
            if full:
                if j:
                    self.line(x,yy,x+w,yy,"D7AD9D")
                self.line(x+215,yy+4,x+215,yy+hh-4,"D7AD9D")
                self.rect(x+225,yy+hh/2-9.5,29,19,RED)
                target = e["to"]
                self.text(x+226,yy,27,target,self.fit(target,27,12,True,11),WHITE,True,target+".id","center",hh)
                self.text(x+262,yy,tw,s,z-.5,RED,True,target+".owner",v=hh)
                yy += hh
            else:
                self.text(x+20+ew,yy,tw,s,z-.5,RED,True,e["to"]+".owner","right",hh)
            self.items[-1]["refs"].append(e["to"]+".name")
        return y+rh

    def branch_plan(self,g,layer,z):
        w = (W+10)/len(layer)-10
        head = mid = tail = 0
        tasks = []
        for i in layer:
            n = g.nodes[i]
            a,b = g.incoming(i)[0],g.forward(i)[0]
            head = max(head,self.edge_metrics(a,w-28,z)[1]+7)
            tail = max(tail,self.edge_metrics(b,w-28,z)[1]+7)
            ow = min(w*.36,max(75,self.length(n["owner"],z,True)*1.06+2))
            nw = w-ow-70
            th = max(22,self.h(n["name"],nw,z+1,True),self.h(n["owner"],ow,z,True))
            dh = self.h(n["detail"],w-24,z-.5)
            mid = max(mid,th+dh+12)
            tasks.append((i,a,b,ow,nw,th,dh))
        return head+mid+tail+26,w,head,mid,tail,tasks

    def connector(self,y,centers,split):
        # A drawable fork or merge. No labelled link is inferred from geometry.
        xc = X+W/2
        mid = y+5
        self.line(centers[0],mid,centers[-1],mid,GREEN,1.45)
        for x in ([xc] if split else centers):
            self.line(x,y,x,mid,GREEN,1.45)
        for x in (centers if split else [xc]):
            self.line(x,mid,x,y+10,GREEN,1.45)
            self.poly([(x-4,y+8),(x+4,y+8),(x,y+13)],GREEN)

    def draw_branches(self,g,y,z,plan,bonus):
        height,w,head,mid,tail,tasks = plan
        mid += bonus
        centers = [X+w/2+j*(w+10) for j in range(len(tasks))]
        self.connector(y,centers,True)
        y += 13
        for j,(i,a,b,ow,nw,th,dh) in enumerate(tasks):
            x = X+j*(w+10)
            n = g.nodes[i]
            self.rect(x,y,w,head+mid+tail,WHITE)
            self.rect(x,y,w,head,MINT)
            self.edge(a,x+12,y,w-28,head,z)
            cy = y+head+(mid-th-dh-2)/2
            self.rect(x+12,cy+th/2-11,29,22,GREEN)
            self.text(x+13,cy,27,i,self.fit(i,27,z,True,11),WHITE,True,i+".id","center",th)
            self.text(x+49,cy,nw,n["name"],z+1,INK,True,i+".name",v=th)
            self.text(x+w-12-ow,cy,ow,n["owner"],z,GREEN,True,i+".owner","right",th)
            self.text(x+12,cy+th+2,w-24,n["detail"],z-.5,SUB,False,i+".detail")
            self.rect(x,y+head+mid,w,tail,MINT)
            self.edge(b,x+12,y+head+mid,w-28,tail,z)
            for xx in (x,x+w):
                self.line(xx,y,xx,y+head+mid+tail,"BCDAD1")
        y += head+mid+tail
        self.connector(y,centers,False)
        return y+13

    def instructions(self,g):
        """Only split between complete branch groups. A shared checkpoint
        anchors the following page and is labelled as a continuation."""
        if not self.structured(g):
            return None
        cap = self.bottom-self.body
        options = []
        last = len(g.layers)-1
        cuts = [k for k in range(1,last) if len(g.layers[k])==1]
        for z in (14.5,14,13.5,13,12.5,12,11.5):
            plans = []
            for k,layer in enumerate(g.layers):
                pad = 3 if k and len(layer)==len(g.layers[k-1])==1 else 0
                item = self.spine(g,layer[0],k,z) if len(layer)==1 else self.branch_plan(g,layer,z)
                plans.append((pad,item))
            for ncuts in range(3):
                for selected in combinations(cuts,ncuts):
                    bounds = (0,)+selected+(last,)
                    spans = list(zip(bounds,bounds[1:]))
                    fills = [sum(p+v[0] for p,v in plans[a:b+1])-plans[a][0] for a,b in spans]
                    if max(fills)>cap:
                        continue
                    cost = ncuts*110+(14.5-z)*14+(max(fills)-min(fills))*.16
                    for k in selected:
                        # Prefer a join immediately before the next split.
                        cost -= 15*(len(g.layers[k+1])>1)
                        cost -= 15*(len(g.layers[k-1])>1)
                        cost += 35*bool(plans[k][1][-1])
                        cost += 10*(g.nodes[g.layers[k][0]]["type"]=="gate")
                    sections = [(a,b,(cap-fill)/(b-a+1)) for (a,b),fill in zip(spans,fills)]
                    options.append((cost,z,plans,sections))
                    if not ncuts:
                        return z,plans,sections
        return min(options,key=lambda x:x[0])[1:] if options else None

    def section_name(self,g,a,b,multiple):
        branches = [k for k in range(a,b+1) if len(g.layers[k])>1]
        if not branches:
            return self.tr("执行步骤与返回条件","Actions & returns") if any(g.back(e) for e in g.edges) else self.tr("操作与交接","Actions & handoffs")
        if set(branches)<=g.choice:
            return self.tr("分支选择与责任人","Which route applies?")
        parallel = re.search(r"并行|parallel",self.c["task"],re.I)
        if parallel and multiple:
            k = branches[-1]
            checking = all(g.nodes[i]["type"]=="gate" for i in g.layers[k])
            prefix = self.tr("并行核验","Parallel checks") if checking else self.tr("并行操作","Parallel work")
            label = prefix+"  ·  "+g.nodes[g.layers[k+1][0]]["name"]
            if self.length(label,11.5,True)<248:
                return label
        if parallel:
            return self.tr("并行准备与合流条件","Parallel steps & handoffs")
        return self.tr("分支条件与责任人","Branch conditions & owners")

    def process(self):
        g = Graph(self.c)
        plan = self.instructions(g)
        if not plan:
            return self.handoffs(g)
        z,plans,sections = plan
        for a,b,bonus in sections:
            self.page(self.section_name(g,a,b,len(sections)>1))
            y = self.body
            for k in range(a,b+1):
                layer = g.layers[k]
                pad,entry = plans[k]
                if k!=a:
                    y += pad
                if len(layer)==1:
                    y = self.draw_spine(g,layer[0],k,y,z,entry,bonus,continued=(k==a and a>0))
                else:
                    y = self.draw_branches(g,y,z,entry,bonus)
