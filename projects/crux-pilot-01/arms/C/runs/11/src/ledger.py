"""Route A: a source-linked evidence ledger and an atomic handoff table."""
from layout import Canvas, X, W, L, INK, SUB, WHITE, MINT, GREEN, FOG, ROSE, RED, partition
from reading import Graph, ordered, peers, basis, pair


class Ledger(Canvas):
    def table_plan(self, rows, room, cap=3, sizes=(14,13.5,13,12.5,12,11.5,11,10,9)):
        # Search column arrangements jointly. One wrapped comparison should
        # not force every other note into a much thinner column.
        plans = []
        keys = ["name","value","comparison","note"]
        for z in sizes:
            fonts = (z,z+2.5,z-.25 if z>11 else z,z-.5 if z>11 else z)
            for name,val,comp in [(166,115,139),(179,109,119),(144,108,125),(159,142,147),
                                  (185,128,150),(193,147,164),(142,104,164)]:
                widths = [name,val,comp,W-92-name-val-comp]
                heights, penalty = [], 0
                for row in rows:
                    hh = [self.h(row[k],w-15,sz,k in ("name","value")) for k,w,sz in zip(keys,widths,fonts)]
                    heights.append(max(*hh,self.h(basis(row,self.zh),80,11.5,True))+9)
                    penalty += sum((round(h/(sz*L))-1)*wt for h,sz,wt in zip(hh,fonts,(4,10,6,1)))
                costs = {j:80 for j in range(1,len(rows)) if peers(rows[j-1],rows[j])}
                parts = partition(heights,room,cap,costs)
                if parts:
                    plans.append(((len(parts),penalty*.8+(14-z)*3+sum(heights)*.012),parts,widths,fonts,heights))
            if plans and (len(min(plans,key=lambda p:p[0])[1])==1 or z<=12.5):
                break
        return min(plans,key=lambda p:p[0]) if plans else None

    def draw_table(self, rows, plan, top, room, section=None):
        _,parts,widths,fonts,heights = plan
        keys = ["name","value","comparison","note"]
        labels = self.tr(["读法","指标","数值","比较与口径","依据与限制"],
                         ["Read as","Measure","Value","Comparison","Context & scope"])
        has_basis = any(basis(m,False) not in ("Focus","Context") for m in rows)
        if not has_basis:
            widths = [w+d for w,d in zip(widths,(46,18,18,10))]
            labels = labels[1:]
        for a,b in parts:
            if section:
                self.page(section)
            y = top
            x = X
            self.rect(X,y,W,26,INK)
            for label,w in zip(labels,([92] if has_basis else [])+widths):
                self.text(x+8,y,w-14,label,11.5,WHITE,True,v=26)
                x += w
            y += 26
            gap = (room-sum(heights[a:b]))/(b-a)
            for j in range(a,b):
                m = rows[j]
                h = heights[j]+gap
                color, bg = {"alert":(RED,ROSE),"focus":(GREEN,MINT),"normal":(SUB,FOG)}[m["priority"]]
                self.rect(X,y,91 if has_basis else widths[0],h,bg)
                if m["priority"]!="normal":
                    self.rect(X,y,3.5,h,color)
                if has_basis:
                    self.text(X+8,y,80,basis(m,self.zh),11.5,color,True,v=h)
                x = X+(92 if has_basis else 0)
                for k,w,z in zip(keys,widths,fonts):
                    tone = (color if k=="value" and m["priority"]!="normal" else SUB if k=="note" else INK)
                    self.text(x+8,y,w-15,m[k],z,tone,k in ("name","value"),m["id"]+"."+k,v=h)
                    x += w
                y += h
                self.line(X,y,X+W,y)

    def evidence(self):
        rows = ordered(self.c)
        room = self.bottom-self.body-26
        plan = self.table_plan(rows,room)
        if not self.compact and (not plan or min(plan[3])<11):
            self.compact_frame()
            room = self.bottom-self.body-26
            plan = self.table_plan(rows,room)
        if plan:
            self.draw_table(rows,plan,self.body,room,self.tr("决策依据","Evidence review"))
        else:
            self.long_notes(rows,room)

    def node_metrics(self,g,i,z):
        n = g.nodes[i]
        owner_w = min(151,max(82,self.length(n["owner"],z-.5,True)*1.06+2))
        name_w = 394-owner_w
        top = max(self.h(n["name"],name_w,z+1.25,True),self.h(n["owner"],owner_w,z-.5,True))
        detail = self.h(n["detail"],404,z)
        left_h = top+detail+2
        edges = []
        for e in g.out[i]:
            target = g.nodes[e["to"]]["name"]
            if g.back(e):
                target = self.tr("返回 · ","Return · ")+target
            h = max(self.h(e["when"],150,z,True),self.h(pair(e),71,z,True),self.h(target,164,z))+5
            edges.append((e,h,target))
        h = max(left_h+8,sum(t[1] for t in edges)+4)
        return h,top,detail,owner_w,name_w,edges

    def handoffs(self,g,cap=3,section=None):
        room = self.bottom-self.body-26
        cuts = {j:80 for j in range(1,len(g.ids)) if g.rank[g.ids[j-1]]==g.rank[g.ids[j]]}
        options = []
        for z in (14,13.5,13,12.5,12,11.5,11,10.5,10,9.5):
            data = [self.node_metrics(g,i,z) for i in g.ids]
            parts = partition([v[0] for v in data],room,cap,cuts)
            if parts:
                options.append(((len(parts),-z),z,data,parts))
                if len(parts)==1 or z<=11.5:
                    break
        if not options or max(v[1] for v in options)<11.5:
            return self.condensed(g)
        _,z,data,parts = min(options,key=lambda p:p[0])
        if len(parts)==3:
            shorter = self.dense_plan(g,room,min_font=12)
            if shorter and len(shorter[-1])<len(parts):
                return self.condensed(g,shorter)
        for a,b in parts:
            self.page(section or self.tr("责任与流转路径","Handoff guide"))
            y = self.body
            self.rect(X,y,474,26,INK)
            self.rect(X+474,y,W-474,26,GREEN)
            labels = self.tr(["节点与操作","责任人","触发条件","路径","下一步"],
                             ["Step & instruction","Owner","Condition","Route","Next action"])
            for (x,w,al),label in zip([(48,250,"left"),(363,132,"right"),(518,150,"left"),(673,71,"center"),(754,164,"left")],labels):
                self.text(x,y,w,label,11.5,WHITE,True,a=al,v=26)
            y += 26
            slack = (room-sum(row[0] for row in data[a:b]))/(b-a)
            last_mid = None
            for j in range(a,b):
                i = g.ids[j]
                n = g.nodes[i]
                h,top,detail,ow,nw,edges = data[j]
                h += slack
                cy = y+h/2
                color = INK if n["type"]=="gate" else GREEN
                if n["type"]=="gate":
                    self.rect(X,y,474,h,FOG)
                if j>a and g.rank[i]==g.rank[g.ids[j-1]] and g.related(i,g.ids[j-1]):
                    self.line(X+6,last_mid,X+6,cy,GREEN,1.6)
                    for p in (last_mid,cy):
                        self.line(X+6,p,X+15,p,GREEN,1.6)
                last_mid = cy
                self.rect(X+15,cy-13,31,26,color)
                self.text(X+16,cy-13,29,i,self.fit(i,29,13,True),WHITE,True,i+".id","center",26)
                yy = y+(h-top-detail-2)/2
                self.text(91,yy,nw,n["name"],z+1.25,INK,True,i+".name",v=top)
                self.text(495-ow,yy,ow,n["owner"],z-.5,GREEN,True,i+".owner","right",top)
                self.text(91,yy+top+2,404,n["detail"],z,SUB,False,i+".detail")
                if not edges and n["type"]=="end":
                    self.text(518,y,382,self.tr("流程结束","End of process"),z,SUB,True,v=h)
                extra = (h-sum(e[1] for e in edges))/max(len(edges),1)
                yy = y
                for e,eh,target in edges:
                    hh = eh+extra
                    if g.back(e):
                        self.rect(506,yy,422,hh,ROSE)
                    color = RED if g.back(e) else GREEN
                    self.text(518,yy,150,e["when"],z,RED if g.back(e) else INK,True,e["id"]+".when",v=hh)
                    self.text(673,yy,71,pair(e),z,color,True,e["id"]+".pair","center",hh)
                    self.text(754,yy,164,target,z,color if g.back(e) else SUB,False,e["to"]+".name",v=hh)
                    if yy!=y:
                        self.line(516,yy,928,yy)
                    yy += hh
                self.line(506,y,506,y+h)
                y += h
                self.line(X,y,X+W,y)

    def process(self):
        self.handoffs(Graph(self.c))


    def dense_plan(self,g,room,min_font=9.5):
        """Measure the source instructions and all conditions, omitting only
        the *duplicate* destination name. IDs continue to index each action."""
        feasible = []
        penalties = {j:70 for j in range(1,len(g.ids)) if g.rank[g.ids[j-1]]==g.rank[g.ids[j]]}
        for z in (14,13.5,13,12.5,12,11.5,11,10.5,10,9.5):
            if z<min_font:
                break
            pw = max([64]+[self.length(pair(e),z,True)*1.07+1 for e in g.edges])
            for left in (545,580,505,615,465):
                text_w = left-58
                condition_w = W-left-pw-29
                rows = []
                for i in g.ids:
                    n = g.nodes[i]
                    ow = min(.42*text_w,max(65,self.length(n["owner"],z,True)*1.06+1))
                    nw = text_w-ow-11
                    top = max(self.h(n["name"],nw,z+.5,True),self.h(n["owner"],ow,z,True))
                    note = self.h(n["detail"],text_w,z)
                    branches = []
                    for e in g.out[i]:
                        text = e["when"]
                        if g.back(e):
                            text = self.tr("返回 · ","Return · ")+text
                        h = max(self.h(text,condition_w,z,True),z*L)+5
                        branches.append((e,text,h))
                    hh = max(28,top+note+8,sum(v[2] for v in branches)+3)
                    rows.append((hh,ow,nw,top,note,branches))
                heights = [r[0] for r in rows]
                parts = partition(heights,room,3,penalties)
                if parts:
                    loss = (len(parts),-z,sum(heights))
                    feasible.append((loss,z,left,pw,condition_w,rows,parts))
            if feasible and (z<=11.5 or min(v[0][0] for v in feasible)==1):
                break
        return min(feasible,key=lambda x:x[0]) if feasible else None

    def condensed(self,g,plan=None):
        room = self.bottom-self.body-26
        plan = plan or self.dense_plan(g,room)
        if not self.compact and (not plan or plan[1]<11):
            self.compact_frame()
            room = self.bottom-self.body-26
            plan = self.dense_plan(g,room)
        if not plan:
            return self.wide_steps(g,room)
        _,z,left,pw,cw,rows,parts = plan
        rx = X+left
        for a,b in parts:
            self.page(self.tr("操作与交接条件","Action & transition guide"))
            y = self.body
            self.rect(X,y,left,26,INK)
            self.rect(rx,y,W-left,26,GREEN)
            self.text(X+10,y,left-174,self.tr("编号与操作","Step & instruction"),11.5,WHITE,True,v=26)
            self.text(rx-142,y,131,self.tr("责任人","Owner"),11.5,WHITE,True,a="right",v=26)
            self.text(rx+10,y,cw,self.tr("流转条件","Condition"),11.5,WHITE,True,v=26)
            self.text(X+W-9-pw,y,pw,self.tr("去向","Route"),11.5,WHITE,True,a="center",v=26)
            y += 26
            extra = (room-sum(t[0] for t in rows[a:b]))/(b-a)
            for idx in range(a,b):
                i = g.ids[idx]
                n = g.nodes[i]
                h,ow,nw,top,note,edges = rows[idx]
                h += extra
                tone = INK if n["type"]=="gate" else GREEN
                if n["type"]=="gate":
                    self.rect(X,y,left,h,FOG)
                self.rect(X+8,y+h/2-11,30,22,tone)
                self.text(X+9,y,28,i,self.fit(i,28,13,True,11),WHITE,True,i+".id","center",h)
                yy = y+(h-top-note-2)/2
                self.text(X+47,yy,nw,n["name"],z+.5,INK,True,i+".name",v=top)
                self.text(rx-11-ow,yy,ow,n["owner"],z,GREEN,True,i+".owner","right",top)
                self.text(X+47,yy+top+2,left-58,n["detail"],z,SUB,False,i+".detail")
                yy = y
                if not edges and n["type"]=="end":
                    self.text(rx+10,y,W-left-20,self.tr("流程结束","End of process"),z,SUB,True,v=h)
                space = (h-sum(e[-1] for e in edges))/max(1,len(edges))
                for e,t,eh in edges:
                    eh += space
                    if g.back(e):
                        self.rect(rx,yy,W-left,eh,ROSE)
                    self.text(rx+10,yy,cw,t,z,RED if g.back(e) else INK,True,e["id"]+".when",v=eh)
                    self.text(X+W-9-pw,yy,pw,pair(e),z,RED if g.back(e) else GREEN,True,e["id"]+".pair","center",eh)
                    if yy>y:
                        self.line(rx+6,yy,X+W,yy)
                    yy += eh
                self.line(rx,y,rx,y+h)
                y += h
                self.line(X,y,X+W,y)

    def long_notes(self,rows,room):
        """Large prose fields can use a full line rather than a narrow cell."""
        for z in (12,11,10,9):
            heights = []
            for m in rows:
                first = max(self.h(m[k],w,z+dz,True) for k,w,dz in
                            (("name",361,.5),("value",206,1),("comparison",285,0)))
                heights.append((first+10+self.h(m["note"],W-23,z),first))
            parts = partition([x[0] for x in heights],room)
            if parts:
                break
        if not parts:
            raise ValueError("The full observations exceed three readable pages.")
        for a,b in parts:
            self.page(self.tr("口径与说明","Measures & qualifications"))
            y = self.body
            self.rect(X,y,W,26,INK)
            headings = self.tr(("指标与说明","数值","比较口径"),("Measure & scope","Value","Comparison"))
            for x,s in zip((X+11,X+383,X+601),headings):
                self.text(x,y,180,s,11.5,WHITE,True,v=26)
            y += 26
            pad = (room-sum(row[0] for row in heights[a:b]))/(b-a)
            for i in range(a,b):
                m = rows[i]
                hh,top = heights[i]
                yy = y+4+pad/2
                color = {"focus":GREEN,"alert":RED,"normal":INK}[m["priority"]]
                for x,k,w,dz in ((11,"name",361,.5),(383,"value",206,1),(601,"comparison",285,0)):
                    self.text(X+x,yy,w,m[k],z+dz,color if k=="value" else INK,True,m["id"]+"."+k,v=top)
                self.text(X+11,yy+top+2,W-23,m["note"],z,SUB,False,m["id"]+".note")
                y += hh+pad
                self.line(X,y,X+W,y)

    def wide_steps(self,g,room):
        # Last resort for unusually long instructions or high fan-out.
        # Keep each condition in the same row as its directed pair.
        records = []
        for i in g.ids:
            n = g.nodes[i]
            records.append((i+"   ·   "+n["name"]+"   ·   "+n["owner"],
                            [i+".id",i+".name",i+".owner"],n["detail"],[i+".detail"],None))
            for e in g.out[i]:
                records.append((pair(e),[e["id"]+".pair"],e["when"],[e["id"]+".when"],g.back(e)))
        for z in (11.5,11,10,9.5,9):
            heights = []
            for left,lr,right,rr,back in records:
                if back is None:
                    h = self.h(left,W-20,z,True)+self.h(right,W-20,z)+6
                else:
                    h = max(self.h(left,89,z,True),self.h(right,W-117,z))+4
                heights.append(h)
            cuts = {k:100 for k,r in enumerate(records) if r[-1] is not None}
            parts = partition(heights,room+26,3,cuts)
            if parts:
                break
        if not parts:
            return self.route_grid(g,room+26)
        for a,b in parts:
            self.page(self.tr("操作与流转","Instructions & routes"))
            y = self.body
            pad = (room+26-sum(heights[a:b]))/(b-a)
            for k in range(a,b):
                left,lr,right,rr,back = records[k]
                h = heights[k]+pad
                if back is None:
                    self.rect(X,y,W,h,FOG)
                    nh = self.text(X+10,y+3+pad/2,W-20,left,z,INK,True)
                    self.items[-1]["refs"] = lr
                    self.text(X+10,y+3+pad/2+nh,W-20,right,z,SUB,False,rr[0])
                else:
                    if back:
                        self.rect(X,y,W,h,ROSE)
                    self.text(X+10,y,89,left,z,RED if back else GREEN,True,lr[0],v=h)
                    self.text(X+106,y,W-117,right,z,INK,False,rr[0],v=h)
                y += h

    def grid_plan(self,g,room):
        """For an exceptionally dense graph, keep each source in a single
        band with up to three directed conditions per line below its name."""
        for z in (11.5,11,10.5,10,9.5,9):
            for columns in (2,3):
                w = W/columns
                pw = max([62]+[self.length(pair(e),z,True)*1.07+2 for e in g.edges])
                cw = w-pw-25
                rows = []
                for i in g.ids:
                    n = g.nodes[i]
                    title = "  ·  ".join((i,n["name"],n["owner"]))
                    h = self.h(title,W-20,z,True)+self.h(n["detail"],W-20,z)+8
                    choices = []
                    for k in range(0,len(g.out[i]),columns):
                        line = g.out[i][k:k+columns]
                        hh = max(self.h(e["when"],cw,z) for e in line)+5
                        choices.append((line,hh))
                    rows.append((h+sum(r[1] for r in choices),title,h,choices))
                parts = partition([r[0] for r in rows],room)
                if parts:
                    return parts,rows,z,w,pw,cw
        return None

    def route_grid(self,g,room):
        plan = self.grid_plan(g,room)
        if not plan:
            raise ValueError("The full set of conditions exceeds three readable pages.")
        parts,rows,z,w,pw,cw = plan
        for a,b in parts:
            self.page(self.tr("逐项操作与去向","Instructions & routes"))
            y = self.body
            extra = (room-sum(t[0] for t in rows[a:b]))/(b-a)
            for j in range(a,b):
                i = g.ids[j]
                _,title,h,choices = rows[j]
                self.rect(X,y,W,h+extra,FOG)
                yy = y+3+extra/2
                nh = self.text(X+10,yy,W-20,title,z,INK,True)
                self.items[-1]["refs"] = [i+".id",i+".name",i+".owner"]
                self.text(X+10,yy+nh+1,W-20,g.nodes[i]["detail"],z,SUB,False,i+".detail")
                y += h+extra
                for line,hh in choices:
                    for k,e in enumerate(line):
                        x = X+w*k
                        back = g.back(e)
                        if back:
                            self.rect(x,y,w,hh,ROSE)
                        self.text(x+9,y,pw,pair(e),z,RED if back else GREEN,True,e["id"]+".pair",v=hh)
                        self.text(x+pw+15,y,cw,e["when"],z,INK,False,e["id"]+".when",v=hh)
                    y += hh
                    self.line(X,y,X+W,y)
