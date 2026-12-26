"""Type measurement and the common decision / qualification frame. Units are pt."""
import re
import subprocess
from functools import lru_cache
from itertools import combinations
from PIL import ImageFont

INK, SUB, RULE = "102E42", "3E5666", "CAD9DD"
GREEN, MINT, BLUE, FOG = "00655E", "E3F3ED", "205B83", "EFF4F7"
RED, ROSE, GOLD, CREAM = "973C28", "FDF0E9", "75460C", "FFF3DB"
WHITE = "FFFFFF"
X, W = 32, 896
L = 1.20

@lru_cache(None)
def font_file(name, bold):
    query = name + (":style=Bold" if bold else ":style=Regular")
    filename, index = subprocess.check_output(
        ["fc-match", "-f", "%{file}\n%{index}", query], text=True).splitlines()
    return filename, int(index) & 65535


@lru_cache(96)
def face(name, bold, size):
    filename, index = font_file(name, bold)
    return ImageFont.truetype(filename, round(size*4), index=index)


@lru_cache(50000)
def width(s, font, z, b):
    # Latin faces in the exporter use Noto Sans for East Asian runs.
    # Measuring their missing-glyph box instead can hide a wide overrun.
    if font=="Lato" and ASIAN.search(s):
        return sum(face("Noto Sans CJK SC" if ASIAN.match(part) else font,b,z).getlength(part)
                   for part in ASIAN.split(s) if part)/4
    return face(font, b, z).getlength(s)/4


# Chinese punctuation stays with the preceding word. A sign stays with its
# number. Preserve the original spelling of values (including percent and pp).
ASIAN = re.compile(r"([\u2e80-\u9fff\uff00-\uffef\u3000-\u303f]+)")
# Keep the sign, currency, value and unit together where physically possible.
# The last alternative preserves arbitrary words and unknown units.
ROUTE = r"[A-Za-z0-9\u4e00-\u9fff]{1,2}\s*→\s*[A-Za-z0-9\u4e00-\u9fff]{1,2}"
NUMBER = r"(?:[≤≥<>+±−-]=?\s*)?(?:[$€£¥￥]\s*)?\d+(?:[.,:]\d+)*"
UNIT = (r"(?:万元|亿元|元|亿美元|个百分点|个基点|小时|分钟|秒钟|[次页年夜日天周月例箱人件辆台吨份户]"
        r"|(?:pp|bps|kWh|mg|kg|ms|min|hr|hrs|km|mL|ml|ML|USD|RMB|CNY|EUR|mm|cm|k|m|M|bn)"
        r"(?:/[A-Za-z]+)?(?![A-Za-z])|[%‰℃])")
VALUE = (r"(?<![A-Za-z0-9])"+NUMBER+r"(?:\s*[–—～至]\s*"+NUMBER+r")?"
         r"(?:\s*"+UNIT+r")?(?![\dA-Za-z])")
TOKEN = re.compile(ROUTE+"|"+VALUE+
        r"|[\u2e80-\u9fff，。·；：？！、（）《》【】]|[^\s\u2e80-\u9fff，。·；：？！、（）《》【】]+|\s+")
CLOSE = "，。；：？！、）》】,.!?:;%)"
OPEN = "（《【("


@lru_cache(24000)
def wrap(text, w, font, z, b):
    text = " ".join(text.split())
    limit = w * .958
    def fits(s):
        return width(s, font, z, b) <= limit
    if fits(text):
        return text
    lines, line = [], ""
    units = []
    for token in TOKEN.findall(text):
        if (token[0] in CLOSE and units and not units[-1].isspace()
                and fits(units[-1]+token)):
            units[-1] += token
        else:
            units.append(token)
    for token in units:
        if token.isspace():
            line += " "
            continue
        if fits(line + token):
            line += token
            continue
        old, line = line.rstrip(), token
        if len(old)>1 and (token[0] in CLOSE or old[-1] in OPEN):
            cut = len(old)-1
            while cut > 0 and old[cut] in CLOSE:
                cut -= 1
            line = old[cut:] + token
            old = old[:cut].rstrip()
        if old:
            lines.append(old)
        if not fits(line):
            long, line = line, ""
            for ch in long:
                if line and not fits(line+ch):
                    lines.append(line.rstrip())
                    line = ""
                if line or not ch.isspace():
                    line += ch
    if line.strip():
        lines.append(line.rstrip())
    if len(lines)>1 and len(lines[-1])<12:
        # Rebalance a short last line without splitting an English word.
        a, t = lines[-2:]
        if " " in a and not re.search(r"[\u4e00-\u9fff]", a[-1]):
            left, right = a.rsplit(" ",1)
            if (len(left)>len(t) and not re.search(r"[0-9→−±+£¥$€-]",right+left[-1:])
                    and fits(right+" "+t)):
                lines[-2:] = [left, right+" "+t]
        elif (len(a)>6 and len(t)<3 and re.search(r"[\u4e00-\u9fff]{3}$",a)
              and not a[-4].isspace() and not a[-4].isdigit() and fits(a[-3:]+t)):
            lines[-2:] = [a[:-3], a[-3:]+t]
    return "\n".join(line.strip() for line in lines if line.strip())


def partition(heights, room, cap=3, costs=None):
    """Fewest feasible pages, then avoid cutting groups and one-row tails."""
    n = len(heights)
    for count in range(1, min(n,cap)+1):
        best = None
        for cuts in combinations(range(1,n),count-1):
            limits = (0,)+cuts+(n,)
            parts = list(zip(limits,limits[1:]))
            sums = [sum(heights[a:b]) for a,b in parts]
            if max(sums)>room+.01:
                continue
            loss = max(sums)-min(sums)+sum(45 for a,b in parts if b-a==1)
            if costs:
                loss += sum(costs.get(i,0) for i in cuts)
            if best is None or loss<best[0]:
                best = loss,parts
        if best:
            return best[1]
    return None


class Canvas:
    def __init__(self, case):
        self.c = case
        self.zh = case["language"] == "zh"
        self.font = "Noto Sans CJK SC" if self.zh else "Lato"
        self.slides = []
        self.items = []
        self.compact = False
        self.body, self.bottom = self.frame()
        self.base = list(self.items)
        if self.bottom-self.body<250:
            self.compact_frame()

    def tr(self, zh, en):
        return zh if self.zh else en

    def lines(self, s, w, z, b=False):
        return wrap(s, round(w,2), self.font, z, bool(b))

    def length(self, s, z, b=False):
        return width(s,self.font,z,bool(b))

    def h(self, s, w, z, b=False):
        return (self.lines(s,w,z,b).count("\n")+1)*z*L

    def fit(self, s, w, z, b=False, floor=11.5, lines=1):
        while z>floor and self.lines(s,w,z,b).count("\n")>=lines:
            z = max(floor,z-.5)
        return z

    def text(self,x,y,w,s,z=13,c=INK,b=False,r=None,a="left",v=None):
        value = self.lines(s,w,z,b)
        h = (value.count("\n")+1)*z*L
        if v is not None:
            y += (v-h)/2
        self.items.append(dict(kind="text",x=x,y=y,w=w,h=h+2,text=value,
                               size=z,color=c,bold=bool(b),align=a,font=self.font,
                               refs=[r] if r else [],leading=L))
        return h

    def rect(self,x,y,w,h,color,border=None,weight=1,k="rect"):
        obj = dict(kind=k,x=x,y=y,w=w,h=h,fill=color)
        if border:
            obj.update(stroke=border,weight=weight)
        self.items.append(obj)

    def line(self,x,y,x2,y2,color=RULE,weight=.8):
        self.items.append(dict(kind="line",x=x,y=y,x2=x2,y2=y2,stroke=color,weight=weight))

    def poly(self,points,color):
        self.items.append(dict(kind="polygon",points=[list(p) for p in points],fill=color))

    def frame(self):
        c = self.c
        process = c['kind']=='process'
        self.rect(X,16,19,3.5,GREEN)
        audience_h = self.text(X+27,9,600,c["audience"],self.fit(c["audience"],600,12,True),GREEN,True)
        y = max(28,13+audience_h)
        z = self.fit(c["title"],W,26 if not self.zh else 24,True,20)
        y += self.text(X,y,W,c['title'],z,INK,True,"title")+8
        label = self.tr("执行要求" if process else "行动建议","Directive" if process else "Decision")
        if process and re.search(r"applicants?|申请人|申报人",c["audience"],re.I):
            label = self.tr("申请要点","How to apply")
        z = self.fit(c["decision"],W-109,17.5,True,15.5)
        h = self.h(c["decision"],W-109,z,True) + 16
        self.rect(X,y,W,h,MINT)
        self.rect(X,y,83,h,GREEN)
        self.text(X+3,y,77,label,self.fit(label,77,13,True),WHITE,True,a="center",v=h)
        self.text(X+96,y,W-109,c["decision"],z,INK,True,"decision",v=h)
        sy = 529-self.h(c["source"],W-86,11.5)
        self.text(X,sy,W-86,c["source"],11.5,SUB,False,"source")
        self.folio = sy
        z = self.fit(c["caveat"],W-102,13.5,False,13)
        h2 = self.h(c["caveat"],W-102,z)+14
        bottom = sy-8-h2
        self.rect(X,bottom,W,h2,CREAM)
        self.rect(X,bottom,3,h2,GOLD)
        label = self.tr("例外处置" if process else "口径限制","Exception" if process else "Limits")
        self.text(X+11,bottom,74,label,12.5,GOLD,True,v=h2)
        self.text(X+90,bottom,W-102,c["caveat"],z,INK,False,"caveat",v=h2)
        return y+h+12, bottom-11

    def compact_frame(self):
        """Reclaim repeated furniture before shrinking any critical evidence."""
        self.compact = True
        self.items = []
        c = self.c
        z = self.fit(c["title"],W,21,True,16,2)
        y = 8+self.text(X,8,W,c["title"],z,INK,True,"title")+5
        z = self.fit(c["decision"],W-22,15,True,12.5,2)
        hh = self.h(c["decision"],W-22,z,True)+10
        self.rect(X,y,W,hh,MINT)
        self.rect(X,y,3,hh,GREEN)
        self.text(X+11,y,W-22,c["decision"],z,INK,True,"decision",v=hh)
        source_z = self.fit(c["source"],W-75,11.5,False,11,2)
        self.folio = 532-self.h(c["source"],W-75,source_z)
        self.text(X,self.folio,W-75,c["source"],source_z,SUB,False,"source")
        cz = self.fit(c["caveat"],W-22,12.5,False,11.5,2)
        fh = self.h(c["caveat"],W-22,cz)+9
        footer = self.folio-5-fh
        self.rect(X,footer,W,fh,CREAM)
        self.rect(X,footer,3,fh,GOLD)
        self.text(X+11,footer,W-22,c["caveat"],cz,INK,False,"caveat",v=fh)
        self.body,self.bottom = y+7,footer-7
        self.base = list(self.items)

    def page(self, key):
        self.items = list(self.base)
        self.slides.append(dict(background=WHITE,items=self.items))
        if not self.compact:
            self.text(X+W-265,9,265,key,self.fit(key,265,12,True),SUB,True,a="right")

    def make(self):
        (self.evidence if self.c['kind']=="evidence" else self.process)()
        for i,page in enumerate(self.slides,1):
            self.items = page["items"]
            self.text(X+W-70,self.folio,70,f"{i} / {len(self.slides)}",11.5,SUB,True,a="right")
        return dict(schema="scene/1",slides=self.slides)

