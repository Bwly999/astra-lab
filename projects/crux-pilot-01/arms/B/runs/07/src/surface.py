"""Small, measured native-shape typesetter. All lengths in points."""
import re
import subprocess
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


@lru_cache(32768)
def width(text, family, bold, size):
    return face(family, bold, size).getlength(" ".join(text.split())) / 4


# Keep Chinese closing punctuation on the preceding syllable. Western numbers,
# dates and sign/currency prefixes are single tokens under ordinary widths.
TOKENS = re.compile(r"[\u2e80-\u9fff\uf900-\ufaff，。；、！？：“”（）《》【】]|[^\s\u2e80-\u9fff\uf900-\ufaff，。；、！？：“”（）《》【】]+|\s+")
CLOSE = "，。；、！？：”）》】,.!?%)"
OPEN = "“（《【("


@lru_cache(8192)
def wrapped(text, family, bold, size, w, balanced):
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
            score = abs(a-b) - (w*.28 if first[-1] in ".!?。！？；，" else 0)
            if score < best:
                lines, best = [first, second], score
    return "\n".join(lines)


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

    def tr(self, en, zh):
        return zh if self.zh else en

    def length(self, s, size, bold=False):
        return width(s, self.font, bold, size)

    def label(self, s, w, size=14, bold=False, floor=None, balance=False, lead=LEAD):
        if floor is not None:
            while size > floor and self.length(s, size, bold) > w*.965:
                size = max(floor, size-.5)
        t = wrapped(s, self.font, bold, size, w, balance)
        return Type(t, w, size, bold, self.font, lead)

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
        h = max(aud.h, title.h)
        y = 10 if compact else 12
        self.put(title, LEFT, y, INK, "title", span=h)
        self.put(aud, RIGHT-aud_w, y, SEA, align="right", span=h)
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
