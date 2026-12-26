"""Pack many independent conditions per step without splitting a step."""
from dataclasses import dataclass
from itertools import combinations

from graph import Rail, direction
from layout import INK, TEAL, SLATE, RUST, LINE, PALE, TINT, CREAM


@dataclass
class Band:
    key: str
    fields: list
    title_h: float
    rows: list
    height: float


class Directory:
    """Contiguous groups of steps with a grid of outgoing pairs under each."""
    view = "directory"

    def __init__(self, d, g, f, size):
        self.f, self.g, self.s = f, g, size
        self.rail = Rail(d,g,g.ids,diagram=False,dense=True)
        self.head = 22.
        self.nw = f.w*.245
        self.ow = f.w*.154
        self.start = self.rail.w
        self.dx = self.start+self.nw+self.ow+22
        self.cols = [(self.start,self.nw,"name",size+.5,True),
                     (self.start+self.nw+11,self.ow,"owner",size,True),
                     (self.dx,f.w-self.dx-9,"detail",size,False)]
        self.bands = []
        for k in g.ids:
            node = g.nodes[k]
            parts = [d.block(node[field],w,sz,bold)
                     for x,w,field,sz,bold in self.cols]
            th = max(22,max(t.h for t in parts))+6
            links = g.outgoing[k]
            variants = []
            for columns in range(1,min(3,len(links))+1):
                w = f.w/columns
                pw = max(d.width(direction(e),size,True) for e in links)+4
                slots = []
                for j in range(0,len(links),columns):
                    group = []
                    for e in links[j:j+columns]:
                        cond = d.block(e["when"],w-pw-26,size)
                        mark = d.block(direction(e),pw,size,True)
                        group.append((e,mark,cond))
                    h = max(max(p.h,c.h) for _,p,c in group)+6
                    slots.append((group,h,w))
                variants.append((sum(row[1] for row in slots), columns,slots))
            bh,_,rows = min(variants) if variants else (0,0,[])
            self.bands.append(Band(k,parts,th,rows,th+bh+5))
        self.set_rows(self.bands)

    def set_rows(self, bands):
        self.bands = bands
        self.ids = [t.key for t in bands]
        self.h = self.head + sum(b.height for b in bands)

    def draw(self,d,page,total):
        f, s = self.f,self.s
        f.draw(d.tr("Conditions by step","各步骤流转条件"),page,total)
        x, y = f.x, f.start
        pad = max(0., (f.h-self.h)/len(self.bands))
        labels = [d.tr("Step","步骤"), d.tr("Owner","负责人"), d.tr("Instructions","操作要点")]
        for (at,w,*_),label in zip(self.cols,labels):
            d.text(x+at,y+self.head/2,w,label,max(11,s-.5),SLATE,True)
        y += self.head
        for b in self.bands:
            h = b.title_h+pad*.45
            color = TINT if self.g.nodes[b.key]["type"]=="gate" else PALE
            d.rect(x,y,f.w,h,color)
            self.rail.badge(d,x+self.start/2,y+h/2,b.key)
            for j, (cell, (at,_,field,*_)) in enumerate(zip(b.fields,self.cols)):
                d.center_y(x+at,y+h/2,cell,(INK,TEAL,SLATE)[j],b.key+"."+field)
            y += h
            for group,sh,w in b.rows:
                for j,(e,pair,when) in enumerate(group):
                    z = x+j*w
                    back = e["id"] in self.g.back
                    if back:
                        d.rect(z,y,w,sh,CREAM)
                    if j:
                        d.line(z,y,z,y+sh,LINE)
                    d.center_y(z+8,y+sh/2,pair,RUST if back else TEAL,e["id"]+".pair")
                    d.center_y(z+pair.width+16,y+sh/2,when,RUST if back else INK,e["id"]+".when")
                y += sh
                d.line(x,y,x+f.w,y,LINE,.65)
            y += 5+pad*.55


def packed(d, g, f):
    """Use the fewest pages that preserve readable type and whole steps."""
    from copy import copy
    n = len(g.ids)
    for size in (13,12,11,10,9.5):
        sheet = Directory(d,g,f,size)
        choices = []
        for pages in (1,2,3):
            for cuts in combinations(range(1,n),pages-1):
                bounds = (0,*cuts,n)
                groups = [sheet.bands[a:b] for a,b in zip(bounds,bounds[1:])]
                heights = [sheet.head+sum(r.height for r in band) for band in groups]
                if max(heights) <= f.h:
                    choices.append((max(heights)-min(heights),groups))
            if choices:
                result = []
                for bands in min(choices,key=lambda x:x[0])[1]:
                    p = copy(sheet)
                    p.set_rows(bands)
                    result.append(p)
                return result
    return None
