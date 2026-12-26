"""Executable process briefs. Keep every route with its source and trigger."""
from dataclasses import dataclass
from itertools import combinations

from graph import Network, Rail, direction
from fork import fork_plan
from directory import packed
from layout import (Frame, sequence, INK, SLATE, TEAL, NAVY, WHITE, LINE, PALE,
                    RUST, CREAM, TINT, Block)


@dataclass
class Link:
    e: dict
    when: Block
    arrow: Block
    target: Block | None
    back: bool
    h: float


@dataclass
class Step:
    k: str
    name: Block
    owner: Block
    detail: Block | None
    links: list
    h: float


def distribute(available, preferences, minimums, weights):
    """Water-fill the available columns, respecting a useful minimum width."""
    w = [max(a,b) for a,b in zip(preferences, minimums)]
    if sum(w) > available:
        flex = sum(w)-sum(minimums)
        scale = max(0, (available-sum(minimums))/max(.01, flex))
        w = [m+scale*(a-m) for a,m in zip(w, minimums)]
    else:
        spare = available - sum(w)
        w = [a+spare*b/sum(weights) for a,b in zip(w, weights)]
    return w


class Matrix:
    """An integrated guide, or one of two coordinated views of the same graph.

    Full: step and owner stacked, detail and destination visible.
    Routes: owners get a column, detailed instructions move to their own page.
    Details: owner, step and the exact instruction, retaining the same diagram.
    Short: for long labels the directional pair itself serves as destination.
    """
    def __init__(self, d, frame, g, ids, view, size, *, variant=0, dense=False):
        self.g, self.view, self.f = g, view, frame
        self.ids, self.s, self.dense = ids, size, dense
        self.routes = view != "details"
        self.detail = view not in ("routes", "index")
        self.dest = view in ("full", "routes")
        self.stacked = view in ("full", "short")
        self.rail = Rail(d, g, ids, dense=dense)
        self.sname = size+.75
        self.sowner = max(11, size-.5)
        self.sdetail = max(10, size-.25)
        self.snext = max(10, size-.25)
        self.hs = max(11, min(13, size-.65))
        self.header = max(22, self.hs*1.99) + (0 if dense else 1)
        self.gap = 12. if not dense else 10.
        self.row_gap = 6 if dense else 9
        self.pad = 3 if dense else 4.5
        self.ogap = 1. if dense else 2.
        self.columns(d, variant)
        self.cost = 0
        self.checks = {}
        self.steps = [self.make_step(d, k) for k in ids]
        self.h = self.header + sum(t.h for t in self.steps)

    def columns(self, d, variant):
        g = self.g
        nodes = [g.nodes[k] for k in self.ids]
        edges = [e for k in self.ids for e in g.outgoing[k]]
        self.labels = dict(
            path=d.tr("Flow" if self.rail.draw_paths else "ID",
                      "流程" if self.rail.draw_paths else "编号"),
            name=d.tr("Step & owner", "步骤与负责人") if self.stacked else d.tr("Step", "步骤"),
            owner=d.tr("Owner", "负责人"), detail=d.tr("Instructions", "操作要点"),
            when=d.tr("When", "流转条件"), pair=d.tr("Route", "路径"),
            to=d.tr("Next step", "下一步"))
        name = max(d.width(n["name"], self.sname, True) for n in nodes)
        owner = max(d.width(n["owner"], self.sowner, True) for n in nodes)
        dest = max((d.width(g.nodes[e["to"]]["name"], self.snext, True)
                    for e in edges), default=0.)
        cond = max((d.width(e["when"], self.s, True) for e in edges), default=0.)
        pair = max([d.width(direction(e), self.s, True)+7 for e in edges]+[
            d.width(self.labels["pair"], self.hs, True)+5])
        stretch_name, stretch_when, stretch_next = (
            (1.,1.,1.), (.88,1.,.78), (1.,.8,.9), (.8,1.13,1.)
        )[variant]
        prefs, mins, weights, cols = [], [], [], []
        def col(key, preferred, minimum, weight):
            cols.append(key)
            prefs.append(preferred)
            mins.append(max(minimum, d.width(self.labels[key], self.hs, True)+2))
            weights.append(weight)
        if self.stacked:
            col("name", min(max(name,owner)*stretch_name+5, 212), 112, .18)
        else:
            col("name", min(name*stretch_name+6, 232), 122, .28)
            col("owner", min(owner+5, 170), 78, .14)
        if self.detail:
            col("detail", 198 if self.dest else 275, 170 if self.dest else 198, .57)
        if self.routes:
            col("when", min(cond*stretch_when+7, 215 if self.dest else 268), 107, .18)
            col("pair", pair, pair, 0.)
        if self.dest:
            col("to", min(dest*stretch_next+4, 204), 99, .14)
        self.cols = cols
        usable = self.f.w-self.rail.w-self.gap*len(cols)-2
        widths = distribute(usable, prefs, mins, weights)
        self.width = dict(zip(cols,widths))
        left = self.f.x + self.rail.w+self.gap/2
        self.x = {}
        for name, w in self.width.items():
            self.x[name] = left
            left += w + self.gap
        self.divide = (self.x.get("when", self.f.x+self.f.w) - self.gap*.625)

    def make_step(self, d, k):
        g = self.g
        n = g.nodes[k]
        name = d.fit(n["name"], self.width["name"], self.sname, self.sname-1, True)
        owner = d.fit(n["owner"], self.width["name" if self.stacked else "owner"],
                      self.sowner, max(10.5,self.sowner-1), True)
        main = name.h+self.ogap+owner.h if self.stacked else max(name.h, owner.h)
        self.cost += (name.count-1)*6+(owner.count-1)*4
        self.cost += self.sname-name.size+self.sowner-owner.size
        detail = None
        if self.detail:
            detail = d.block(n["detail"], self.width["detail"], self.sdetail)
            main = max(main, detail.h)
            self.cost += max(0, detail.count-2)*2
        links = []
        if self.routes:
            for e in g.outgoing[k]:
                back = e["id"] in g.back
                emph = back or len(g.outgoing[k]) > 1 or n["type"] == "gate"
                when = d.fit(e["when"], self.width["when"]-3, self.s,
                             max(10.,self.s-1), emph)
                arrow = d.block(direction(e), self.width["pair"], self.s, True)
                target = None
                if self.dest:
                    target = d.fit(g.nodes[e["to"]]["name"], self.width["to"]-2,
                                   self.snext, max(10., self.snext-1), True)
                sh = max(when.h, arrow.h, target.h if target else 0)
                self.cost += (when.count-1)*6 + ((target.count-1)*4 if target else 0)
                links.append(Link(e, when, arrow, target, back, sh+self.pad))
        room = sum(a.h for a in links) + (self.pad if links else 0)
        min_h = self.rail.ry*2 + (7 if self.dense else 10)
        h = max(main+self.row_gap, room, min_h)
        return Step(k, name, owner, detail, links, h)

    def legend(self, d, role=""):
        """Use labels and geometry as well as hue to identify branches and loops."""
        right = self.f.x + self.f.w
        if role:
            right -= d.width(role,12,True)+25
            if right < self.f.x+self.f.audience.used+270:
                return
        cy = self.f.top + self.f.audience.h/2
        if self.g.back and (self.routes or self.rail.draw_paths):
            s = d.tr("Return path", "返回路径")
            w = d.width(s, 11.5, True)
            d.text(right-w, cy, w, s, 11.5, RUST, True, align="right")
            z = right-w-9
            d.arrow([(z,cy+4),(z,cy-3),(z-14,cy-3)], RUST, 1.7, 5)
            right -= w+46
        if self.g.gates:
            s = d.tr("Decision point", "判断节点")
            w = d.width(s, 11.5, True)
            d.text(right-w, cy, w, s, 11.5, TEAL, True, align="right")
            z = right-w-14
            d.poly([(z-5,cy-6),(z+5,cy-6),(z+8,cy),
                    (z+5,cy+6),(z-5,cy+6),(z-8,cy)], TEAL)
            right -= w+47
        pairs = self.g.parallel_pairs(d.case)
        if pairs:
            groups = [d.tr(" and ", " 与 ").join(pair) for pair in pairs]
            caption = d.tr("Parallel work", "可并行")
            widths = [d.width(group, 11.5, True)+11 for group in groups]
            lw = d.width(caption, 11.5, True)
            if right-sum(widths)-lw-6*len(widths) > self.f.x+self.f.audience.used+44:
                for group,tw in reversed(list(zip(groups,widths))):
                    d.rect(right-tw, cy-8, tw, 16, PALE)
                    d.text(right-tw, cy, tw, group, 11.5, INK, True, align="center")
                    right -= tw+6
                d.text(right-lw-3, cy, lw, caption, 11.5, SLATE, True)

    def draw(self, d, page, total):
        f = self.f
        if total > 1:
            if self.view in ("routes", "index"):
                role = d.tr("Routes & handoffs", "流转条件与去向")
            elif self.view == "details":
                role = d.tr("Step instructions", "分步操作说明")
            else:
                role = d.tr("From step ", "本页起点 ")+self.ids[0]
        else:
            role = ""
        f.draw(role, page, total)
        self.legend(d, role)
        y, x, w = f.start, f.x, f.w
        d.rect(x, y, w, self.header, PALE)
        if self.routes:
            d.rect(self.divide, y, x+w-self.divide, self.header, "DDEEEB")
        d.text(x, y+self.header/2, self.rail.w, self.labels["path"],
               self.hs, SLATE, True, align="center")
        for key in self.cols:
            right = key in ("when","pair","to")
            align = "center" if key=="pair" else "left"
            d.text(self.x[key]+(3 if key=="when" else 0), y+self.header/2,
                   self.width[key], self.labels[key], self.hs,
                   TEAL if right else SLATE, True, align=align)
        y += self.header
        d.line(x, y, x+w, y, "9BB5BB")
        top = y
        extra = max(0, (f.h-self.h)/len(self.steps))
        centers = {}
        for i, step in enumerate(self.steps):
            h = step.h+extra
            cy = y+h/2
            k = step.k
            node = self.g.nodes[k]
            centers[k] = cy
            if node["type"] == "gate":
                d.rect(x+self.rail.w, y+.45, w-self.rail.w, h-.9, "EDF7F5")
            elif i%2:
                d.rect(x+self.rail.w, y+.45, w-self.rail.w, h-.9, "F8FAFB")
            if self.stacked:
                ty = cy-(step.name.h+self.ogap+step.owner.h)/2
                d.put(self.x["name"], ty, step.name, INK, k+".name")
                d.put(self.x["name"], ty+step.name.h+self.ogap, step.owner, TEAL, k+".owner")
            else:
                check = self.checks.get(k)
                main_y = cy - (check.h+1.5)/2 if check else cy
                d.center_y(self.x["name"], main_y, step.name, INK, k+".name")
                d.center_y(self.x["owner"], main_y, step.owner, TEAL, k+".owner")
                if check:
                    ty = main_y+max(step.name.h,step.owner.h)/2+1.5
                    d.put(self.x["name"], ty, check, SLATE, k+".detail")
            if self.detail:
                d.center_y(self.x["detail"], cy, step.detail, SLATE, k+".detail")
            if self.routes:
                self.links(d, step, y, h)
            y += h
            d.line(x+self.rail.w, y, x+w, y, LINE, .75)
        if self.routes:
            d.line(self.divide, top, self.divide, y, "B1CBCB", .8)
        d.line(x, y, x+self.rail.w, y, LINE, .75)
        self.rail.draw(d, x, centers)

    def links(self, d, step, y, h):
        r = self.f.x + self.f.w
        if not step.links:
            if self.g.nodes[step.k]["type"] == "end":
                d.text(self.x["when"]+3, y+h/2, r-self.x["when"]-6,
                       d.tr("End of process", "流程结束"), self.s, SLATE, True)
            return
        extra = (h-sum(a.h for a in step.links))/len(step.links)
        for i, link in enumerate(step.links):
            sh = link.h+extra
            cy = y+sh/2
            if link.back:
                d.rect(self.divide+.45, y+.45, r-self.divide-.45, sh-.9, CREAM)
                d.rect(self.divide+.45, y+.45, 2.6, sh-.9, "C4622B")
            if i > 0:
                d.line(self.divide, y, r, y, "C3D7D5", .65)
            prefix = link.e["id"]+"."
            d.center_y(self.x["when"]+3, cy, link.when, RUST if link.back else INK, prefix+"when")
            d.center_y(self.x["pair"], cy, link.arrow, RUST if link.back else TEAL,
                       prefix+"pair", "center")
            if self.dest:
                d.center_y(self.x["to"], cy, link.target, RUST if link.back else SLATE,
                           link.e["to"]+".name")
            y += sh


def layout(d, frame, g, ids, view, size, dense=False):
    options = [Matrix(d, frame, g, ids, view, size, dense=dense)]
    if options[0].h > frame.h or options[0].cost > 5:
        for variant in (1, 2, 3):
            options.append(Matrix(d, frame, g, ids, view, size, dense=dense, variant=variant))
    return min(options, key=lambda p:(max(0.,p.h-frame.h), p.cost+p.h*.12, p.h))


def best_view(d, g, frames, ids, view, top, minimum):
    choices = []
    for i, f in enumerate(frames):
        for dense in (False, True):
            penalty = .65*f.compact+(.45 if dense else 0)
            for size in sequence(top, minimum):
                if choices and size-penalty < max(v[0] for v in choices):
                    break
                p = layout(d, f, g, ids, view, size, dense)
                if p.h <= f.h:
                    score = size - penalty - (p.cost*.025)
                    choices.append((score, p))
                    if p.cost <= 12:
                        break
    if choices:
        return max(choices, key=lambda pair:pair[0])[1]
    return None


def balanced_parts(d, frames, g):
    """Find page boundaries away from a fork, merge or return if possible."""
    f = frames[1]
    ids = g.ids
    for count, sz in ((2,13.5), (2,12.5), (3,13), (3,12), (3,11)):
        cuts = []
        probe = Matrix(d, f, g, ids, "short", sz, dense=sz<13.)
        for div in combinations(range(1,len(ids)), count-1):
            boundaries = [0, *div, len(ids)]
            spans = list(zip(boundaries, boundaries[1:]))
            subtotals = [sum(t.h for t in probe.steps[a:b])+probe.header for a,b in spans]
            lines = sum(1 for j in div for e in g.edges if
                        min(g.pos[e["from"]],g.pos[e["to"]]) < j <= max(g.pos[e["from"]],g.pos[e["to"]]))
            same = sum(g.depth[ids[i-1]] == g.depth[ids[i]] for i in div)
            score = (max(subtotals)-min(subtotals) + 7*lines + 45*same +
                     max(0, max(subtotals)-f.h)*4)
            cuts.append((score, spans))
        for _, spans in sorted(cuts)[:5]:
            plans = [layout(d, f, g, ids[a:b], "short", sz, sz<13) for a,b in spans]
            if all(p.h <= f.h for p in plans):
                # Named destinations help when a transition crosses a page.
                rich = [layout(d, f, g, ids[a:b], "full", sz, sz<13) for a,b in spans]
                return rich if all(p.h <= f.h for p in rich) else plans
    f = frames[2]
    directory = packed(d, g, f)
    if directory:
        return directory
    size = 10.
    bounds = [0,len(ids)//3, 2*len(ids)//3, len(ids)]
    return [layout(d, f, g, ids[a:b], "short", size, True)
            for a,b in zip(bounds, bounds[1:])]


def paired_views(d, g, routes):
    """Hold the left-hand rail, rows and owners still between two views.

    Expand only the right side for the operating instructions. On the
    routing page keep the exact test at the point where a loop can start.
    """
    f = routes.f
    detail = Matrix(d, f, g, g.ids, "details", routes.s, dense=routes.dense)
    detail.rail = routes.rail
    for field in ("name","owner"):
        detail.width[field] = routes.width[field]
        detail.x[field] = routes.x[field]
    detail.x["detail"] = routes.x["when"]+3
    detail.width["detail"] = f.x + f.w - detail.x["detail"]-7
    detail.steps = [detail.make_step(d,k) for k in g.ids]
    heights = [max(t.h,u.h) for t,u in zip(routes.steps,detail.steps)]
    both = sum(heights) + routes.header
    if both > f.h:
        return None
    for a,b,h in zip(routes.steps,detail.steps,heights):
        a.h = b.h = h
    detail.h = routes.h = both
    return detail


def keep_checks(d, g, routes):
    """Use spare room next to branching conditions for source instructions."""
    f = routes.f
    slack = (f.h-routes.h)/len(routes.steps)
    for t in routes.steps:
        if len(t.links) < 2:
            continue
        w = routes.divide-routes.x["name"]-8
        guard = d.fit(g.nodes[t.k]["detail"], w, max(12,routes.s-1), 11.5)
        need = max(t.name.h,t.owner.h) + guard.h + 6.5
        if need <= t.h+slack:
            routes.checks[t.k] = guard


def select(d, g):
    frames = [Frame(d, i) for i in range(3)]
    ids = g.ids
    if len(g.edges) > 4*len(ids):
        dense = packed(d, g, frames[1])
        if dense:
            return dense
    fork = fork_plan(d, g, frames)
    if fork:
        return [fork]
    full = best_view(d, g, frames[:2], ids, "full", 15., 12.5)
    if full and (full.s >= 14 or full.f.compact==0):
        return [full]
    routes = best_view(d, g, frames, ids, "routes", 15., 12.)
    if not routes and not full:
        routes = best_view(d, g, frames, ids, "index", 14., 11.5)
    if routes:
        detail = paired_views(d, g, routes)
        keep_checks(d, g, routes)
        if full:
            # A second page has to buy a material increase in legibility
            # while keeping the tests for returning to a previous step.
            if (not detail or routes.s-full.s < 1.5 or
                    any(len(t.links)>1 and any(e.back for e in t.links)
                        and t.k not in routes.checks for t in routes.steps)):
                return [full]
        if not detail:
            detail = best_view(d, g, frames, ids, "details", 15., 12.)
        if detail:
            return [routes, detail]
    if full:
        return [full]
    short = best_view(d, g, frames, ids, "short", 14., 12.)
    if short:
        return [short]
    return balanced_parts(d, frames, g)


def compose_process(d):
    g = Network(d.case)
    pages = select(d, g)
    for i, p in enumerate(pages, 1):
        p.draw(d, i, len(pages))
