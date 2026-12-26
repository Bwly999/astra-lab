"""Order a small directed graph and route an editable diagram down a row grid."""
from collections import defaultdict
from functools import lru_cache
import re

from layout import NAVY, TEAL, RUST, WHITE, INK


def direction(e):
    return e["from"]+" → "+e["to"]


def branch_key(condition):
    """Put lower ranges before upper ranges. Preserve the exact conditions."""
    if re.match(r"(?:up to|at most|no more than|below|under|less than|≤|<|不超过|低于|小于|至多)", condition, re.I):
        return 0
    if re.match(r"(?:above|at least|over|more than|greater than|≥|>|超过|高于|大于|至少)", condition, re.I):
        return 2
    return 1


def is_rework(condition):
    return bool(re.search(
        r"\b(?:fail(?:s|ed|ure)?|return(?:s|ed)?|again|wrong|reject(?:ed)?|resubmit|"
        r"rework|corrections?|redo|retry|revisit|reopen|reverse|revert|rollback|"
        r"incomplete|mismatch|fix|repeat|back|not (?:ready|approved|met))\b|"
        r"回退|退回|驳回|返工|修订|更正|不通过|失败|不合格|未通过|未达|重新|重试|补正|不符", condition, re.I
    ))


class Network:
    def __init__(self, c):
        self.nodes = {n["id"]:n for n in c["nodes"]}
        self.edges = sorted(c["edges"], key=lambda e:(e["from"],e["to"],e["when"],e["id"]))
        self.incoming, self.outgoing = defaultdict(list), defaultdict(list)
        for e in self.edges:
            self.outgoing[e["from"]].append(e)
            self.incoming[e["to"]].append(e)
        order = self._orient()
        place = {k:i for i,k in enumerate(order)}
        self.depth = {}
        layers = defaultdict(list)
        for k in order:
            level = 1+max((self.depth[e["from"]] for e in self.incoming[k]
                         if e["from"] in self.depth), default=-1)
            self.depth[k] = level
            layers[level].append(k)

        self.ids = []
        self.layers = []
        # For adjacent forks, keep each lane near its predecessor.
        self.pos = {}
        for level in sorted(layers):
            def sibling_key(k):
                links = [e for e in self.incoming[k] if e["from"] in self.pos]
                mean = sum(self.pos[e["from"]] for e in links) / max(len(links), 1)
                key = min((branch_key(e["when"]) for e in links), default=1)
                return (mean, key, place[k])
            group = sorted(layers[level], key=sibling_key)
            self.layers.append(group)
            for k in group:
                self.pos[k] = len(self.ids)
                self.ids.append(k)
        self.back = {e["id"] for e in self.edges if self.pos[e["to"]] <= self.pos[e["from"]]}
        self.forward = {}
        for k in self.ids:
            self.outgoing[k].sort(key=lambda e:(e["id"] not in self.back,
                                                self.pos[e["to"]],e["when"],e["id"]))
            self.forward[k] = [e for e in self.outgoing[k] if e["id"] not in self.back]
        self.gates = [k for k in self.ids if self.nodes[k]["type"] == "gate"]

    def parallel_pairs(self, case):
        """Annotate only explicit parallel work with a shared, combined output.

        Two edges alone cannot distinguish a choice from concurrent work.
        The input must also call out parallelism and the join must expressly
        bring the work together. Otherwise let the original conditions speak.
        """
        context = " ".join(case[k] for k in ("title","decision","task"))
        if (not re.search(r"\b(?:parallel|concurrent(?:ly)?|in tandem)\b|并行|平行开展|同时进行",
                          context, re.I)
                or re.search(r"(?:not|cannot|never|no) (?:be |run |in )*parallel|不得并行|不能并行|不可并行",
                             context, re.I)):
            return []
        groups = []
        for level in self.layers:
            if len(level) != 2:
                continue
            inputs = [[e for e in self.incoming[k] if e["id"] not in self.back] for k in level]
            outputs = [self.forward[k] for k in level]
            if any(len(edges) != 1 for edges in inputs+outputs):
                continue
            origins = {es[0]["from"] for es in inputs}
            targets = {es[0]["to"] for es in outputs}
            if len(origins) != 1 or len(targets) != 1:
                continue
            source = self.nodes[next(iter(origins))]
            join = self.nodes[next(iter(targets))]
            if source["type"] == "gate" or len(self.forward[source["id"]]) != 2:
                continue
            restrictions = " ".join(es[0]["when"] for es in inputs)
            if (any(branch_key(es[0]["when"]) != 1 for es in inputs) or
                    re.search(r"\b(?:either|otherwise|yes|no|only|instead|not|except|alternative)\b|否则|仅限|不符合|未通过|二选一",
                              restrictions,re.I)):
                continue
            detail = join["name"]+" "+join["detail"]
            if (re.search(r"\b(?:combine|merge|reunite|consolidate|both|together)\b|合并|两项|均须|同时核验|汇合|汇总|全部齐全",
                          detail,re.I) and not re.search(
                    r"\b(?:either|one of|or|instead|optional|not both|do not|never)\b|无需|任一|择一|或|不必",detail,re.I)):
                groups.append(level)
        return groups

    def _orient(self):
        """Find the most natural linear order over at most 2**10 subsets.

        Preserve paths from starts and to ends through cycles. Prefer to cut
        explicit retry edges. An arc outside a cycle is never reversed.
        """
        keys = sorted(self.nodes)
        bits = {k:1 << i for i,k in enumerate(keys)}
        all_bits = (1 << len(keys))-1
        reach = {k: {e["to"] for e in self.outgoing[k]} for k in keys}
        for via in keys:
            for k in keys:
                if via in reach[k]:
                    reach[k].update(reach[via])
        pred, succ, required = {}, {}, {}
        for k in keys:
            pred[k] = sum(bits[m] for m in keys if k in reach_direct(self.outgoing[m]) and k != m)
            succ[k] = sum(bits[m] for m in reach_direct(self.outgoing[k]) if k != m)
            required[k] = sum(bits[m] for m in keys if (pred[k] & bits[m]) and m not in reach[k])

        @lru_cache(None)
        def solve(used):
            if used == all_bits:
                return 0, ()
            best = None
            for k in keys:
                if used & bits[k] or required[k] & ~used:
                    continue
                nxt = used | bits[k]
                role = self.nodes[k]["type"]
                # Penalize inventing extra entries/exits to simplify a loop.
                penalty = (600 if role != "start" and pred[k] and not (pred[k] & used) else 0)
                penalty += (600 if role != "end" and succ[k] and not (succ[k] & ~nxt) else 0)
                if role == "start":
                    penalty += used.bit_count()*75
                if role == "end":
                    penalty += (all_bits ^ nxt).bit_count()*75
                penalty += sum(10 if is_rework(e["when"]) else 85 for e in self.outgoing[k]
                               if used & bits[e["to"]])
                rest, tail = solve(nxt)
                choice = (penalty+rest, (k,)+tail)
                if best is None or choice < best:
                    best = choice
            return best
        return solve(0)[1]


def reach_direct(edges):
    return {e["to"] for e in edges}


class Rail:
    """The path is part of the step table. Its rows and the diagram never drift.

    Parallel or alternative siblings use separate lanes, not a sequential
    arrow. Returns use exterior tracks, with the same ink as their conditions.
    For a dense/nonplanar graph, the explicit per-row routes take precedence.
    """
    def __init__(self, d, graph, ids, diagram=True, dense=False):
        self.g = g = graph
        self.ids = ids
        self.ks = set(ids)
        self.ry = 10.5 if dense else 12
        self.fs = 12.5 if dense else 13.5
        label_width = max(d.width(k, self.fs, True) for k in ids)
        self.rx = max(self.ry, label_width/2+4)
        self.delta = self.rx+13
        self.edges = [e for e in g.edges if e["from"] in self.ks and e["to"] in self.ks]
        self.xs = {k:0 for k in ids}
        self.tracks = {}
        self.draw_paths = diagram and len(ids) == len(g.ids)
        levels = g.layers
        if self.draw_paths:
            layered = max(map(len, levels)) <= 2
            if layered:
                for group in levels:
                    if len(group)==2:
                        self.xs[group[0]], self.xs[group[1]] = -self.delta, self.delta
                for e in self.edges:
                    a, b = e["from"], e["to"]
                    if e["id"] in g.back:
                        continue
                    if (g.depth[b]-g.depth[a] != 1 or self.xs[a]*self.xs[b] < 0):
                        layered = False
                        break
            if not layered:
                self.xs = {k:0 for k in ids}
            self._tracks(layered)
        if not self.draw_paths:
            self.xs = {k:0 for k in ids}
            self.tracks = {}
        low = min(self.xs.values())-self.rx-3
        high = max(self.xs.values())+self.rx+3
        self.left = min([low, *self.tracks.values()])
        self.right = max([high, *self.tracks.values()])
        self.w = max(44, self.right-self.left+16)

    def _tracks(self, layered):
        g = self.g
        nonlocal_edges = []
        for e in self.edges:
            a,b = e["from"], e["to"]
            if e["id"] in g.back or (not layered and g.pos[b] != g.pos[a]+1):
                nonlocal_edges.append(e)
        # An ambiguous bundle is worse than explicit routes with no lines.
        if (len({(e["from"], e["to"]) for e in self.edges}) != len(self.edges)
              or len(nonlocal_edges) > 5):
            self.draw_paths = False
            return
        side_tracks = {-1:[], 1:[]}
        used_ports = defaultdict(int)
        for e in sorted(nonlocal_edges, key=lambda e:abs(g.pos[e["from"]]-g.pos[e["to"]])):
            a, b = e["from"], e["to"]
            lo, hi = sorted((g.pos[a], g.pos[b]))
            if self.xs[b]:
                side = -1 if self.xs[b] < 0 else 1
            elif self.xs[a]:
                side = -1 if self.xs[a] < 0 else 1
            else:
                side = min((-1, 1), key=lambda s:(used_ports[b,s]+used_ports[a,s],
                                                   len(side_tracks[s]), s))
            used_ports[a,side] += 1
            used_ports[b,side] += 1
            if max(used_ports.values()) > 2:
                self.draw_paths = False
                return
            tracks = side_tracks[side]
            lane = next((i for i, intervals in enumerate(tracks)
                         if all(hi < x or lo > y for x,y in intervals)), len(tracks))
            if lane==len(tracks):
                tracks.append([])
            tracks[lane].append((lo,hi))
            margin = max(abs(z) for z in self.xs.values())
            self.tracks[e["id"]] = side*(margin+self.rx+17+lane*9)

    def _ports(self):
        """A separate port for every line sharing a side of a node.

        Fork connectors leave below the merge connectors. A return through
        the same side runs between them instead of masking an arrowhead.
        """
        side_map = defaultdict(list)
        for e in self.edges:
            k, a, b = e["id"], e["from"], e["to"]
            xa, xb = self.xs[a], self.xs[b]
            if k in self.tracks:
                side = 1 if self.tracks[k] > 0 else -1
                side_map[a,side].append((0 if a != b else 1, k, "out"))
                side_map[b,side].append((0 if a != b else -1, k, "in"))
            elif xa != xb:
                if xa == 0:
                    side_map[a, 1 if xb > 0 else -1].append((2, k, "out"))
                else:
                    side_map[b, 1 if xa > 0 else -1].append((-2, k, "in"))
        out = {}
        for links in side_map.values():
            n = len(links)
            for j, (_, k, pos) in enumerate(sorted(links)):
                out[k,pos] = (j - (n-1)/2)*min(10., self.ry*1.34/max(1,n-1))
        return out

    def _entry(self, k, dy):
        t = self.g.nodes[k]["type"]
        if t == "gate":
            return self.rx+3-6*abs(dy)/self.ry
        if t in ("start", "end"):
            return self.rx*max(0.,1-(dy/self.ry)**2)**.5+1.1
        return self.rx+1.

    def draw(self, d, left, centers):
        x0 = left + self.w/2-(self.left+self.right)/2
        x = {k:x0+self.xs[k] for k in self.ids}
        g = self.g
        if self.draw_paths:
            ports = self._ports()
            for e in self.edges:
                key, a, b = e["id"], e["from"], e["to"]
                ax, bx = x[a], x[b]
                ay = centers[a]+ports.get((key,"out"),0.)
                dy = ports.get((key,"in"),0.)
                by = centers[b]+dy
                reverse = key in g.back
                color = RUST if reverse else "377771"
                if key in self.tracks:
                    bend = x0+self.tracks[key]
                    side = 1 if bend > x0 else -1
                    pts = [(ax, ay), (bend, ay), (bend, by), (bx+side*self._entry(b,dy), by)]
                elif ax == bx:
                    pts = [(ax,ay), (bx,by-self.ry-1.1)]
                elif self.xs[a] == 0:
                    pts = [(ax,ay), (bx,ay), (bx,by-self.ry-1.1)]
                else:
                    side = -1 if ax < bx else 1
                    pts = [(ax,ay), (ax,by), (bx+side*self._entry(b,dy),by)]
                d.arrow(pts, color, 1.55 if not reverse else 1.9, 5.1)
        for k in self.ids:
            self.badge(d, x[k], centers[k], k)

    def badge(self, d, cx, cy, k):
        node = self.g.nodes[k]
        t = node["type"]
        rx, ry = self.rx, self.ry
        if t == "gate":
            # Bevelled corners leave space for two-character identifiers.
            a = rx-4
            d.poly([(cx-a,cy-ry),(cx+a,cy-ry),(cx+rx+2,cy),
                    (cx+a,cy+ry),(cx-a,cy+ry),(cx-rx-2,cy)], TEAL)
            ink = WHITE
        else:
            bookend = t in ("start","end")
            d.rect(cx-rx, cy-ry, rx*2, ry*2, NAVY if bookend else WHITE,
                   NAVY if bookend else "448782", 1.35,
                   kind="ellipse" if bookend else "roundRect")
            ink = WHITE if bookend else TEAL
        d.text(cx-rx, cy-.2, rx*2, k, self.fs, ink, True, k+".id", "center")
