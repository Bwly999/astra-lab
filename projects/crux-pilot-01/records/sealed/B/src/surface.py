"""Small, measured native-shape typesetter. All lengths in points."""
import re
import subprocess
from collections import Counter
from dataclasses import dataclass
from functools import lru_cache

from PIL import ImageFont

PAPER = "FFFFFF"
INK = "142C40"
DARK = "112F40"
TEXT = "20394A"
SUB = "3D5969"
SEA = "00695F"
MINT = "9FF1D9"
FOAM = "E6F5F0"
RUST = "9A391A"
PEACH = "FFF0E5"
PLUM = "5C4586"
LILAC = "F1EEF9"
GRAY = "F1F5F7"
HAIR = "C7D5DB"
LEFT, WIDTH = 32, 896
RIGHT = LEFT + WIDTH
LEAD = 1.19


@lru_cache(None)
def font_location(family, bold):
    request = family + (":style=Bold" if bold else ":style=Regular")
    path, index = subprocess.check_output(
        ["fc-match", "-f", "%{file}\n%{index}", request], text=True
    ).splitlines()
    return path, int(index)


@lru_cache(100)
def face(family, bold, size):
    path, index = font_location(family, bold)
    return ImageFont.truetype(path, round(size * 4), index=index)


CJK = re.compile(r"[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff01-\uffef]")


FULL_WIDTH = re.compile(r"[\u4e00-\u9fff，。；、！？：（）《》【】]+")


@lru_cache(32768)
def width(text, family, bold, size):
    # Han ideographs and these full-width marks advance exactly one em
    # in the selected Noto face. All mixed or Latin runs use shaping.
    if family=="Noto Sans CJK SC" and FULL_WIDTH.fullmatch(text):
        return len(text)*round(size*4)/4
    return face(family, bold, size).getlength(" ".join(text.split())) / 4


# Keep Chinese closing punctuation on the preceding syllable. Western numbers,
# dates and sign/currency prefixes are single tokens under ordinary widths.
TOKENS = re.compile(r"[\u2e80-\u9fff\uf900-\ufaff，。；、！？：“”（）《》【】]|[^\s\u2e80-\u9fff\uf900-\ufaff，。；、！？：“”（）《》【】]+|\s+")
CLOSE = "，。；、！？：”）》】,.!?%)"
OPEN = "“（《【("


@lru_cache(32)
def recurrent_pairs(strings):
    """Avoid cutting a short term that recurs in another source field."""
    pairs=Counter()
    for text in strings:
        pairs.update(set(re.findall(r"(?=([\u4e00-\u9fff]{2}))",text)))
    return frozenset(pair for pair,freq in pairs.items() if freq>1)


@lru_cache(8192)
def wrapped(text, family, bold, size, w, balanced, bonds=frozenset()):
    limit = w * .966
    def fits(s):
        return width(s, family, bold, size) <= limit
    text = " ".join(text.split())
    if fits(text):
        return text
    parts = []
    for tok in TOKENS.findall(text):
        if parts and (tok[0] in CLOSE or parts[-1][-1] in OPEN) and fits(parts[-1]+tok):
            parts[-1] += tok
        elif fits(tok):
            parts.append(tok)
        else:
            # A long currency or percentage range may wrap at its delimiter.
            # Do not create a new numeric fragment in the middle of the amount.
            chunks = re.split(r"(?<=[–—~至])(?=[+−$€£¥0-9])",tok)
            if len(chunks)>1 and all(fits(t) for t in chunks):
                parts.extend(chunks)
                continue
            part = ""
            for ch in tok:
                if part and not fits(part+ch):
                    parts.append(part)
                    part = ""
                part += ch
            parts.append(part)
    lines = []
    line = ""
    for part in parts:
        candidate = (line+part).lstrip()
        if line and not fits(candidate):
            lines.append(line.rstrip())
            line = part.lstrip()
        else:
            line = candidate
    if line:
        lines.append(line.rstrip())
    if balanced and len(lines) == 2:
        # Prefer short corresponding lines and sentence boundaries where possible.
        best = float("inf")
        for i in range(1, len(parts)):
            if parts[i].isspace():
                continue
            first, second = "".join(parts[:i]).strip(), "".join(parts[i:]).strip()
            if not first or not second or not fits(first) or not fits(second):
                continue
            a, b = (width(s, family, bold, size) for s in (first, second))
            score = abs(a-b) - (w*.43 if first[-1] in ".!?。！？；，、" else 0)
            if first[-1]+second[0] in bonds:
                score += w*.43
            if first[-1] in "为至于和或与及在将" or second[0] in "的了后":
                score += w*.22
            if second[0] in "并且若如按":
                score -= w*.18
            if first[-1].isdigit() and second[0] in "天人日元箱个月年次件":
                score += w
            if score < best:
                lines, best = [first, second], score
    # Avoid a single short orphan at the end of a multi-line paragraph.
    if balanced and 2 < len(lines) <= 8 and width(lines[-1],family,bold,size) < .43*w:
        for j in range(len(lines)-1,0,-1):
            prev,last=lines[j-1],lines[j]
            bits=prev.split()
            if len(bits)<2 or not re.search(r"[a-zA-Z]",last):
                break
            alt=bits[-1]+" "+last
            if (fits(alt) and len(bits)>1 and not bits[-1].endswith((".","?","!"))
                    and width(alt,family,bold,size) < width(prev,family,bold,size)):
                lines[j-1],lines[j]=" ".join(bits[:-1]),alt
            else:
                break
    return "\n".join(lines)


def horizon(c):
    """Use a stated planning window only when it is explicitly given."""
    task=c.get("task","")
    if c["language"]=="zh":
        hit=re.search(r"(下周|下个月|下季度|下个季度|未来[一二三四五六七八九十百0-9]+(?:天|周|个月|个班次))",task)
    else:
        hit=re.search(r"\b(?:for|over|during) (?:the )?(next (?:[0-9]+|one|two|three|four|five|six|seven|eight|nine|ten|twelve) (?:hours?|days?|nights?|shifts?|weeks?|months?|quarters?))\b",task,re.I)
    if not hit or hit[1].lower() in c["decision"].lower():
        return ""
    if re.search(r"\b(?:avoid|instead|except|not|ignore)\b|避免|排除|不含",task[:hit.start()],re.I):
        return ""
    return hit[1][0].upper()+hit[1][1:]


@dataclass(frozen=True)
class Type:
    text: str
    w: float
    size: float
    bold: bool
    font: str
    leading: float = LEAD

    @property
    def h(self):
        return self.size * self.leading * (1 + self.text.count("\n"))


class Page:
    def __init__(self, case):
        self.c = case
        self.zh = case["language"] == "zh"
        self.font = "Noto Sans CJK SC" if self.zh else "Lato"
        self.items = []
        self.top, self.bottom = 0, 540
        self.bonds=frozenset()
        if self.zh:
            fields=[value for group in ("metrics","nodes","edges") for rec in case.get(group,[])
                    for value in rec.values() if isinstance(value,str)]
            fields.extend(case.get(k,"") for k in ("decision","caveat","title","task"))
            self.bonds=recurrent_pairs(tuple(fields))

    def tr(self, en, zh):
        return zh if self.zh else en

    def family(self, s):
        return "Noto Sans CJK SC" if CJK.search(s) else self.font

    def length(self, s, size, bold=False):
        return width(s, self.family(s), bold, size)

    def label(self, s, w, size=14, bold=False, floor=None, balance=False, lead=LEAD):
        if floor is not None:
            while size > floor and self.length(s, size, bold) > w*.965:
                size = max(floor, size-.5)
        family = self.family(s)
        t = wrapped(s, family, bold, size, w, balance, self.bonds)
        return Type(t, w, size, bold, family, lead)

    def put(self, label, x, y, color=TEXT, ref=None, align="left", span=None):
        if span is not None:
            y += (span-label.h)*.5
        self.items.append(dict(kind="text", x=x, y=y, w=label.w, h=label.h+2,
                               text=label.text, size=label.size, color=color, bold=label.bold,
                               font=label.font, align=align, leading=label.leading,
                               refs=[ref] if ref else []))
        return label.h

    def text(self, x, y, w, s, size=14, color=TEXT, bold=False, ref=None,
             align="left", span=None, floor=None, balance=False):
        label = self.label(s, w, size, bold, floor, balance)
        return self.put(label, x, y, color, ref, align, span)

    def rect(self, x, y, w, h, fill, stroke=None, weight=1, kind="rect"):
        shape = dict(kind=kind, x=x, y=y, w=w, h=h)
        if fill:
            shape.update(fill=fill)
        if stroke:
            shape.update(stroke=stroke, weight=weight)
        self.items.append(shape)

    def line(self, x, y, x2, y2, color=HAIR, weight=.75):
        self.items.append(dict(kind="line", x=x, y=y, x2=x2, y2=y2, stroke=color, weight=weight))

    def poly(self, points, color):
        self.items.append(dict(kind="polygon", points=[list(p) for p in points], fill=color))

    def frame(self, section="", compact=False):
        c = self.c
        aud_w = min(275, max(110, self.length(c["audience"], 12, True)*1.05+4))
        aud = self.label(c["audience"], aud_w, 12, True, 11, True)
        title = self.label(c["title"], WIDTH-aud_w-22, 25 if not compact else 21, True, 18, True)
        window = horizon(c)
        sub = self.label(window,aud_w,11.5,False,11) if window else None
        right_h = aud.h + (sub.h+1 if sub else 0)
        h = max(right_h, title.h)
        y = 10 if compact else 12
        self.put(title, LEFT, y, INK, "title", span=h)
        self.put(aud, RIGHT-aud_w, y+(h-right_h)*.5, SEA, align="right")
        if sub:
            self.put(sub,RIGHT-aud_w,y+(h-right_h)*.5+aud.h+1,SUB,align="right")
        y += h + 9
        d = self.label(c["decision"], WIDTH-125, 19 if not compact else 17, True, 16, True)
        bar = d.h + (15 if compact else 21)
        self.rect(LEFT, y, WIDTH, bar, DARK)
        self.text(LEFT+13, y, 82, self.tr("DECISION","行动决定"), 12.5, MINT, True, span=bar)
        self.line(LEFT+94, y+10, LEFT+94, y+bar-10, "5D8187", 1)
        self.put(d, LEFT+109, y, PAPER, "decision", span=bar)
        self.top = y+bar+(9 if compact else 13)
        source = self.label(c["source"], WIDTH-(285 if section else 80), 11.5, False, 11)
        foot = 540-source.h-10
        self.put(source, LEFT, foot, SUB, "source")
        if section:
            self.text(RIGHT-270, foot, 209, section, 11.5, SEA, True, align="right", floor=11)
        self.foot = foot
        caveat = self.label(c["caveat"], WIDTH-125, 14 if not compact else 13, False, None, True)
        bar = caveat.h+(13 if compact else 17)
        y = foot-9-bar
        self.rect(LEFT, y, WIDTH, bar, PEACH)
        self.rect(LEFT, y, 3.5, bar, RUST)
        kind = self.tr("LIMITS","口径限制") if c["kind"]=="evidence" else self.tr("EXCEPTION","例外条件")
        if c["kind"]=="process" and re.search(r"\b(?:safety|emergency|hazard)\b|安全|应急|紧急",c["caveat"],re.I):
            kind = self.tr("SAFETY","安全要求")
        self.text(LEFT+13, y, 91, kind, 12, RUST, True, span=bar)
        self.put(caveat, LEFT+109, y, INK, "caveat", span=bar)
        self.bottom = y-(9 if compact else 12)
        return self

    @property
    def room(self):
        return self.bottom-self.top


def scene(pages):
    for i, p in enumerate(pages, 1):
        p.text(RIGHT-54, p.foot, 54, f"{i} / {len(pages)}", 11.5, INK, True, align="right")
    return {"schema":"scene/1", "slides":[{"background":PAPER, "items":p.items} for p in pages]}
