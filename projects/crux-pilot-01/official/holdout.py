"""Held-out distributions. Only pilot.py draws cases, after all submissions freeze."""
import random
import string
from development import evidence, process

# Fictional organization, service type, focus area, audience.
SERVICE = [
    ("en","Moss County Library","book holds","mobile desk","Library service director"),
    ("en","Delta Tram","fare appeals","river terminal","Passenger services team"),
    ("en","Fieldstone Museum","school visits","west gallery","Learning program trustees"),
    ("zh","岚山单车","调度工单","东区","城市运维值班经理"),
    ("en","Bell Archive","scan requests","map room","Public archive managers"),
    ("zh","小河工坊","定制订单","装配区","生产一线领班"),
]
BUDGET = [
    ("en","June Theatre","touring set","sets and props","Tour finance committee"),
    ("en","Birch Park","trail renewal","stonework","Parks funding board"),
    ("en","Civic Sound","summer recording","studio hire","Festival producers"),
    ("zh","远山书局","书展布置","场地租赁","经营预算委员会"),
    ("en","Cedar Yard","loading bay upgrade","electrical work","Depot general manager"),
    ("zh","环岛天文台","科普展厅改造","灯光系统","项目出资方代表"),
]
FLOWS = [
    ("en","Sage Editions","translation rights","Rights desk","Language editor","Rights manager","Editors"),
    ("en","Acorn Rail","group travel","Group desk","Route planner","Duty officer","Station supervisors"),
    ("en","Portico Center","venue booking","Booking desk","Site manager","Events lead","Event coordinators"),
    ("zh","北窗美术馆","跨馆借展","藏品组","运输组","馆长","展览专员"),
    ("en","Cardinal Ferry","freight permit","Port desk","Load planner","Harbor lead","Freight agents"),
    ("en","Lightbox News","syndication","News desk","Copy editor","Publisher","Regional newsrooms"),
    ("en","Frame Guild","exhibition grant","Intake desk","Budget team","Board chair","New grant assistants"),
    ("zh","泊远车队","临时调车","调度组","场站组","值班经理","调车员"),
    ("en","Tide Arena","tournament entry","Entry desk","Fixture lead","Head referee","Volunteer coordinators"),
    ("zh","木禾社区","托管场地预约","社区窗口","场地专员","街道主管","新入职窗口人员"),
    ("en","Nettle Campus","research travel","Program office","Trip planner","Faculty lead","Department leads"),
    ("zh","明舟影展","露天放映许可","资料组","场务组","总监","放映负责人"),
]
MAIN_DATA = [("service",0,5),("budget",0,6),("service",1,7),("budget",1,8),
             ("service",2,9),("budget",2,10),("service",3,8),("budget",3,7)]
STRESS_DATA = [("service",4,11),("budget",4,12),("service",5,12),("budget",5,11)]
MAIN_FLOW = [(i, 1+i%4) for i in range(8)]
STRESS_FLOW = [(i, 3+i%2) for i in range(8,12)]


def service(r, data, n, stress):
    lang,org,unit,site,audience = data
    t = lambda a,b: b if lang=="zh" else a
    count = r.randint(850,28700)
    share, change = r.randint(24,49), r.randint(4,14)
    wait = r.choice([27,42,58,61,79,115])
    missing = r.randint(11,102)
    cost = r.randrange(320,931,10)
    window = r.choice([7,14,21])
    title = t(f"Delays at the {site} need a targeted response",f"{site}的{unit}积压需要定点处理")
    task = t("Decide whether a temporary staffing change is justified. Show the limits of the comparison.",
             "判断是否值得调整班次，同时交代比较数据的局限。")
    decision = t(f"Cover the {site} for {window} days before changing the schedule for all {unit}.",
                 f"先在{site}加派人手试行 {window} 天，再考虑调整全部{unit}的排班。")
    caveat = t(f"{missing} records have no closing time. The median excludes them, and site shares use only assigned records.",
               f"{missing} 条记录缺少办结时间，计算中位数时已排除。各区域占比的分母仅包含已分配的记录。")
    week = r.randint(12,35)
    source = t(f"{org} · Weekly register · Week {week}", f"{org} · 周台账 · 第 {week} 周")
    rows = [
        (t("Incoming "+unit,"新增"+unit),f"{count:,}",f"{r.choice(['+','−'])}{r.randint(1,9)}.{r.randrange(10)}%",
         t("Counted on arrival, including cases still open.","按进入队列的时间统计，包括尚未办结的记录。"),"normal"),
        (t(f"Backlog at the {site}",site+"积压占比"),f"{share}%",t(f"+{change} pp",f"增加 {change} 个百分点"),
         t("Share of all open cases with a recorded location.","仅计算可以确认所属区域的未办结记录。"),"alert"),
        (t("Median wait","等待时间中位数"),t(f"{wait} min",f"{wait} 分钟"),t(f"+{r.randint(5,21)} min",f"增加 {r.randint(5,21)} 分钟"),
         t("From intake to first response for completed cases.","从登记到首次响应，仅含已完成记录。"),"focus"),
        (t("Unfinished records","结束时间缺失"),f"{missing}",t("No prior count","无历史口径"),
         t("An import changed the timestamp field halfway through the reporting period.","统计期内导入系统更换了时间字段，无法按旧口径比较。"),"alert"),
        (t("Temporary coverage","临时增援成本"),t("$","¥")+f"{cost:,}",t("Per week","每周"),
         t("Estimate covers wages and handoff time only.","估算只包括工资和交接时间。"),"focus"),
        (t("Escalations","升级处理"),"0",t("Unchanged","持平"),t("No formal referrals were logged.","没有正式转交记录。"),"normal"),
        (t("Weekend share","周末占比"),f"{r.randint(11,29)}%",t("±2 pp","±2 个百分点"),t("Estimated from a rotating sample.","按轮换抽样估计。"),"normal"),
        (t("Repeat cases","重复登记"),"<10",t("Suppressed","隐藏精确值"),t("Small groups are withheld.","小样本组不展示精确数量。"),"normal"),
        (t("Cases awaiting allocation","尚未分配"),str(r.randint(2,30)),t("At cut-off","统计截止时点"),t("Excluded from location shares.","不计入区域占比。"),"normal"),
        (t("First review","首次复核"),t("Pending","待定"),t("No estimate","暂无估算"),t("The reviewer has not completed a full week.","复核人员尚未完成一个完整工作周。"),"normal"),
        (t("Late arrivals","超过截止时间到达"),f"{r.randint(3,7)}.{r.randint(1,9)}%",t("−0.3 pp","下降 0.3 个百分点"),
         t("The site changed its intake window. Interpret this measure alongside the new schedule.","该区域刚刚更改接收时段，解读这一指标时应同时查看新的排班表。"),"focus"),
        (t("Pending quality checks","质量复核等待中"),str(missing),t("Snapshot","时点值"),
         t("This count comes from a separate queue and may include cases with complete timestamps.","数据取自另一条队列，其中可能包含时间字段完整的记录。"),"normal")]
    return build_data(r,lang,title,audience,task,decision,caveat,source,rows[:n],stress)


def budget(r,data,n,stress):
    lang,org,unit,site,audience = data
    t = lambda a,b: b if lang=="zh" else a
    money = lambda n: t("$","¥") + f"{n:,}"
    cap = r.randint(28,290)*1000
    over = r.randint(25,165)*100
    cost = r.randint(20,65)*cap//100
    risk = r.randint(10,23)
    title = t(f"The {unit} forecast is over budget",f"{unit}的预计开支已超预算")
    task = t("Decide whether to sign a new agreement. Separate actual costs, exposure and uncertain offsets.",
             "判断是否签署新合同，区分已发生成本、潜在风险和尚未确认的抵扣。")
    decision = t(f"Hold new commitments. Ask for a revised {site} quote before signing.",f"暂停新增承诺。签署前请供应商重新提交{site}报价。")
    caveat = t("The forecast includes tax but excludes possible rebates. Unconfirmed savings must not be booked against the funding gap.",
               "预测含税，未计入可能的返还。未经确认的节省不能用于冲抵资金缺口。")
    rev = r.randint(2,8)
    source = t(f"{org} · Cost review · Version {rev}",f"{org} · 成本复核 · 第 {rev} 版")
    rows = [
        (t("Approved budget","已批预算"),money(cap),t("Fixed","已锁定"),t("Includes the initial reserve.","包含原始预备金。"),"normal"),
        (t("Paid to date","已支付"),money(cost),t("Cleared","已结算"),t("Invoice dates are used for the cut-off.","截止日期按发票日期计算。"),"normal"),
        (t("Forecast at completion","完工预测"),money(cap+over),t("Tax included","含税"),t("Based on the latest quotes for all suppliers.","按各供应商最近一次有效报价计算。"),"focus"),
        (t("Headroom","可用余量"),"−"+money(over),t("Against budget","相对已批预算"),t("Negative means a funding shortfall.","负值代表资金缺口。"),"alert"),
        (t(site.capitalize()+" quote",site+"报价"),f"+{risk}%",t("Since tender","相对招标时"),
         t("The rate expires before the next scheduled approval meeting.","该报价在下一次例行审批会之前到期。"),"alert"),
        (t("Potential rebate","可能返还"),t("Unconfirmed","未确认"),t("Excluded","未计入"),t("Awaiting written confirmation.","尚待书面确认。"),"focus"),
        (t("Release lead time","拨款时间"),t("5–8 days","5–8 天"),t("Working days","工作日"),t("Requires both signatories.","须两位负责人共同签字。"),"normal"),
        (t("Disputed invoices","争议发票"),"0",t("No change","持平"),t("All previous exceptions are closed.","历史例外均已关闭。"),"normal"),
        (t("Reserve used","预备金使用率"),f"{r.randint(42,91)}%",t("Of original","按初始金额"),
         t("Internal transfers consume reserve without changing the approved total.","内部调拨会占用预备金，但不改变批准总额。"),"normal"),
        (t("Quote uncertainty","报价不确定性"),"±3.5%",t("Indicative","参考值"),t("Excludes changes to the scope.","不包括范围变更。"),"normal"),
        (t("Unsigned addenda","未签署补充协议"),str(r.randint(2,5)),t("Open","未关闭"),
         t("Procurement cannot combine these agreements because their delivery milestones differ.","因各协议约定的交付里程碑不同，采购部门无法将这些协议合并。"),"focus"),
        (t("Cancellation deadline","取消期限"),t("48 h","48 小时"),t("After notice","自通知起"),
         t("Clock starts on receipt of written notice, not on the date shown in the draft.","自收到书面通知时开始计算，草案所列日期不作为依据。"),"normal")]
    return build_data(r,lang,title,audience,task,decision,caveat,source,rows[:n],stress)


def build_data(r,lang,title,audience,task,decision,caveat,source,rows,stress):
    if stress:
        source += " · "+"".join(r.choices(string.ascii_uppercase+string.digits,k=28))
        caveat += (" 复核范围不含截止后收到的修订记录，引用时请保留版本号。" if lang=="zh" else
                   " Keep this version reference with any extract. Corrections received after closing are excluded.")
    r.shuffle(rows)
    case = evidence(lang,title,audience,task,decision,caveat,source,rows)
    for m, idx in zip(case["metrics"],r.sample(range(11,99),k=len(rows))):
        m["id"] = "v"+str(idx)
    return case


def flow(r,data,variant,stress):
    lang,org,subject,desk,tech,lead,audience = data
    t = lambda a,b: b if lang=="zh" else a
    parallel = variant in (2,4)
    loop = variant in (3,4)
    hours = r.choice([12,24,36,48,72])
    rev = r.randint(3,16)
    title = t(f"How a {subject} request reaches sign-off",f"{subject}申请如何完成审批")
    decision = (t(f"{lead} signs only after both reviews refer to the same request version.",
                  f"两项审核都指向同一版本的申请时，{lead}才能签字。") if parallel else
                t(f"{lead} signs after the assigned review. Use the specialist route for exceptions.",
                  f"指定审核完成后由{lead}签字，例外情形走专项审核。"))
    task = t("Show who can approve the request, which reviews are required, and how to handle an exception.",
             "说明谁可以批准申请、需要完成哪些审核，以及例外情形该怎样处理。")
    caveat = t(f"After {hours} hours with no response, alert the {desk.lower()}. A missed deadline never counts as approval.",
               f"超过 {hours} 小时未收到回复时通知{desk}。超时不代表通过审批。")
    source = t(f"{org} · Operating guide · Revision {rev}", f"{org} · 操作手册 · 第 {rev} 版")
    nodes = [
        ("a",t("Register the request","登记申请"),desk,t(f"Open one record for the {subject} request.",f"为本次{subject}申请建立唯一档案。"),"start"),
        ("b",t("Assign the review","分配审核"),desk,
         t("Send the same revision to both reviewers.","将同一版本同时发给两名审核人。") if parallel else
         t("Select one route based on the exception flag.","根据例外标记选择一条审核路径。"),"gate"),
        ("c",t("Check the record","核对资料"),desk,t("Confirm the names and the effective date.","确认申请人姓名及生效日期。"),"action"),
        ("d",t("Check feasibility","检查可行性"),tech,t("Record capacity constraints and any special terms.","记录容量限制和全部特殊条款。"),"action"),
        ("e",t("Review and sign","复核签字"),lead,
         t("Match the revision stamps before signing.","签字前核对两份审核的版本戳。") if parallel else
         t("Verify the chosen route and its outcome.","确认所选审核路径及其结果。"),"gate"),
        ("f",t("Notify the applicant","通知申请人"),desk,t("Send the signed record and the next deadline.","发送签署记录及下一次截止日期。"),"end")]
    edges = [("a","b",t("Record created","档案建立")),
             ("b","c",t("Start record check","开始资料核对") if parallel else t("Standard request","常规申请")),
             ("b","d",t("Start feasibility check","开始可行性检查") if parallel else t("Exception flagged","已标记例外")),
             ("c","e",t("Record checked","资料已确认")),("d","e",t("Terms reviewed","条款已复核")),
             ("e","f",t("Signed","签字完成"))]
    if loop:
        nodes.insert(-1,("g",t("Correct the request","补正申请"),t("Applicant","申请人"),
                         t("Keep the original reference and increment its version.","保留原编号并更新版本。"),"action"))
        edges.extend([("e","g",t("Correction required","需补正")),("g","b",t("New version filed","新版已提交"))])
    if r.choice([True,False]) or stress:
        nodes[0] = (*nodes[0][:-1],"action")
        nodes.insert(0,("h",t("Prepare the file","准备文档"),t("Applicant","申请人"),
                        t("Attach the form and a dated supporting document.","附上申请表和注明日期的证明文件。"),"start"))
        edges.insert(0,("h","a",t("File submitted","资料已提交")))
    if stress:
        nodes[-1] = (*nodes[-1][:-1],"action")
        nodes.extend([("i",t("Confirm receipt","确认送达"),desk,
                       t("Use the delivery event recorded by the service. A queued message does not count as received.",
                         "以服务端的送达事件为准，进入发送队列的消息不算已送达。"),"gate"),
                      ("j",t("Archive the record","归档"),t("Records team","档案组"),
                       t("Keep the signed version and the delivery record together.","签署版本和送达记录必须一并保存。"),"end")])
        edges.extend([("f","i",t("Notice sent","已发出通知")),("i","f",t("Delivery failed","送达失败")),
                      ("i","j",t("Receipt recorded","收到回执"))])
        caveat += t(" Keep unresolved requests open during a transfer of ownership and preserve all previous review stamps.",
                    "负责人交接期间不得关闭尚未解决的申请，所有历史审核标记都要保留。")
    names = r.sample("ABCDEFGHJKLMNPQRSTUVWX",len(nodes))
    if stress:
        names = [a+str(r.randint(1,9)) for a in names]
    lookup = dict(zip([i[0] for i in nodes],names))
    nodes = [(lookup[i],*fields) for i,*fields in nodes]
    edges = [(lookup[u],lookup[v],cond) for u,v,cond in edges]
    r.shuffle(edges)
    if variant in (2,3) or stress:
        r.shuffle(nodes)
    case = process(lang,title,audience,task,decision,caveat,source,nodes,edges)
    for e,idx in zip(case["edges"],r.sample(range(11,99),len(edges))):
        e["id"] = "route"+str(idx)
    return case


def validate_input(case):
    if case["kind"]=="evidence":
        m = case["metrics"]
        assert len(m)==len({r["id"] for r in m})
        assert sum(r["priority"]=="alert" for r in m)>=1
    else:
        nodes = {x["id"] for x in case["nodes"]}
        start = {x["id"] for x in case["nodes"] if x["type"]=="start"}
        end = {x["id"] for x in case["nodes"] if x["type"]=="end"}
        assert len(start)==len(end)==1
        assert len(nodes)==len(case["nodes"])
        for u,v,initial in [("from","to",start),("to","from",end)]:
            reach = initial.copy()
            for _ in nodes:
                reach |= {e[v] for e in case["edges"] if e[u] in reach}
            assert reach == nodes


def samples(seed,stress):
    rng = random.Random(int(seed,16))
    rows = []
    for label,k,n in (STRESS_DATA if stress else MAIN_DATA):
        f,pop = (budget,BUDGET) if label=="budget" else (service,SERVICE)
        rows.append(f(rng,pop[k],n,stress))
    for k,variant in (STRESS_FLOW if stress else MAIN_FLOW):
        rows.append(flow(rng,FLOWS[k],variant,stress))
    rng.shuffle(rows)
    for i,case in enumerate(rows,1):
        validate_input(case)
        yield f"q{i:02d}",case
