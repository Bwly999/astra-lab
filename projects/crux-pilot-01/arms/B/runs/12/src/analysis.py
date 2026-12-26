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


def cut_costs(items, graph=None):
    """Avoid cutting a fork, merge or data family just to balance two pages."""
    costs={}
    for j in range(1,len(items)):
        prev,nxt=items[j-1:j+1]
        if graph:
            left=set(items[:j])
            crossing=sum((e["from"] in left)!=(e["to"] in left) for e in graph.edges)
            cost=max(0,crossing-1)*16
            if graph.layer[prev]==graph.layer[nxt]:
                cost+=52
            if len(graph.forward(prev))>1 or len(graph.before(nxt))>1:
                cost+=26
        else:
            cost=30 if cue(prev)==cue(nxt) else 0
            if priority(prev)==priority(nxt)==0:
                cost+=50
        costs[j]=cost
    return costs


def split_rows(heights, room, limit=3, penalties=None):
    """Keep semantic records whole and minimise worst empty tail."""
    n = len(heights)
    for count in range(1, min(n,limit)+1):
        choices = []
        for cuts in combinations(range(1,n), count-1):
            boundaries = (0,)+cuts+(n,)
            groups = list(zip(boundaries, boundaries[1:]))
            sums = [sum(heights[i:j]) for i,j in groups]
            if max(sums) <= room:
                cost=sum(penalties.get(j,0) for j in cuts) if penalties else 0
                choices.append((max(sums)-min(sums)+cost, -sums[0], groups))
        if choices:
            return min(choices)[-1]
    return None


# Reported type is separate from priority. A forecast or target mentioned only
# as a comparator does not turn an observed value into a forecast or target.
GAPS = ("pending", "basis", "suppressed", "unknown")
PROJECTED = ("forecast", "estimate", "model", "range")


def cue(m):
    return _cue(*(m[k].lower().strip() for k in ("name","value","comparison","note","priority")))


@lru_cache(256)
def _cue(name, val, comp, note, urgency):
    display = val+" "+comp
    primary = name+" "+val
    if re.search(r"\b(?:suppressed|withheld|redacted|masked)\b|隐去|隐匿|不披露|隐藏|抑制", display):
        return "suppressed"
    if re.search(r"not (?:yet )?(?:mature|ready|final)|pending|too early|immature|未成熟|尚未到|待定|待确认|待核|未到期",display):
        return "pending"
    if re.search(r"not comparable|no (?:baseline|comparison)|不可比|无法比较|无可比|无基线",comp):
        return "basis"
    gap = r"^(?:n/?a|not (?:yet )?(?:available|reported|observed|measured|recorded|collected)|unknown|unavailable|missing|no data|no estimate)\b|^(?:暂无|未提供|未知|无数据|未记录|未观测|未采集)"
    if re.search(gap,val) or val in ("—","–","-"):
        return "unknown"
    if re.search(gap,comp) or comp in ("—","–","-"):
        return "basis"
    if re.search(r"\b(?:actuals?|observed|measured|realized)\b|实际|已实现|实测",primary) and not re.search(r"\b(?:vs|versus|expected|minus|forecast|not)\b|预计|对比|差额|预测",primary):
        return "reported"
    if re.search(r"\b(?:quote|quoted|quotation|bid price)\b|报价|询价",primary) or re.fullmatch(r"quoted?|报价",comp):
        return "quote"
    if re.search(r"\b(?:modelled|modeled|simulated|scenario|model (?:output|estimate|only|projection))\b|模型值|模型推|模型估|模拟值|情景测算",primary) or re.match(r"^(?:model only|modelled|modeled|仅模型|模型值)",comp):
        return "model"
    if re.search(r"\b(?:forecast|forecasted|expected|projected|projection|predicted)\b|预计|预期|预测|推算", primary) or re.fullmatch(r"forecast|projected|预测值",comp):
        return "forecast"
    if "±" in display:
        return "interval"
    if re.search(r"\b(?:estimates?|estimated|approximate(?:ly)?)\b|估算|估计|预估|约为",primary) or re.match(r"^(?:estimated (from|using|by)|估算自)",note):
        return "estimate"
    if re.search(r"\d\s*[–~至—]\s*[$€¥£]?\d|\brange\b|区间|范围",val):
        return "range"
    if re.search(r"\b(?:only\.|excluded?|excludes|denominator|excluding|restricted to|sample of|limited to)|仅统计|分母|不计入|未计入|不含|仅含|剔除",note):
        return "scope"
    return urgency


CUES = {
    "suppressed": ("Suppressed","未披露"), "pending":("Pending","待确认"),
    "unknown":("Data gap","数据缺口"), "basis":("Basis","比较口径"),
    "quote":("Quote","报价"), "model":("Model","模型"),
    "forecast":("Forecast","预测"), "interval":("± interval","区间"),
    "estimate":("Estimate","估算"), "range":("Range","范围"),
    "reported":("Reported","报告值"), "scope":("Scope","统计范围"),
    "alert":("Priority","重点核查"), "focus":("Focus","关注"), "normal":("Context","背景")
}


def priority(m):
    return {"alert":0, "focus":1, "normal":2}[m["priority"]]


@lru_cache(256)
def terms(text):
    text=text.lower()
    english = set(re.findall(r"[a-z]{4,}",text)) - {"with","from","this","that","more","than","before","after","about"}
    chinese = set(re.findall(r"(?=([\u4e00-\u9fff]{2}))",text))
    return english | chinese


def relevance(m, case):
    """Tie-break with the action, task and audience. Never generate claims from overlap."""
    if not case:
        return 0
    name = terms(m["name"])
    task = terms(case["task"])
    action = terms(case["decision"])
    points = 4*len(name & action) + 2*len(name & task) + len(name & terms(case["audience"]))
    if cue(m) in GAPS and re.search(r"missing|unknown|unobserved|suppres|缺失|未知|未观测|缺口",case["task"],re.I):
        points += 3
    if cue(m) in PROJECTED+("quote",) and re.search(r"budget|estimate|forecast|cost|actual|spend|预算|金额|预估|估算|成本",case["task"],re.I):
        points += 2
    return points


def metric_order(data, case=None):
    order = ["pending","unknown","suppressed","quote","alert","interval","basis","focus",
             "scope","estimate","range","model","forecast","reported","normal"]
    return sorted(data,key=lambda m:(priority(m),-relevance(m,case),order.index(cue(m)),m["name"],m["id"]))
