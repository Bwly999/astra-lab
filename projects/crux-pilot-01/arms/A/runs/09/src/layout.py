"""Typography and editable scene primitives shared by the two brief types."""
from bisect import bisect_right
from dataclasses import dataclass
from functools import lru_cache
import re
import subprocess
import unicodedata

from PIL import ImageFont

INK, NAVY, SLATE = "142C40", "12344A", "374F61"
BLUE, TEAL, MINT = "145575", "00645C", "B0EDDF"
RUST, OCHRE, PLUM = "A13E1B", "894108", "664089"
PALE, TINT, CREAM, LILAC = "EFF4F6", "E6F4F1", "FFF1E2", "F3EFF9"
LINE, WHITE = "CAD9DE", "FFFFFF"
SANS, CJK = "Lato", "Noto Sans CJK SC"
EAST = re.compile(r"[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]")
OPEN = "([{‘“《〈【（〔「『"
CLOSE = ",.!?:;)]}’”。、，：！？；）】》〉〕」』%‰"
# Do not separate a sign from its value, or leave the closing punctuation
# of a Chinese phrase at the left margin.
TOKEN = re.compile(r"\s+|个百分点|百分点|万元|亿元|小时|分钟|公里|[\u2e80-\u9fff\uff00-\uffef“”‘’]|[^\s\u2e80-\u9fff\uff00-\uffef“”‘’]+")
UNITS = re.compile(
    r"^(?:pp|bps|ppt|min(?:utes?)?|hrs?|hours?|days?|weeks?|months?|years?|"
    r"kg|km|ms|kwh|kg/d|mi|tonnes?|个百分点|百分点|万元|亿元|小时|分钟|公里|次|件|天|人|例|箱|条|万|元|个|分|吨|年|月|周|户|台|项|%)[.,;:，。]?$", re.I
)


@lru_cache(None)
def font(family, bold):
    pattern = family + (":style=Bold" if bold else ":style=Regular")
    result = subprocess.check_output(
        ["fc-match", "-f", "%{file}\n%{index}", pattern], text=True
    )
    path, index = result.splitlines()
    return ImageFont.truetype(path, 128, index=int(index) & 0xffff)


@lru_cache(32000)
def em(text, family, bold):
    """Use a fixed, large em so layout searches need not reopen fonts."""
    width = font(family, bold).getlength(text) / 128.
    if family == CJK:
        # Office also inserts about a quarter em between Latin and Asian runs.
        chars = "".join(text.split())
        runs = [bool(EAST.fullmatch(c)) for c in chars]
        width += .25 * sum(a != b for a, b in zip(runs, runs[1:]))
    return width


def clean(s):
    return " ".join(str(s).split())


@lru_cache(8000)
def units(s):
    out, space = [], ""
    for token in TOKEN.findall(s):
        if token.isspace():
            space = " "
            continue
        if out and (token[0] in CLOSE or out[-1][-1] in OPEN or
                    (out[-1][-1].isdigit() and UNITS.fullmatch(token)) or
                    (out[-1].strip() in ("±", "≤", "≥", ">", "<", "+", "−", "$", "€", "¥", "£"))):
            out[-1] += space + token
        else:
            out.append(space + token)
        space = ""
    return tuple(out)


@lru_cache(1024)
def metrics(words, family, bold):
    # Cumulative widths are independent of the possible column widths and
    # font sizes. Reuse these across all the alternatives considered.
    advance = [0.]
    origin = []
    prev = None
    for word in words:
        first = word.lstrip()
        if family == CJK and prev is not None:
            join = .25 if bool(EAST.match(prev)) != bool(EAST.match(first[:1])) else 0.
        else:
            join = 0.
        width = em(first, family, bold)
        start = advance[-1] + join + (em(" ", family, bold) if word.startswith(" ") else 0.)
        origin.append(start)
        advance.append(start+width)
        prev = word[-1]
    return origin, advance


@lru_cache(24000)
def wrap(s, w, family, size, bold, balance):
    budget = max(1., (w * .977 - .6) / size)
    if em(s, family, bold) <= budget:
        return s
    # Round down to a fraction of an em so nearby layouts can reuse breaks.
    return break_lines(s, int(budget*16)/16., family, bold, balance)


@lru_cache(16000)
def break_lines(s, budget, family, bold, balance):
    words = []
    for atom in units(s):
        if em(atom.lstrip(), family, bold) <= budget:
            words.append(atom)
            continue
        # A long unbroken label still has to be readable.
        chunk = ""
        for ch in atom:
            if (chunk.strip() and not unicodedata.combining(ch) and
                    em((chunk + ch).lstrip(), family, bold) > budget):
                words.append(chunk)
                chunk = ""
            chunk += ch
        if chunk:
            words.append(chunk)
    origin, advance = metrics(tuple(words), family, bold)
    n = len(words)
    # Minimize line count first, then raggedness and awkward breaks. Once
    # the remainder needs another line, no earlier cut can improve the fit.
    heights = [n+1]*n + [0]
    costs = [float("inf")] * n + [0.]
    cuts = [n] * n
    for i in range(n - 1, -1, -1):
        stop = max(i+1, bisect_right(advance, origin[i]+budget+1e-6)-1)
        for j in range(stop, i, -1):
            height = 1 + heights[j]
            if height > heights[i]:
                break
            ratio = (advance[j]-origin[i]) / budget
            last = j == n
            rag = (1 - ratio)**2
            if not balance and last:
                rag *= .38
            if last and ratio < .24:
                rag += .28
            if not last and words[j-1][-1] in ".!?;。！？；":
                rag -= .22
            elif not last and words[j-1][-1] in ",，、:":
                rag -= .1
            cost = rag + costs[j]
            if cost < costs[i]:
                costs[i], cuts[i], heights[i] = cost, j, height
    lines, i = [], 0
    while i < n:
        lines.append("".join(words[i:cuts[i]]).strip())
        i = cuts[i]
    return "\n".join(lines)


@dataclass(frozen=True)
class Block:
    value: str
    width: float
    size: float
    bold: bool
    family: str
    lead: float

    @property
    def count(self):
        return self.value.count("\n") + 1

    @property
    def h(self):
        return self.count * self.size * self.lead

    @property
    def used(self):
        return max(em(t, self.family, self.bold) for t in self.value.split("\n")) * self.size


def sequence(start, end, step=.5):
    while start >= end - .001:
        yield round(start, 2)
        start -= step


class Deck:
    def __init__(self, case):
        self.case = case
        self.zh = case["language"] == "zh"
        self.process = case["kind"] == "process"
        self.slides = []
        self.items = []

    def tr(self, en, zh):
        return zh if self.zh else en

    def family(self, text):
        return CJK if self.zh or EAST.search(text) else SANS

    def measure(self, text, size, bold=False):
        text = clean(text)
        return em(text, self.family(text), bold) * size

    def width(self, text, size, bold=False):
        return (self.measure(text, size, bold) + .8)/.977

    def block(self, text, width, size, bold=False, *, balance=False, lead=None):
        text = clean(text)
        family = self.family(text)
        size = round(size, 2)
        lead = lead or (1.21 if family == CJK else 1.16)
        value = wrap(text, round(width, 3), family, size, bold, balance)
        return Block(value, width, size, bold, family, lead)

    def fit(self, text, width, top, bottom, bold=False, *, lines=1, balance=True, lead=None):
        if lines == 1:
            em_width = self.measure(text, 1., bold)
            for size in sequence(top, bottom):
                if em_width*size <= width*.977-.6:
                    return self.block(text, width, size, bold, balance=balance, lead=lead)
        else:
            for size in sequence(top, bottom):
                b = self.block(text, width, size, bold, balance=balance, lead=lead)
                if b.count <= lines:
                    return b
        return self.block(text, width, bottom, bold, balance=balance, lead=lead)

    def put(self, x, y, block, color=INK, ref=None, align="left"):
        self.items.append(dict(kind="text", x=round(x, 3), y=round(y, 3),
                               w=round(block.width, 3), h=round(block.h+1.25, 3),
                               text=block.value, refs=[ref] if ref else [],
                               size=block.size, color=color, bold=block.bold,
                               font=block.family, leading=block.lead, align=align))

    def center_y(self, x, center, block, color=INK, ref=None, align="left"):
        self.put(x, center - block.h / 2, block, color, ref, align)

    def text(self, x, cy, w, text, size, color=INK, bold=False, ref=None, align="left"):
        self.center_y(x, cy, self.block(text, w, size, bold), color, ref, align)

    def rect(self, x, y, w, h, fill, stroke=None, weight=1, kind="rect"):
        item = dict(kind=kind, x=round(x, 3), y=round(y, 3),
                    w=round(w, 3), h=round(h, 3), fill=fill)
        if stroke:
            item.update(stroke=stroke, weight=weight)
        self.items.append(item)

    def line(self, x1, y1, x2, y2, color=LINE, weight=.8):
        if abs(x1 - x2) + abs(y1 - y2) < .02:
            return
        self.items.append(dict(kind="line", x=x1, y=y1, x2=x2, y2=y2,
                               stroke=color, weight=weight))

    def poly(self, coords, fill):
        self.items.append(dict(kind="polygon", points=[[x, y] for x, y in coords], fill=fill))

    def arrow(self, points, color, weight=1.5, tip=5.):
        """A bent line and a real, editable arrowhead at the destination."""
        x, y = points[-1]
        x0, y0 = points[-2]
        length = ((x-x0)**2 + (y-y0)**2)**.5
        if length < .2:
            return
        dx, dy = (x-x0)/length, (y-y0)/length
        tip = min(length*.94, tip)
        wing = tip * .61
        u, v = x - dx*tip, y - dy*tip
        for a, b in zip(points[:-2], points[1:-1]):
            self.line(*a, *b, color, weight)
        self.line(x0, y0, u+dx*.7, v+dy*.7, color, weight)
        self.poly([(x, y), (u-wing*dy, v+wing*dx), (u+wing*dy, v-wing*dx)], color)

    def page(self):
        self.items = []
        self.slides.append(dict(background=WHITE, items=self.items))

    def result(self):
        return dict(schema="scene/1", slides=self.slides)


class Frame:
    """Measure the decision and qualification before assigning the body area."""
    def __init__(self, d, compact=0):
        self.d, self.compact = d, compact
        c = d.case
        self.x = x = (32, 28, 24)[compact]
        self.w = w = 960 - 2*x
        self.label = (90, 85, 77)[compact] if not d.zh else (82, 76, 68)[compact]
        self.inner = w - self.label - 25
        self.audience = d.fit(c["audience"], w-278, 12.5, 11., True)
        self.top = (11, 8, 6)[compact]
        self.ty = self.top + self.audience.h + (2, 1, 0)[compact]
        title_font = (28, 25, 22)[compact]
        self.title = d.fit(c["title"], w, title_font, (23, 21, 18)[compact],
                           True, lead=1.16)
        self.dy = self.ty + self.title.h + (9, 6, 4)[compact]
        ds = (18, 16, 14)[compact]
        # Keep easy one-liners, but use a generous font for two-line decisions.
        self.decision = d.fit(c["decision"], self.inner, ds, ds-2, True)
        if self.decision.count > 1:
            self.decision = d.fit(c["decision"], self.inner, ds, ds-3, True, lines=2)
        self.dh = self.decision.h + (17, 14, 11)[compact]
        self.start = self.dy + self.dh + (13, 10, 8)[compact]
        self.source = d.fit(c["source"], w-133, 11.5, 11)
        self.sy = 540 - (11, 8, 6)[compact] - self.source.h
        cs = (14, 13, 12)[compact]
        self.caveat = d.fit(c["caveat"], self.inner, cs, cs-1)
        if self.caveat.count > 1:
            self.caveat = d.fit(c["caveat"], self.inner, cs, max(11, cs-2), lines=2)
        self.ch = self.caveat.h + (16, 13, 10)[compact]
        self.cy = self.sy - (9, 7, 5)[compact] - self.ch
        self.end = self.cy - (11, 9, 7)[compact]
        # In an operational exception the reader needs the stop/hold rule
        # before following any arrow. Keep retrospective scope notes below.
        if d.process and re.search(
                r"\b(?:if|unless|never|must not|do not|hold|stop|pause|safety|unsafe|immediately|emergency)\b|"
                r"若|一旦|紧急|立即|安全|暂停|停止|严禁|不得|禁止|务必",
                c["caveat"], re.I) and not re.search(
                r"\b(?:above|below)\b|如上|下方|上方|见下|见上", c["caveat"], re.I):
            self.cy = self.dy + self.dh + 2.
            self.start = self.cy + self.ch + (12, 9, 7)[compact]
            self.end = self.sy - (12, 10, 7)[compact]
        self.h = self.end - self.start

    def draw(self, role="", page=1, total=1):
        d = self.d
        d.page()
        x, w, label = self.x, self.w, self.label
        d.rect(x, self.top+1.5, 4, self.audience.h-2, TEAL)
        d.put(x+10, self.top, self.audience, TEAL)
        if role:
            cy = self.top+self.audience.h/2
            if total > 1:
                rw = min(268,d.width(role, 12, True)+16)
                d.rect(x+w-rw,cy-9,rw,18,TEAL)
                d.center_y(x+w-rw,cy,d.fit(role,rw,12,11,True),WHITE,align="center")
            else:
                d.center_y(x+w-265,cy,d.fit(role,265,12,11,True),SLATE,align="right")
        d.put(x, self.ty, self.title, INK, "title")
        d.rect(x, self.dy, w, self.dh, NAVY)
        d.line(x+label, self.dy+8, x+label, self.dy+self.dh-8, "538091", 1.)
        d.text(x+2, self.dy+self.dh/2, label-4, d.tr("DECISION", "决策"),
               12 if self.compact < 2 else 11, MINT, True, align="center")
        d.center_y(x+label+13, self.dy+self.dh/2, self.decision, WHITE, "decision")
        d.rect(x, self.cy, w, self.ch, CREAM)
        d.rect(x, self.cy, 3, self.ch, "CB672A")
        caveat_label = d.tr("CAUTION", "注意事项") if d.process else d.tr("SCOPE", "解读限制")
        d.text(x+2, self.cy+self.ch/2, label-4, caveat_label,
               12 if self.compact < 2 else 11, OCHRE, True, align="center")
        d.line(x+label, self.cy+7, x+label, self.cy+self.ch-7, "DDBFA1", 1.)
        d.center_y(x+label+13, self.cy+self.ch/2, self.caveat, INK, "caveat")
        d.text(x, self.sy+self.source.h/2, 50, d.tr("Source", "来源"), 11.5,
               SLATE, True)
        d.put(x+49, self.sy, self.source, SLATE, "source")
        if total > 1:
            d.text(x+w-70, self.sy+self.source.h/2, 70, f"{page} / {total}",
                   11.5, TEAL, True, align="right")
