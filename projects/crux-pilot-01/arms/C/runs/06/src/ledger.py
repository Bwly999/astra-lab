"""Route A: a source-linked evidence ledger and an atomic handoff table."""
from layout import Canvas, X, W, L, INK, SUB, RULE, WHITE, MINT, GREEN, FOG, BLUE, ROSE, RED, partition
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
        for a,b in parts:
            if section:
                self.page(section)
            y = top
            x = X
            self.rect(X,y,W,26,INK)
            for label,w in zip(labels,[92]+widths):
                self.text(x+8,y,w-14,label,11.5,WHITE,True,v=26)
                x += w
            y += 26
            gap = (room-sum(heights[a:b]))/(b-a)
            for j in range(a,b):
                m = rows[j]
                h = heights[j]+gap
                color, bg = {"alert":(RED,ROSE),"focus":(GREEN,MINT),"normal":(SUB,FOG)}[m["priority"]]
                self.rect(X,y,91,h,bg)
                if m["priority"]!="normal":
                    self.rect(X,y,3.5,h,color)
                self.text(X+8,y,80,basis(m,self.zh),11.5,color,True,v=h)
                x = X+92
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
        self.draw_table(rows,plan,self.body,room,self.tr("决策依据","Evidence review"))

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
                target = self.tr("返回","Return to ")+target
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
        if not options:
            raise ValueError("Handoffs exceed page budget")
        _,z,data,parts = min(options,key=lambda p:p[0])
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

