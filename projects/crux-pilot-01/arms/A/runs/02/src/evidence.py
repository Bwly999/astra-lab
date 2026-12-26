"""Rank evidence by the decision, distinguish its basis, and keep each row intact."""
from dataclasses import dataclass
from functools import lru_cache
from itertools import combinations
import re

from layout import (Frame, sequence, INK, LINE, SLATE, TEAL, RUST, BLUE,
                    PALE, TINT, WHITE, PLUM, LILAC, OCHRE, CREAM)

# Labels signal how to read the figures, not whether a change is good or bad.
# Be conservative: a count of missing records is itself a valid reading.
@lru_cache(128)
def basis(name, value, comparison, note):
    n, v, c, detail = [s.strip().casefold() for s in (name, value, comparison, note)]
    nv = n+" "+v
    text = nv+" "+c
    if re.search(r"\b(?:suppressed|redacted|withheld|masked)\b|不披露|已抑制|未公开|隐去|已隐藏", v+" "+c):
        return "Withheld", "未披露", RUST, CREAM
    if re.search(r"\b(?:not (?:yet )?(?:mature|due|ready|reached)|pending|awaiting|too early|immature)\b|未成熟|未到期|尚未到|待观察|待核|待定|待出", v):
        return "Pending", "待确认", RUST, CREAM
    if (v in ("–", "—", "-", "n/a", "na", "n.a.", "…", "无", "暂无") or
            re.search(r"\b(?:not (?:yet )?(?:known|available|observed|recorded|collected|reported|measured|estimable)|unknown|unavailable|missing|no (?:data|reading|estimate|result))\b|未观测|暂无数据|未知|^缺失|未采集|尚无数据|未上报|无法估算|未测", v)):
        return "Data gap", "数据缺口", RUST, CREAM
    if re.search(r"not comparable|no valid comparison|incomparable|不可比|无法比较|不能比较|不同口径|口径不同", c):
        return "Basis differs", "不可比", RUST, CREAM
    if re.search(r"\b(?:quote|quoted|quotation|bid price)\b|报价|询价", nv):
        return "Quote", "报价", BLUE, PALE
    if re.search(r"\b(?:model(?:led|ed)? (?:only|output)|model[- ]based|simulated|simulation)\b|仅模型|模型(?:值|测算|预测|推算)|模拟值", text):
        return "Model", "模型", PLUM, LILAC
    if re.search(r"\b(?:estimated?|est\.|estimates|expected|forecast|projected|projection|predicted|potential|indicative)\b|预计|预估|预测|估算|估计|推算|测算|预期|约为", nv) or re.match(
            r"^(?:estimated (?:from|using|by|at|on)|based on (?:a )?(?:forecast|model)|projection (?:based|from)|据.+估算|由.+推算)", detail):
        return "Estimate", "估算", PLUM, LILAC
    if re.search(r"\b(?:provisional|preliminary|unaudited|unverified)\b|初步|暂定|暂估|未经审计|待审核", text):
        return "Provisional", "初步", PLUM, LILAC
    if re.search(r"\b(?:actual|realized|realised|measured|observed)\b|实付|实测|实际值|已实现|已入账", nv):
        return "Actual" if "actual" in nv else "Observed", "实际", BLUE, PALE
    if re.search(r"±", v+" "+c):
        return "±", "±", PLUM, LILAC
    if re.search(r"\d\s*(?:–|—|~|至|到| to )\s*[$€¥£]?\d", v):
        return "Range", "区间", PLUM, LILAC
    if re.match(r"^([<>≤≥]|under |over |more than |less than |不足|高于|低于|超过|不超过)", v):
        return "Bound", "界限", OCHRE, CREAM
    if re.search(r"\b(?:recorded|eligible|completed|matured?|verified|matched|valid) \w+ only\b|^only (?:includes|counts)|仅统计|只统计|仅计入|仅限|仅覆盖", detail):
        return "Subset", "限定样本", BLUE, PALE
    return None


def flag(row):
    return basis(*(row[k] for k in ("name", "value", "comparison", "note")))


_STOP = set("the and or what which who how for not are any it that one after with this from into only where whether until before then decide next keep explain more use about their they".split())


def terms(text):
    t = text.casefold()
    tokens = set(re.findall(r"[a-z]{3,}|\d+(?:\.\d+)?", t)) - _STOP
    for phrase in re.findall("[\u3400-\u9fff]+", t):
        tokens.update(phrase[j:j+2] for j in range(len(phrase)-1))
    return tokens


def sort_metrics(c):
    """Keep priorities primary. Within each, favor the decision and its limits."""
    decision = terms(c["decision"])
    task = terms(c["task"]+" "+c["title"])
    scope = terms(c["caveat"])

    def order(m):
        name = terms(m["name"])
        details = terms(" ".join(m[k] for k in ("value", "comparison", "note")))
        relevance = (10*len(name & decision) + 4*len(name & task) +
                     2*len((details | name) & scope) + 2*len(details & decision) +
                     len(details & task))
        kind = flag(m)
        if kind and kind[2] == RUST:
            relevance += 4
        return ({"alert":0, "focus":1, "normal":2}[m["priority"]], -relevance)
    return sorted(c["metrics"], key=order)


def tag(d, m):
    spec = flag(m)
    if not spec or spec[0] == "±":
        return None
    label = d.tr(*spec[:2])
    # Do not add a badge that just restates a short, already visible label.
    if label.casefold() in (m["comparison"].casefold(), m["value"].casefold()):
        return None
    return (label, *spec[2:])


def show_tag(d, x, cy, label, size):
    t, ink, bg = label
    w = d.width(t, size, True) + 12
    d.rect(x, cy-size*.81, w, size*1.62, bg)
    d.text(x, cy, w, t, size, ink, True, align="center")


class Lead:
    """One fully sourced key reading, including its comparator and qualification."""
    def __init__(self, d, m, w, s):
        self.m, self.w = m, w
        self.accent = RUST if m["priority"] == "alert" else TEAL
        self.tag = tag(d, m)
        self.tag_size = max(11.5, s-2)
        self.tagw = (d.width(self.tag[0], self.tag_size, True)+19) if self.tag else 0
        usable = w-33
        self.name = d.fit(m["name"], usable-self.tagw, s+2., s+.5, True)
        self.name_h = max(self.name.h, self.tag_size*1.62 if self.tag else 0)
        compare = d.width(m["comparison"], s+1.5, True)
        amount = d.width(m["value"], s+10, True)
        # Allocate the numeric pair together. Long comparisons may occupy two lines.
        cap = usable-28
        if amount+compare > cap:
            amount = max(min(amount, .32*cap), min(.68*cap, cap*amount/(amount+compare)))
        self.value = d.fit(m["value"], amount, s+10, s+3, True)
        self.comp = d.fit(m["comparison"], cap-self.value.width, s+1.5, s, True)
        self.pair_h = max(self.value.h, self.comp.h)
        self.note = d.block(m["note"], usable, s, balance=False)
        self.h = self.name_h+self.pair_h+self.note.h+22

    def draw(self, d, x, y, height, name_h, pair_h):
        p = self.m["id"]+"."
        w = self.w
        d.rect(x, y, w, height, "FAF4EF" if self.accent == RUST else "EFF7F5")
        d.rect(x, y, 3.5, height, self.accent)
        left = x+17
        pad = (height-name_h-pair_h-self.note.h-6)/2
        ty = y + min(pad, 15)
        d.center_y(left, ty+name_h/2, self.name, INK, p+"name")
        if self.tag:
            label, ink, _ = self.tag
            d.text(x+w-self.tagw-14, ty+name_h/2, self.tagw, label,
                   self.tag_size, ink, True, align="right")
        center = ty+name_h+2+pair_h/2
        d.center_y(left, center, self.value, self.accent, p+"value")
        sep = left+self.value.width+12
        d.line(sep, center-8, sep, center+9, "BDAFA4" if self.accent == RUST else "9EBEB9", 1.)
        d.center_y(sep+14, center+1.25, self.comp, INK, p+"comparison")
        d.put(left, center+pair_h/2+4, self.note, SLATE, p+"note")


@dataclass
class Record:
    metric: dict
    cells: list
    label: tuple | None
    h: float


class Table:
    def __init__(self, d, data, width, size, pad, with_tags):
        self.s = s = size
        self.header = max(23, s*1.92)
        self.labels = [d.tr("Measure", "指标"), d.tr("Reading", "数值"),
                       d.tr("Comparison", "比较口径"), d.tr("Basis & context", "口径与说明")]
        self.fields = ("name", "value", "comparison", "note")
        self.ts = ts = max(11, min(s-1, 12))
        self.fs = [(s+.5, True), (s+1.75, True), (s, False), (s, False)]
        self.hs = min(13, max(11.5, s-.75))
        self.w = width
        self.inset = 10
        self.gap = 17 if s >= 13 else 14
        avail = width-2*self.inset-3*self.gap
        statuses = [tag(d, m) if with_tags else None for m in data]
        reserves = [d.width(t[0], ts, True)+20 if t else 0 for t in statuses]
        natural = []
        for j in range(3):
            sizes = [d.width(m[self.fields[j]], *self.fs[j]) + (a if j == 1 else 0)
                     for m, a in zip(data, reserves)]
            natural.append(max(sizes))
        min_width = [d.width(label, self.hs, True)+2 for label in self.labels[:3]]
        # A small bounded search avoids fixed columns on long names or comparisons.
        choices = []
        for m, base, target, limit, key in zip(min_width,(148,104,125),(182,140,146),
                                                natural,range(3)):
            low = max(m, min(base, limit+7))
            if key == 1:
                low = max(low, max(reserves)+62)
            nominal = max(low, min(limit+4, target))
            wide = min((260,235,206)[key], max(nominal, limit+2))
            choices.append(sorted({round(nominal, 1), round(wide, 1), round(low, 1)}))
        best = None
        for a in choices[0]:
            for b in choices[1]:
                for c in choices[2]:
                    cols = [a, b, c, avail-a-b-c]
                    if cols[-1] < 208:
                        continue
                    rows = []
                    penalty = 0.
                    for m, label, reserve in zip(data, statuses, reserves):
                        cells = []
                        for j, field in enumerate(self.fields):
                            w = cols[j]-(reserve if j==1 else 0)
                            fs, bold = self.fs[j]
                            if j in (1, 2) and w < d.width(m[field], fs, bold):
                                cell = d.fit(m[field], w, fs, max(s-.25, fs-1.5), bold)
                            else:
                                cell = d.block(m[field], w, fs, bold)
                            cells.append(cell)
                            penalty += (cell.count-1)*(5, 18, 8, 1)[j]
                        h = max([a.h for a in cells]+[ts*1.62 if label else 0])+pad
                        rows.append(Record(m, cells, label, h))
                    # Prefer comfortable columns over a squeezed fit even when
                    # line counts happen to coincide.
                    penalty += sum(max(0, target-value)*.034 for target, value in
                                   zip((177,132,141,320), cols))
                    total = self.header+sum(r.h for r in rows)
                    score = total+penalty
                    if best is None or score < best[0]:
                        best = (score, cols, rows, total)
        _, self.widths, self.rows, self.h = best
        self.offsets = [self.inset + sum(self.widths[:j])+j*self.gap for j in range(4)]

    def draw(self, d, x, y, height):
        d.rect(x, y, self.w, self.header, PALE)
        for j, label in enumerate(self.labels):
            d.text(x+self.offsets[j], y+self.header/2, self.widths[j],
                   label, self.hs, INK, True)
        y += self.header
        d.line(x, y, x+self.w, y, "9DB3BC", .85)
        extra = max(0., height-self.h)/len(self.rows)
        for i, row in enumerate(self.rows):
            m = row.metric
            priority = m["priority"]
            h = row.h+extra
            ink = {"alert":RUST, "focus":TEAL, "normal":INK}[priority]
            if priority == "alert":
                d.rect(x, y+.45, self.w, h-.9, "FDF6EF")
                d.rect(x, y+.45, 3, h-.9, RUST)
            elif priority == "focus":
                d.rect(x, y+.45, self.w, h-.9, "F3F9F8")
                d.rect(x, y+.45, 3, h-.9, TEAL)
            center = y+h/2
            for j, (cell, field) in enumerate(zip(row.cells, self.fields)):
                left = x+self.offsets[j]
                color = [INK, ink, INK, SLATE][j]
                d.center_y(left, center, cell, color, m["id"]+"."+field)
                if j == 1 and row.label:
                    show_tag(d, left+cell.used+8, center, row.label, self.ts)
            y += h
            d.line(x, y, x+self.w, y, LINE, .7)


class EvidencePlan:
    def __init__(self, d, frame, data, size, leads, tags=True, pad=9):
        self.frame, self.data, self.size = frame, data, size
        half = (frame.w-14)/2
        self.leads = [Lead(d, row, half, size) for row in data[:leads]]
        self.top = 0
        if leads:
            self.name_h = max(a.name_h for a in self.leads)
            self.pair_h = max(a.pair_h for a in self.leads)
            self.top = self.name_h+self.pair_h+max(a.note.h for a in self.leads)+22
        self.table = Table(d, data[leads:], frame.w, size, pad, tags)
        self.h = self.table.h+(self.top+11 if self.top else 0)

    def draw(self, d, page, total):
        f = self.frame
        label = d.tr("Decision evidence", "决策依据")
        if total > 1:
            label = (d.tr("Key evidence", "关键依据") if page==1 else
                     d.tr("Supporting evidence", "补充依据"))
        f.draw(label, page, total)
        y = f.start
        if self.leads:
            slack = max(0, f.h-self.h)
            top = self.top+min(15, slack*.27)
            for j, lead in enumerate(self.leads):
                lead.draw(d, f.x+j*(lead.w+14), y, top, self.name_h, self.pair_h)
            y += top+11
        self.table.draw(d, f.x, y, f.end-y)


def choose(d, data):
    """Prefer one decision surface, but never force a dangling row onto it."""
    frames = [Frame(d, i) for i in range(3)]
    n = len(data)
    feature = (n >= 5 and data[1]["priority"] != "normal" and
               sum(m["priority"] == "alert" for m in data) <= 2)
    maximum = 15 if n < 7 else 14.5 if n < 9 else 14
    options = []
    for compact, f in enumerate(frames):
        for leads in ([2, 0] if feature else [0]):
            for s in sequence(maximum, 12):
                if options and s+(.95 if leads else 0)-compact*.6 < max(v[0] for v in options):
                    break
                pad = 10 if s >= 14 else (8 if s >= 13 else 7)
                plan = EvidencePlan(d, f, data, s, leads, True, pad)
                if plan.h <= f.h:
                    score = s+(.95 if leads else 0)-compact*.6
                    options.append((score, plan))
                    break
        if options and max(a for a, _ in options) > maximum+.38:
            break
    if options:
        return [max(options, key=lambda a:a[0])[1]]

    # Balance the height, not just row counts. Try to preserve priority groups.
    f = frames[1]
    for pages, size in ((2,14), (2,13), (2,12), (3,12), (3,11)):
        probe = Table(d, data, f.w, size, 9, True)
        choices = []
        for cuts in combinations(range(1, n), pages-1):
            bounds = [0, *cuts, n]
            groups = list(zip(bounds, bounds[1:]))
            heights = [probe.header+sum(r.h for r in probe.rows[a:b]) for a,b in groups]
            if max(heights) > f.h:
                continue
            cost = (max(heights)-min(heights)) + 24*sum(
                data[i-1]["priority"]==data[i]["priority"]!="normal" for i in cuts)
            choices.append((cost, groups))
        if choices:
            groups = min(choices)[1]
            plans = [EvidencePlan(d, f, data[a:b], size, 0, True, 9) for a,b in groups]
            if all(p.h <= f.h for p in plans):
                return plans
    for size in sequence(12, 9, .5):
        splits = [0, n//3, 2*n//3, n]
        plans = [EvidencePlan(d, frames[2], data[a:b], size, 0, False, 5)
                 for a,b in zip(splits, splits[1:])]
        if all(p.h <= p.frame.h for p in plans):
            return plans
    return plans


def compose_evidence(d):
    plans = choose(d, sort_metrics(d.case))
    for j, p in enumerate(plans, 1):
        p.draw(d, j, len(plans))
