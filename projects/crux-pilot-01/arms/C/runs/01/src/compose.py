"""A small template-based implementation of brief/1. Run with INPUT OUTPUT."""
import json
import re
import subprocess
import sys
from functools import lru_cache
from pathlib import Path
from PIL import ImageFont

INK, MUTED, TEAL, RULE = "132E43", "455D6B", "006B63", "D1DEE2"
RUST, LIGHT, PAPER = "A64222", "EBF2F3", "FEFEFC"
LEAD = 1.20


@lru_cache(None)
def face(family, bold, size):
    pattern = family + (":style=Bold" if bold else ":style=Regular")
    path = subprocess.check_output(["fc-match", "-f", "%{file}", pattern], text=True)
    return ImageFont.truetype(path, round(size*4))


def measure(s, family, bold, size):
    return face(family,bold,size).getlength(s)/4


def wrap(s, width, family, size, bold=False):
    """Wrap on words or CJK characters, falling back to characters for long tokens."""
    lines, line = [], ""
    def fits(t):
        return measure(t, family,bold,size) <= width*.968
    for tok in re.findall(r"[\u2e80-\u9fff，。·；：？！、（）]|[^\s\u2e80-\u9fff，。·；：？！、（）]+|\s+", s):
        joined = (line+tok).lstrip()
        if fits(joined):
            line = joined
            continue
        if line.strip():
            lines.append(line.rstrip())
        line = tok.lstrip()
        if not fits(line):
            line = ""
            for ch in tok:
                if line and not fits(line+ch):
                    lines.append(line)
                    line = ""
                line += ch
    if line.strip():
        lines.append(line.rstrip())
    return "\n".join(lines)


class Brief:
    def __init__(self, case):
        self.c = case
        self.zh = case["language"] == "zh"
        self.family = "Noto Sans CJK SC" if self.zh else "Lato"
        self.slides = []
        self.items = []

    def lines(self,s,w,size,bold=False):
        return wrap(s,w,self.family,size,bold)

    def height(self,s,w,size,bold=False):
        return (self.lines(s,w,size,bold).count("\n")+1)*size*LEAD

    def text(self,x,y,w,s,size=13,color=INK,bold=False,ref=None,align="left"):
        t = self.lines(s,w,size,bold)
        h = size*LEAD*(t.count("\n")+1)
        self.items.append(dict(kind="text",x=x,y=y,w=w,h=h+2,text=t,refs=[ref] if ref else [],
                               size=size,color=color,bold=bold,font=self.family,leading=LEAD,align=align))
        return h

    def rect(self,x,y,w,h,fill):
        self.items.append(dict(kind="rect",x=x,y=y,w=w,h=h,fill=fill))

    def header(self):
        case = self.c
        self.rect(0,0,960,5,TEAL)
        self.text(42,19,745,case["audience"],12,TEAL,True)
        title_size = 29
        while title_size > 22 and "\n" in self.lines(case["title"],876,title_size,True):
            title_size -= 1
        y = 41 + self.text(42,41,876,case["title"],title_size,INK,True,"title")
        y += 8
        y += self.text(42,y,876,case["decision"],16,INK,False,"decision")
        source_h = self.height(case["source"],790,11.5)
        note_h = self.height(case["caveat"],876,12)
        top = 540-18-source_h-note_h-15
        self.rect(42,top,876,1,RULE)
        self.text(42,top+7,876,case["caveat"],12,MUTED,False,"caveat")
        self.text(42,top+note_h+15,790,case["source"],11.5,MUTED,False,"source")
        return y+16, top-9

    def evidence(self,start,end):
        data = self.c["metrics"]
        index = 0
        columns = [(52,190,"name",13,True), (253,145,"value",14,True),
                   (409,153,"comparison",12.5,False), (573,335,"note",12.5,False)]
        labels = ["指标","本期","比较口径","备注"] if self.zh else ["Measure","Reading","Comparison","Context"]
        while index < len(data):
            self.page()
            self.rect(42,start,876,27,INK)
            for label,(x,w,*_) in zip(labels,columns):
                self.text(x,start+6,w,label,11.5,"FFFFFF",True)
            y = start+27
            group = []
            for row in data[index:]:
                h = max(self.height(row[key],w,sz,bold) for _,w,key,sz,bold in columns)+11
                if group and y+sum(p[0] for p in group)+h > end:
                    break
                group.append((h,row))
            slack = min(11, (end-y-sum(p[0] for p in group))/len(group))
            for j,(base,row) in enumerate(group):
                h = base+slack
                if j % 2:
                    self.rect(42,y,876,h,"F2F6F6")
                tone = {"alert":RUST,"focus":TEAL,"normal":INK}[row["priority"]]
                if tone != INK:
                    self.rect(42,y+5,3,h-10,tone)
                for x,w,key,sz,bold in columns:
                    ty = y + (h-self.height(row[key],w,sz,bold))/2
                    self.text(x,ty,w,row[key],sz,tone if key=="value" else (MUTED if key=="note" else INK),
                              bold,row["id"]+"."+key)
                self.rect(42,y+h-.6,876,.6,RULE)
                y += h
            index += len(group)

    def process(self,start,end):
        nodes, edges = self.c["nodes"], self.c["edges"]
        i = j = 0
        while i < len(nodes) or j < len(edges):
            self.page()
            if i < len(nodes):
                self.rect(42,start,520,27,INK)
                self.text(53,start+6,490,"步骤与负责人" if self.zh else "Steps and owners",11.5,"FFFFFF",True)
            if j < len(edges):
                self.rect(581,start,337,27,TEAL)
                self.text(592,start+6,310,"流转条件" if self.zh else "Transitions",11.5,"FFFFFF",True)
            y = start+27
            while i < len(nodes):
                n = nodes[i]
                p = n["id"]+"."
                top = max(self.height(n["name"],305,14,True),self.height(n["owner"],150,12))
                h = top + self.height(n["detail"],463,12.5)+14
                if y+h > end and y > start+27:
                    break
                tone = RUST if n["type"]=="gate" else TEAL
                self.rect(45,y+7,27,26,LIGHT)
                self.text(45,y+12,27,n["id"],12,tone,True,p+"id","center")
                self.text(86,y+6,305,n["name"],14,INK,True,p+"name")
                self.text(404,y+7,150,n["owner"],12,tone,False,p+"owner","right")
                self.text(86,y+7+top,463,n["detail"],12.5,MUTED,False,p+"detail")
                self.rect(42,y+h-.6,520,.6,RULE)
                y += h
                i += 1
            y = start+27
            while j < len(edges):
                e = edges[j]
                p = e["id"]+"."
                h = max(31, self.height(e["when"],235,12.5)+13)
                if y+h > end and y > start+27:
                    break
                self.text(592,y+6,75,e["from"]+" → "+e["to"],13,TEAL,True,p+"pair")
                self.text(673,y+6,235,e["when"],12.5,INK,False,p+"when")
                self.rect(581,y+h-.6,337,.6,RULE)
                y += h
                j += 1

    def page(self):
        self.items = list(self.frame)
        self.slides.append(dict(background=PAPER,items=self.items))

    def make(self):
        start,end = self.header()
        self.frame = self.items
        if self.c["kind"]=="evidence":
            self.evidence(start,end)
        else:
            self.process(start,end)
        for i,page in enumerate(self.slides,1):
            self.items = page["items"]
            self.text(839,540-18-self.height(self.c["source"],790,11.5),79,
                      f"{i} / {len(self.slides)}",11.5,MUTED,True,align="right")
        return dict(schema="scene/1",slides=self.slides)


def compose(case):
    return Brief(case).make()


if __name__ == "__main__":
    src, dest = map(Path,sys.argv[1:])
    dest.write_text(json.dumps(compose(json.loads(src.read_text())), ensure_ascii=False, indent=2)+"\n")
