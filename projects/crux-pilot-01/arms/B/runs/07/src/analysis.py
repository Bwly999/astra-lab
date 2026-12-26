"""Conservative cues from source language and from the edge relation."""
import re
from collections import defaultdict, deque
from functools import lru_cache
from itertools import combinations


def pair(edge):
    return edge["from"] + " → " + edge["to"]


class Graph:
    """Order by the graph, even if node labels and input order are arbitrary."""
    def __init__(self, case):
        self.nodes = {n["id"]: n for n in case["nodes"]}
        self.edges = case["edges"]
        self.incoming = defaultdict(list)
        self.outgoing = defaultdict(list)
        for edge in self.edges:
            self.incoming[edge["to"]].append(edge)
            self.outgoing[edge["from"]].append(edge)
        self.order = self._order()
        self.pos = {v:i for i,v in enumerate(self.order)}
        self.layer = {}
        for v in self.order:
            self.incoming[v].sort(key=lambda e:(self.pos[e["from"]], e["when"], e["id"]))
            self.outgoing[v].sort(key=lambda e:(self.back(e), self.pos[e["to"]], e["when"], e["id"]))
            self.layer[v] = max((1+self.layer[e["from"]] for e in self.incoming[v]
                                 if not self.back(e)), default=0)
        self.layers = [[v for v in self.order if self.layer[v]==d]
                       for d in range(1+max(self.layer.values()))]
        self.returns = [e for v in self.order for e in self.outgoing[v] if self.back(e)]

    def back(self, edge):
        return self.pos[edge["from"]] >= self.pos[edge["to"]]

    def forward(self, v):
        return [e for e in self.outgoing[v] if not self.back(e)]

    def before(self, v):
        return [e for e in self.incoming[v] if not self.back(e)]

    def _order(self):
        # A shared bottleneck may receive several independent feedback edges.
        # Removing its only forward exit would minimise the number of returns
        # while destroying normal reachability. Preserve entry reachability
        # first, then favour genuine exits and short directed orderings.
        keys = sorted(self.nodes)
        entry = [v for v in keys if self.nodes[v]["type"]=="start" or not self.incoming[v]]
        depth = {v:0 for v in entry}
        q = deque(entry)
        while q:
            v = q.popleft()
            for e in self.outgoing[v]:
                u = e["to"]
                if u not in depth:
                    depth[u] = depth[v] + 1
                    q.append(u)
        keys.sort(key=lambda v:(self.nodes[v]["type"]!="start",self.nodes[v]["type"]=="end",
                                depth.get(v,99), v))
        bits = {v:1 << i for i,v in enumerate(keys)}
        n = len(keys)
        predecessors = {v:sum(bits[u] for u in set(e["from"] for e in self.incoming[v]))
                        for v in keys}
        followers = {v:sum(bits[u] for u in set(e["to"] for e in self.outgoing[v]))
                     for v in keys}

        @lru_cache(None)
        def best(mask):
            if mask == (1<<n)-1:
                return 0, 0, 0, 0, ()
            options = []
            for i, v in enumerate(keys):
                if mask & bits[v]:
                    continue
                done = mask | bits[v]
                lost, cut, backs, drift, tail = best(done)
                orphan = v not in entry and not (mask & predecessors[v])
                stranded = (self.nodes[v]["type"]!="end" and bool(followers[v])
                            and not (followers[v] & ~done))
                reverse = sum(1 for e in self.outgoing[v] if mask & bits[e["to"]])
                cost = (i-mask.bit_count())**2
                options.append((lost+orphan, cut+stranded, backs+reverse,
                                drift+cost, (v,)+tail))
            return min(options)
        return list(best(0)[-1])


def split_rows(heights, room, limit=3):
    """Keep semantic records whole and minimise worst empty tail."""
    n = len(heights)
    for count in range(1, min(n,limit)+1):
        choices = []
        for cuts in combinations(range(1,n), count-1):
            boundaries = (0,)+cuts+(n,)
            groups = list(zip(boundaries, boundaries[1:]))
            sums = [sum(heights[i:j]) for i,j in groups]
            if max(sums) <= room:
                choices.append((max(sums)-min(sums), -sums[0], groups))
        if choices:
            return min(choices)[-1]
    return None


def cue(m):
    """Descriptors refer to visible metadata, never infer 'actual' by default."""
    name, val, comp, note = [m[k].lower() for k in ("name","value","comparison","note")]
    display = val+" "+comp
    head = name+" "+display
    if re.search(r"suppress|withheld|redact|隐去|隐匿|不披露|隐藏|抑制", display):
        return "suppressed"
    if re.search(r"not (?:yet )?(?:mature|ready)|pending|too early|未成熟|尚未到|待定|待确认|未到期", display):
        return "pending"
    if re.search(r"not comparable|no (?:baseline|comparison)|不可比|无法比较|无可比|无基线",comp):
        return "basis"
    if re.search(r"\b(?:n/?a|not available|not reported|unknown|unavailable|not recorded|missing|no data|no estimate)\b|暂无|未提供|未知|无数据|未记录",display) or val.strip() in ("—","–","-"):
        return "unknown"
    if re.search(r"\b(?:quote|quoted|quotation|bid price)\b|报价|询价",head):
        return "quote"
    if re.search(r"\b(?:model(?:led|ed)?|simulated|scenario)\b|模型|模拟|情景", head):
        return "model"
    if re.search(r"\b(?:forecast\w*|expected|projected|projection|predicted)\b|预计|预期|预测|推算", head):
        return "forecast"
    if "±" in head:
        return "interval"
    if re.search(r"\b(?:estimate[ds]?|est\.|estimated|approximate(?:ly)?)\b|估算|估计|预估|约为",head) or re.match(r"estimated (from|using|by)|估算自",note):
        return "estimate"
    if re.search(r"\d\s*[–~至—]\s*[$€¥£]?\d|\brange\b|区间|范围",val+" "+name):
        return "range"
    if re.search(r"\b(?:only|excluded?|excludes|denominator|excluding)\b|仅统计|分母|不计入|未计入|不含|仅含|剔除",note):
        return "scope"
    return m["priority"]


CUES = {
    "suppressed": ("Suppressed","未披露"), "pending":("Pending","待确认"),
    "unknown":("Data gap","数据缺口"), "basis":("Basis","可比性"),
    "quote":("Quote","报价"), "model":("Model","模型"),
    "forecast":("Forecast","预测"), "interval":("± interval","区间"),
    "estimate":("Estimate","估算"), "range":("Range","范围"),
    "scope":("Scope","统计范围"), "alert":("Alert","重点核查"),
    "focus":("Focus","关注"), "normal":("Context","背景")
}


def priority(m):
    return {"alert":0, "focus":1, "normal":2}[m["priority"]]


def metric_order(data):
    order = ["pending","unknown","suppressed","quote","alert","interval","basis","focus",
             "scope","estimate","range","model","forecast","normal"]
    return sorted(data,key=lambda m:(priority(m), order.index(cue(m)), m["name"], m["id"]))
