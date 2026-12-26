"""Read metric semantics conservatively, and infer order from graph structure."""
import re
from decimal import Decimal, InvalidOperation
from collections import defaultdict, deque


AMOUNT = re.compile(r"([$¥€£￥])\s*(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(thousand|million|billion|bn|mn|[kmb万亿]?)"
                    r"(?![\w–—]|[.,]\d|\s*[-–—~至]\s*\d)",re.ASCII|re.I)


def amounts(s):
    values = set()
    for m in AMOUNT.finditer(s):
        # Ranges, bounds and signed changes cannot identify a single price.
        if (re.search(r"[-–—~至−+±≤≥<>≈(（]\s*$",s[:m.start()])
                or re.search(r"[$¥€£￥]\s*[\d.,]+\s*(?:thousand|million|billion|bn|mn|[kmb万亿]?)\s+to\s*$",s[:m.start()],re.I)
                or re.match(r"\s*(?:[-–—~至±]|to\b)\s*[$¥€£￥]?\s*\d",s[m.end():],re.I)):
            continue
        try:
            v = Decimal(m[2].replace(",","")+(m[3] or ""))
            scale = {"k":3,"thousand":3,"m":6,"mn":6,"million":6,
                     "b":9,"bn":9,"billion":9,"万":4,"亿":8}.get(m[4].lower(),0)
            values.add((m[1],v.scaleb(scale)))
        except InvalidOperation:
            continue
    return values


def decision_amount(case,rows):
    """Use a unique exact amount as a reading-order hint only."""
    mentioned = amounts(case["decision"])
    hits = []
    for m in rows:
        prices = amounts(m["value"])
        if len(prices)==1 and prices & mentioned and not re.search(r"[-−+±<>≤≥–—至]",m["value"]):
            hits.append(m["id"])
    return set(hits) if len(hits)==1 else set()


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
    if re.search(r"not (?:directly )?comparable|incomparable|no comparable|不可比|无法比较|口径不同",raw):
        return term("不可比","Not comparable")
    if re.fullmatch(r"[-−—…]+|n/?a|unknown|not (?:yet )?available|unavailable|no data|no estimate|pending|not reported|not measured|insufficient data|missing|缺失|未知|未提供|待定|暂无数据|尚无数据|未测量|未统计", x.strip()):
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


def exclusive_order(edges):
    """Only declare alternatives with a shared, complementary threshold."""
    if len(edges)!=2 or edges[0]["to"]==edges[1]["to"]:
        return None
    def bound(edge):
        text = edge["when"].strip().lower()
        if text in ("yes","no","是","否"):
            return int(text in ("no","否")), "yes/no"
        for n,pattern in enumerate((
                r"(?:up to|at most|no more than|<=|≤|不超过|至多|不高于)",
                r"(?:above|over|more than|greater than|>|超过|高于|大于)",
                r"(?:under|below|less than|<|低于|小于)",
                r"(?:at least|>=|≥|不少于|至少|不低于)")):
            m = re.fullmatch(pattern+r"\s*([$¥€£￥]?\s*[\d.,]+\s*[%多英日美元天小时分秒件箱人次周a-z]*)",text)
            if m and re.search(r"\d",m[1]):
                return n, re.sub(r"\s+","",m[1])
        return -1, None
    (a,t),(b,u) = map(bound,edges)
    if t and t==u and {a,b} in ({0,1},{2,3}):
        return [e["to"] for e in (edges if a<b else edges[::-1])]
    return None


class Graph:
    """A minimum feedback arc layout on at most ten nodes.

    Every reachable step must have a forward path from an entry. Minimizing
    the number of returns alone can invert a normal step shared by two loops.
    Among reachable orders, prefer returns pointing back toward the entry.
    Longest paths through the remaining edges produce visual ranks.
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
        parents = defaultdict(int)
        for e in self.edges:
            i,j = e["from"],e["to"]
            parents[j] |= bit[i]
            cost = 100+max(-24,min(24,12*(d[j]-d[i])))
            if re.search(r"\b(fails?|failed|rejected|rework|retry|rollback|returned|errors? return|corrections?)\b|返工|退回|未达标|不合格|失败|驳回|重做",e["when"],re.I):
                cost -= 45
            weights[i].append((bit[j],cost+300*int(i in starts or j in ends)))
        dp = {0:(0,())}
        for mask in range(1,1<<len(ids)):
            options = []
            for k,i in enumerate(ids):
                prefix = mask^bit[i]
                if not (mask&bit[i]) or prefix not in dp:
                    continue
                if i in dist and i not in starts and not (prefix&parents[i]):
                    continue
                prev,seq = dp[prefix]
                cost = sum(w for target,w in weights[i] if target&mask)
                options.append((prev+cost,seq+(k,)))
            if options:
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
        self.choice = set()
        for k,layer in enumerate(self.layers):
            if k and len(layer)==2 and len(self.layers[k-1])==1:
                source = self.layers[k-1][0]
                by_bound = exclusive_order(self.forward(source))
                if by_bound and set(by_bound)==set(layer):
                    self.choice.add(k)
                    layer[:] = by_bound
        self.ids = [i for layer in self.layers for i in layer]
        self.pos = {i:j for j,i in enumerate(self.ids)}
        for i in self.ids:
            self.out[i].sort(key=lambda e:(not self.back(e), self.pos[e["to"]], e["when"], e["id"]))
            self.inc[i].sort(key=lambda e:(self.pos[e["from"]],e["when"],e["id"]))

    def back(self,e):
        return self.pos[e["from"]]>=self.pos[e["to"]]

    def incoming(self,i):
        return [e for e in self.inc[i] if not self.back(e)]

    def forward(self,i):
        return [e for e in self.out[i] if not self.back(e)]

    def mirrors_branches(self,i,returns):
        """Permit column alignment only for a complete one-to-one return."""
        k = self.rank[i]
        return (k>0 and len(returns)>1 and
                [e["to"] for e in returns]==self.layers[k-1] and
                [e["from"] for e in self.incoming(i)]==self.layers[k-1])

    def related(self,i,j):
        return bool({e["from"] for e in self.incoming(i)} & {e["from"] for e in self.incoming(j)})


def pair(e):
    return e["from"]+" → "+e["to"]
