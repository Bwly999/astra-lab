"""Read metric semantics conservatively, and infer order from graph structure."""
import re
from collections import defaultdict, deque


def tokens(text):
    latin = re.findall(r"[a-z]{3,}", text.lower())
    cjk = re.findall(r"[\u4e00-\u9fff]+",text)
    return (set(latin)-{"the","and","for","from","with","only","after","per","total","all"}
            |{x[i:i+2] for x in cjk for i in range(len(x)-1)})


def basis(m, zh):
    """Only assign an epistemic label where the source supplies that cue.
    'Other' is contextual evidence, never asserted to be measured or audited."""
    x,c,t,n = (m[k].lower() for k in ("value","comparison","name","note"))
    raw = " ".join([x,c])
    def term(a,b):
        return a if zh else b
    if re.search(r"suppress|redact|withheld|隐去|不披露|不公开|隐藏",raw):
        return term("未披露","Suppressed")
    if re.search(r"not mature|immature|not yet mature|未成熟|未满观察",raw):
        return term("未成熟","Not mature")
    if re.search(r"not comparable|incomparable|不可比|无法比较|口径不同",raw):
        return term("不可比","Not alike")
    if re.fullmatch(r"[-−—…]+|n/?a|unknown|not available|unavailable|no data|缺失|未知|未提供|待定|暂无数据", x.strip()):
        return term("待核实","Data gap")
    if re.search(r"model only|modelled|modeled|模型|模拟",raw+" "+t):
        return term("模型","Model")
    if re.search(r"\bquote\b|\bquotation\b|报价|询价",t+" "+c):
        return term("报价","Quote")
    if re.search(r"\bestimat(?:e|ed|es|ion)\b|\bexpected\b|forecast|projected|provisional|估算|估计|预计|预测|预估",t+" "+raw) and not re.search(r"no estimate|not estimated|未估|没有估",raw):
        return term("估算","Estimate")
    if re.search(r"^(?:estimated|projected|forecast|估算|据估计)", n):
        return term("估算","Estimate")
    if "±" in raw:
        return term("含区间","Interval")
    if re.search(r"\d\s*[–—~至]\s*[$€£¥]?\d",x):
        return term("范围","Range")
    if m["priority"]=="alert":
        return term("需关注","Alert")
    if m["priority"]=="focus":
        return term("重点","Focus")
    return term("背景","Context")


def unit(value):
    return re.sub(r"[\s+\-−±:.,0-9–—<>≤≥]", "", value).casefold()


def peers(a,b):
    # Similar labels and identical units suggest useful adjacent rows.
    # This is a reading order hint, never a license for arithmetic.
    t,u = tokens(a["name"]),tokens(b["name"])
    overlap = len(t&u)/max(1,min(len(t),len(u)))
    return unit(a["value"])==unit(b["value"]) and overlap>=.45


def relevance(c, m):
    t = tokens(m['name'])
    return ({"alert":12,"focus":6,"normal":0}[m["priority"]]
            + min(4,len(t & tokens(c["decision"]))*2)
            + min(2,len(t & tokens(c["title"])))
            + min(1,len(t & tokens(c["task"]))))


def ordered(c,metrics=None):
    rows = sorted(metrics if metrics is not None else c["metrics"],
                  key=lambda m:(-relevance(c,m),m["name"].casefold(),m["id"]))
    result = []
    while rows:
        row = rows.pop(0)
        related = [m for m in rows if peers(row,m)]
        result += [row]+related
        rows = [m for m in rows if m not in related]
    return result


class Graph:
    """A minimum feedback arc layout on at most ten nodes.

    Preserve as many directed links as possible. Break ties with distance
    from a start and prefer returning toward the start. Longest paths in
    the resulting DAG produce ranks, without assuming an AND or OR join.
    """
    def __init__(self,c):
        self.nodes = {n["id"]:n for n in c["nodes"]}
        self.edges = c["edges"]
        self.out = defaultdict(list)
        self.inc = defaultdict(list)
        def key(i):
            n = self.nodes[i]
            return (n["name"],n["owner"],i)
        ids = sorted(self.nodes,key=key)
        for e in self.edges:
            self.out[e["from"]].append(e)
            self.inc[e["to"]].append(e)
        starts = [i for i in ids if self.nodes[i]["type"]=="start" or not self.inc[i]]
        ends = {i for i in ids if self.nodes[i]["type"]=="end"}
        dist = {i:0 for i in starts}
        queue = deque(starts)
        while queue:
            i = queue.popleft()
            for e in self.out[i]:
                if e["to"] not in dist:
                    dist[e["to"]] = dist[i]+1
                    queue.append(e["to"])
        d = {i:dist.get(i,len(ids)) for i in ids}
        ids.sort(key=lambda i:(i in ends, i not in starts,d[i],key(i)))
        bit = {i:1<<j for j,i in enumerate(ids)}
        weights = defaultdict(list)
        for e in self.edges:
            i,j = e["from"],e["to"]
            weights[i].append((bit[j],100+int(d[i]<d[j])*3-int(d[i]>d[j])*3
                               +200*int(i in starts or j in ends)))
        dp = {0:(0,())}
        for mask in range(1,1<<len(ids)):
            options = []
            for k,i in enumerate(ids):
                if bit[i]&mask:
                    prev,seq = dp[mask^bit[i]]
                    cost = sum(w for target,w in weights[i] if target&mask)
                    options.append((prev+cost,seq+(k,)))
            dp[mask] = min(options)
        seq = [ids[k] for k in dp[(1<<len(ids))-1][1]]
        self.rank = {}
        for i in seq:
            self.rank[i] = 1+max((self.rank[e["from"]] for e in self.inc[i] if e["from"] in self.rank),default=-1)
        self.ids = sorted(seq,key=self.rank.get)
        self.pos = {i:j for j,i in enumerate(self.ids)}
        self.layers = [[] for _ in range(1+max(self.rank.values()))]
        for i in self.ids:
            self.layers[self.rank[i]].append(i)
            self.out[i].sort(key=lambda e:(not self.back(e), self.pos[e["to"]], e["when"], e["id"]))
            self.inc[i].sort(key=lambda e:(self.pos[e["from"]],e["when"],e["id"]))

    def back(self,e):
        return self.pos[e["from"]]>=self.pos[e["to"]]

    def incoming(self,i):
        return [e for e in self.inc[i] if not self.back(e)]

    def forward(self,i):
        return [e for e in self.out[i] if not self.back(e)]

    def related(self,i,j):
        return bool({e["from"] for e in self.incoming(i)} & {e["from"] for e in self.incoming(j)})


def pair(e):
    return e["from"]+" → "+e["to"]

