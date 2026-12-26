"""Reflow very long records without separating related source fields.

Normally the diagram or aligned register is clearer. If a long detail becomes
a tall, narrow column, let it span the row. Keep all its transitions below it.
"""
from dataclasses import dataclass
from analysis import cut_costs, pair, priority, split_rows
from surface import Page, Type, LEFT, RIGHT, WIDTH, INK, GRAY, SUB, SEA, RUST, LILAC


@dataclass
class Cell:
    label: Type
    x: float
    ink: str
    key: str
    align: str = "left"


@dataclass
class Strip:
    cells: list

    @property
    def height(self):
        return max(c.label.h for c in self.cells)


def text_cell(p, row, field, x, w, size, ink, bold=False, align="left"):
    text = pair(row) if field=="pair" else row[field]
    label=p.label(text,w,size,bold,lead=1.15)
    return Cell(label,x,ink,row["id"]+"."+field,align)


def data_block(p,m,size,widths):
    ink=(RUST,SEA,INK)[priority(m)]
    a,b,c=widths
    return [
        Strip([text_cell(p,m,"name",10,a,size if a>475 else size+.5,INK,True),
               text_cell(p,m,"value",22+a,b,size+1,ink,True),
               text_cell(p,m,"comparison",34+a+b,c,size,INK,True)]),
        Strip([text_cell(p,m,"note",10,876,size,SUB)])
    ]


def edge_strips(p, g, v, size, count):
    lines=[]
    edges=g.outgoing[v]
    span=860/count
    for j in range(0,len(edges),count):
        cells=[]
        for k,edge in enumerate(edges[j:j+count]):
            x=28+span*k
            ink=RUST if g.back(edge) else SEA
            cells.append(text_cell(p,edge,"pair",x,70,size,ink,True,"center"))
            cells.append(text_cell(p,edge,"when",x+74,span-83,size,ink))
        lines.append(Strip(cells))
    return lines


def step_block(p,g,v,size):
    n=g.nodes[v]
    base=[
        Strip([text_cell(p,n,"id",5,35,size+.5,SEA,True,"center"),
               text_cell(p,n,"name",49,513,size+.5,INK,True),
               text_cell(p,n,"owner",573,310,size,SEA,True,"right")]),
        Strip([text_cell(p,n,"detail",49,834,size,SUB)])
    ]
    if not g.outgoing[v]:
        return base
    possibilities=[edge_strips(p,g,v,size,count)
                   for count in range(1,min(len(g.outgoing[v]),3)+1)]
    return base+min(possibilities,key=lambda rows:sum(row.height+2 for row in rows))


def layout(p,graph,data,size,limit=3):
    widths=[None] if graph else [(338,210,304),(420,185,247),(485,200,167),
                                    (512,162,178),(523,171,158),(251,278,323),(290,185,377)]
    options=[]
    costs=cut_costs(data,graph)
    for columns in widths:
        records=[]
        for item in data:
            strips=step_block(p,graph,item,size) if graph else data_block(p,item,size,columns)
            h=sum(s.height+2 for s in strips)+5
            records.append((h,strips))
        heights=[h for h,_ in records]
        cuts=split_rows(heights,p.room-21,limit,costs)
        # Avoid breaking currency strings when two allocations fit.
        split=0 if graph else sum(row[0].cells[1].label.text.count("\n") for h,row in records)
        options.append(((len(cuts) if cuts else 10,split,sum(heights)), records,cuts))
    _,records,cuts=min(options,key=lambda a:a[0])
    return records,cuts


def reflow(c, graph, data, limit, minimum=9):
    base=Page(c).frame(compact=True)
    for size in (13,12.5,12,11.5,11,10.5,10,9.5,9):
        if size<minimum:
            break
        records,cuts=layout(base,graph,data,size,limit)
        if not cuts:
            continue
        pages=[]
        for a,b in cuts:
            p=Page(c).frame(compact=True)
            pages.append(p)
            if graph:
                columns=[(8,400,p.tr("Step, instructions and routes","步骤、核对项与流转条件")),
                         (573,310,p.tr("Owner","负责人"))]
            else:
                titles=[p.tr("Measure and notes","指标与说明"),p.tr("Reading","读数"),
                        p.tr("Comparison or basis","比较与口径")]
                columns=[(cell.x,cell.label.w,title) for cell,title in zip(records[a][1][0].cells,titles)]
            p.rect(LEFT,p.top,WIDTH,21,GRAY)
            for x,w,txt in columns:
                p.text(LEFT+x,p.top,w,txt,11.5,SUB,True,span=21,
                       align="right" if graph and x>500 else "left")
            y=p.top+21
            extra=(p.room-21-sum(h for h,_ in records[a:b]))/(b-a)
            for i,(h,strips) in enumerate(records[a:b],a):
                ht=h+extra
                gate=graph and graph.nodes[data[i]]["type"]=="gate"
                if gate:
                    p.rect(LEFT,y,WIDTH,ht,LILAC)
                if not graph and priority(data[i])==0:
                    p.rect(LEFT,y+2,3,ht-4,RUST)
                start=y+3+extra/2
                for strip in strips:
                    for cell in strip.cells:
                        p.put(cell.label,LEFT+cell.x,start,cell.ink,cell.key,cell.align,strip.height)
                    start+=strip.height+2
                y+=ht
                p.line(LEFT,y,RIGHT,y)
        return pages
    return None
