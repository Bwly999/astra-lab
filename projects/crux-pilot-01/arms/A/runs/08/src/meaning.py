"""Conservative reading aids; never infer a trend, a denominator or causality."""
from functools import lru_cache
import re

from layout import RUST, BLUE, PLUM, OCHRE, CREAM, PALE, LILAC


MONEY = re.compile(r"[$£¥€￥₩₹]|\b(?:usd|rmb|cny|eur|jpy|gbp|cad|aud|hkd|dollars?|euros?)\b|[亿万千百\d]\s*元", re.I)
FINANCE = re.compile(r"\b(?:money|finance|funds?|release|funding|costs?|budget|spending|cash|revenue|invest\w*|expenses?|capital|fund|cfo)\b|财务|资金|成本|拨款|预算|支出|现金|投资|费用", re.I)
SCOPE = re.compile(r"\b(?:observed|unobserved|denominator|cohorts?|sample|samples|missing|coverage|unknown|uncertain\w*|comparability)\b|口径|样本|范围|缺失|未观测|分母|可比|覆盖", re.I)
BOUND = re.compile(r"^(?:[<>≤≥]|under |over |more than |less than |at least |at most |不足|高于|低于|超过|不超过|至少|至多|小于|大于|不低于)")
POINTS = re.compile(r"\d(?:\.\d+)?\s*pp\b", re.I)


@lru_cache(256)
def basis(name, value, comparison, note):
    """Describe only explicitly signalled properties of the reading.

    'Four missing records' and 'no reading' are different. A comparison
    being unavailable need not mean the reading itself is unavailable.
    """
    n, v, c, detail = [s.strip().casefold() for s in (name, value, comparison, note)]
    nv = n+" "+v
    numeric = bool(re.search(r"\d", v))
    if not numeric:
        if re.search(r"\b(?:suppressed|redacted|withheld|masked)\b|不披露|抑制|未公开|隐去|隐藏", v):
            return "Withheld", "未披露", RUST, CREAM
        if re.search(r"\b(?:not (?:yet )?(?:mature|due|ready|reached|complete)|pending|awaiting|too early|immature|not yet)\b|未成熟|未到期|尚未到|待观察|待核|待定|待出", v):
            return "Pending", "待确认", RUST, CREAM
        if v in ("–", "—", "-", "n/a", "na", "n.a.", "…", "无", "暂无", "不适用"):
            return "No figure", "无数值", RUST, CREAM
        if re.search(r"\b(?:not (?:yet )?(?:known|available|observed|recorded|collected|reported|measured|estimable)|unknown|unavailable|missing|no (?:data|reading|estimate|result))\b|未观测|暂无数据|未知|^缺失|未采集|尚无数据|未上报|无法估算|未测", v):
            return "Data gap", "数据缺口", RUST, CREAM
    if re.search(r"\b(?:not comparable|no valid comparison|incomparable)\b|不可比|无法比较|不能比较|不同口径|口径不同", c):
        return "Not comparable", "不可比", RUST, CREAM
    if BOUND.match(v) and numeric:
        if re.match(r"^(?:[<≤]|under |less than |at most |不足|低于|不超过|至多|小于)", v):
            return "Upper bound", "上界", OCHRE, CREAM
        return "Lower bound", "下界", OCHRE, CREAM
    if not numeric:
        return None
    if re.search(r"\b(?:model(?:led|ed)? (?:only|output)|model[- ]based|modelled|modeled|simulated|simulation)\b|仅模型|模型(?:值|测算|预测|推算)|模拟值", nv) or re.fullmatch(
            r"(?:model only|modelled|modeled|simulated|model output|模型测算|仅模型|模拟值)", c):
        return "Model", "模型", PLUM, LILAC
    if re.search(r"\b(?:estimated?|estimated amount|estimates|expected|forecast(?:ed)?|projected|projection|predicted|indicative)\b|预计|预估|预测|估算|估计|推算|测算|预期|约为|^估值", nv) or re.match(
            r"^(?:estimated (?:from|using|by|at|on)|based on (?:a )?(?:forecast|model)|projection (?:based|from)|据.+估算|由.+推算|本项为估算|仅为预估)", detail):
        # 'Variance vs forecast' is about a comparison, not the forecast itself.
        if not re.search(r"\b(?:vs\.?|against|from|variance|error|accuracy|bias)\b|与.+差|偏差|误差|准确率|相对|较预", n):
            return "Estimate", "估算", PLUM, LILAC
    if re.search(r"\b(?:provisional|preliminary|unaudited|unverified)\b|初步|暂定|暂估|未经审计|待审核", nv):
        return "Provisional", "初步", PLUM, LILAC
    if MONEY.search(v):
        if re.search(r"\b(?:quote|quoted|quotation|bid price)\b|报价|询价", nv):
            return "Quote", "报价", BLUE, PALE
        # Keep a committed amount separate from actual outlay.
        if not re.search(r"\b(?:not|to be|yet|unpaid|pending|remaining|vs|less|plus|excluding)\b|未|拟|不含|待|不计|差额", nv):
            if re.search(r"^(?:cash paid|paid\b|amount paid|paid[- ]to[- ]date)|^已(?:支付|付|拨付)", n):
                return "Paid", "已支付", BLUE, PALE
            if re.search(r"^(?:committed\b|commitments?\b)|^已承诺", n):
                return "Committed", "已承诺", BLUE, PALE
            if re.search(r"\b(?:requested amount|amount requested|funding request)\b|申请(?:额|金额|资金)", n):
                return "Request", "申请额", BLUE, PALE
    if re.search(r"^(?:actual|realized|realised|measured|observed)\b|^实付|^实测|^实际|^已实现|^已入账", n) and not re.search(
            r"\b(?:vs|versus|forecast|planned|projected|expected|to date vs)\b|差额|相对|对比", n):
        return ("Actual" if n.startswith("actual") else "Observed"), "实际", BLUE, PALE
    if "±" in v+" "+c:
        return None
    if re.search(r"\d\s*(?:–|—|~|至|到| to )\s*[$€¥£]?\d", v):
        return "Range", "区间", PLUM, LILAC
    if re.search(r"\b(?:recorded|eligible|completed|matured?|verified|matched|valid) \w+ only\b|^only (?:includes|counts)|仅统计|只统计|仅计入|仅限|仅覆盖", detail):
        return "Subset", "限定样本", BLUE, PALE
    return None


def flag(row):
    return basis(*(row[k] for k in ("name", "value", "comparison", "note")))


def tag(d, m):
    spec = flag(m)
    if not spec:
        return None
    label = d.tr(*spec[:2])
    if (label.casefold() in (m["comparison"].casefold(), m["value"].casefold()) or
            (d.zh and label in m["comparison"] and spec[0]=="Not comparable")):
        return None
    return (label, *spec[2:])


_STOP = set(("the and or what which who how for not are any it that one after with this from into "
             "only where whether until before then decide next keep explain more use about their they "
             "also were was each will than when because all under other").split())


def terms(text):
    t = text.casefold()
    tokens = set(re.findall(r"[a-z]{3,}|\d+(?:\.\d+)?", t)) - _STOP
    for phrase in re.findall("[\u3400-\u9fff]+", t):
        tokens.update(phrase[j:j+2] for j in range(len(phrase)-1))
    return tokens


def sort_metrics(c):
    """Use the requested decision as a tie-breaker within source priorities."""
    decision = terms(c["decision"])
    task = terms(c["task"]+" "+c["title"])
    scope = terms(c["caveat"])
    financial = bool(FINANCE.search(c["audience"]+" "+c["task"]))
    check_scope = bool(SCOPE.search(c["task"]))

    def key(m):
        name = terms(m["name"])
        details = terms(" ".join(m[k] for k in ("value", "comparison", "note")))
        relevance = (10*len(name & decision) + 4*len(name & task) +
                     2*len((details | name) & scope) + 2*len(details & decision) +
                     len(details & task))
        status = flag(m)
        if status and status[2] == RUST:
            relevance += 4
        if check_scope and status and status[0] in ("Subset","Pending","Data gap","Upper bound","Lower bound","Withheld"):
            relevance += 3
        if financial and MONEY.search(m["value"]):
            relevance += 4
        # On budget reviews keep modeled and ranged background figures
        # contiguous. This affects sequence only, never changes attribution.
        group = int(financial and m["priority"]=="normal" and bool(status) and status[2]==PLUM)
        return ({"alert":0, "focus":1, "normal":2}[m["priority"]], group, -relevance)

    return sorted(c["metrics"], key=key)
