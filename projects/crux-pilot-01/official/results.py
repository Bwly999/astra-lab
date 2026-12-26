"""Paired case-level descriptive analysis. Only admitted blind data create grade statistics."""
from collections import Counter, defaultdict
from itertools import combinations
from statistics import mean, median
from core import *

PAIRS = [("A","base"),("B","base"),("C","base"),("B","A"),("C","B"),("C","A")]


def rnd(x):
    return round(x,4)


def qtile(xs,f):
    if not xs:
        return None
    arr=sorted(xs)
    pos=(len(arr)-1)*f
    i=int(pos)
    return rnd(arr[i]+(arr[min(i+1,len(arr)-1)]-arr[i])*(pos-i))


def efficiency(rows,key):
    xs=[r[key] for r in rows if key in r]
    return {"n":len(xs),"median":rnd(median(xs)) if xs else None,"p90":qtile(xs,.90)}


def mechanical(data):
    out={}
    for label in ("all","evidence","process"):
        cases={q:g for q,g in data.items() if label=="all" or g["base"]["kind"]==label}
        if not cases:
            continue
        block={}
        for m in MODELS:
            rows=[g[m] for g in cases.values()]
            rates=[r["visible_rate"] for r in rows]
            block[m]={**summary(rows),"macro_visible":rnd(mean(rates)),"p10_visible":qtile(rates,.10),
                      "min_visible":min(rates),"visible_lt_90pct":sum(x<.9 for x in rates),
                      "matching_replays":sum(r.get("deterministic") is True for r in rows),
                      "severe_cases":[q for q,g in cases.items() if g[m]["severe"]],
                      "timings":{k:efficiency(rows,k) for k in ("compose_s","replay_s","export_s","total_s","bytes")},
                      "manual_check_cases":[q for q,g in cases.items() if g[m]["severe"] or any(g[m]["issue_counts"].values())]}
        block["paired"]={}
        for a,b in PAIRS:
            delta=[g[a]["visible_rate"]-g[b]["visible_rate"] for g in cases.values()]
            block["paired"][a+"-"+b]={"n":len(cases),"mean_visible_diff":rnd(mean(delta)),
                                       "new_severe":[q for q,g in cases.items() if g[a]["severe"] and not g[b]["severe"]],
                                       "resolved_severe":[q for q,g in cases.items() if not g[a]["severe"] and g[b]["severe"]],
                                       "lost_10pp_or_more":[q for q,g in cases.items() if g[b]["visible_rate"]-g[a]["visible_rate"]>=.10-1e-7]}
        out[label]=block
    return out


def interval(deltas,strata):
    """Exploratory 95% percentile interval, resampling cases within family."""
    if len(deltas)<4:
        return None
    rng=random.Random(73021)
    buckets=defaultdict(list)
    for k,v in deltas.items():
        buckets[strata[k]].append(v)
    boot=[mean(x for vals in buckets.values() for x in rng.choices(vals,k=len(vals))) for _ in range(2000)]
    return [qtile(boot,.025),qtile(boot,.975)]


def score_pairs(a,b,per_case,strata,structural,complete):
    d={q:g[a]["grade"]-g[b]["grade"] for q,g in per_case.items()}
    paired_worse=[q for q,g in per_case.items() if d[q]<=-2 or (g[a]["grade"]<3<=g[b]["grade"])]
    new_critical=[q for q,g in per_case.items() if g[a]["critical"] and not g[b]["critical"]]
    hard=structural["new_severe"]
    result=dict(n=len(d),mean_delta=rnd(mean(d.values())),median_delta=rnd(median(d.values())),
                wtl=[sum(x>0 for x in d.values()),sum(x==0 for x in d.values()),sum(x<0 for x in d.values())],
                deltas={q:rnd(x) for q,x in d.items()},exploratory_95pct_case_bootstrap=interval(d,strata),
                grade_regressions=paired_worse,new_reviewer_critical=new_critical,new_mechanical_severe=hard)
    if complete and b=="base":
        result["mean_target_reached"]=mean(d.values())>=.5
        result["target_and_no_new_severe"]=result["mean_target_reached"] and not (hard or paired_worse or new_critical)
    return result


def blind(data, packets, which):
    if not packets:
        return None
    raw=defaultdict(lambda:defaultdict(list))
    for p in packets:
        for row in p["ratings"]:
            raw[row["case"]][row["source"]].append(row)
    out={"packets":[p["packet"] for p in packets],"rater_count":len(set(p["rater"] for p in packets)),
         "covered":len(raw),"candidate_cases":len(data),"complete":set(raw)==set(data),"subsets":{}}
    check(set(raw)<=set(data),"Unexpected rated case")
    per_case={}
    for q,g in raw.items():
        check(set(g)==set(MODELS) and len(set(len(r) for r in g.values()))==1,"Unpaired ratings")
        per_case[q]={m:dict(grade=mean(r["grade"] for r in group),
                           critical=any(r["critical"]=="yes" for r in group),n=len(group))
                     for m,group in g.items()}
    out["per_case"]=per_case
    strata={q:g["base"]["kind"] for q,g in data.items()}
    for label in ("all","evidence","process"):
        group={q:g for q,g in per_case.items() if label=="all" or strata[q]==label}
        if not group:
            continue
        sub={}
        for m in MODELS:
            grades=[g[m]["grade"] for g in group.values()]
            individual=[r["grade"] for q in group for r in raw[q][m]]
            diffs=[abs(i["grade"]-j["grade"]) for q in group for i,j in combinations(raw[q][m],2)]
            sub[m]=dict(cases=len(grades),mean_mapped=rnd(mean(grades)),median_case_grade=rnd(median(grades)),
                        p10_case_grade=qtile(grades,.1),min_case_grade=rnd(min(grades)),
                        count_case_mean_le2=sum(g<=2 for g in grades),raw_rating_histogram={str(i):individual.count(i) for i in range(1,6)},
                        low_rating_case_weighted=rnd(mean(mean(r["grade"]<=2 for r in raw[q][m]) for q in group)),
                        exact_agreement=rnd(mean(d==0 for d in diffs)) if diffs else None,
                        within_one_agreement=rnd(mean(d<=1 for d in diffs)) if diffs else None,
                        agreement_pairs=len(diffs))
        paired=mechanical({q:data[q] for q in group})["all"]["paired"]
        complete=label=="all" and which=="main" and out["complete"]
        sub["paired"]={a+"-"+b:score_pairs(a,b,group,strata,paired[a+"-"+b],complete) for a,b in PAIRS}
        out["subsets"][label]=sub
    return out


def admitted():
    rows=[]
    for f in sorted((PRIVATE/"ratings").glob("*.json")):
        rec=read(f)
        key=PRIVATE/"keys"/(rec["packet"]+".json")
        csv=RECORDS/"blind"/rec["packet"]/"ratings.csv"
        check(rec["independent"] and rec["kind"] in {"model","human"} and rec["ref"] and rec["calibration_note"],
              "No review provenance")
        check(digest(key)==rec["key_sha256"] and digest(csv)==rec["ratings_sha256"],"Ratings or mapping changed")
        from blind import parse_csv
        check(rec["ratings"]==parse_csv(csv,read(key)["items"]),"Decoded ratings changed")
        rows.append(rec)
    return rows


def report():
    all_ratings=admitted()
    out={"created":now(),"registration":digest(LOCK),"arms":{},"sets":{}}
    notes=["# CRUX · 冻结候选的配对结果","",
           "按题配对，常规留出和独立压力题分别呈现。可见性、碰撞、对比度和编辑检查属于机械代理。","","## 实际投入","",
           "|实验臂|开发秒|总墙钟秒|开发检查和提交|开发题调用|记录的路线数|人工介入数|",
           "|--|--:|--:|--:|--:|--:|--:|"]
    for m in MODELS[1:]:
        s=read(RECORDS/"sealed"/m/"seal.json")
        c={k:s[k] for k in ["thread","model_reported_by_coordinator","mode","submitted_work_s","submitted_wall_s",
                           "clock_credit_s","call_count","dev_case_count","selected_call","submitted","developer_report",
                           "git_local_branches","source_sha256","review_receipt"]}
        out["arms"][m]=c
        notes.append(f"|{m}|{s['submitted_work_s']}|{s['submitted_wall_s']}|{s['call_count']}|{s['dev_case_count']}|"
                     f"{s['developer_report'].get('routes','未报')}|{s['developer_report'].get('human_inputs','未报')}|")
    notes += ["","实际模型与模式来自协调者记录。独立评审时间和回执另列于 JSON，平台未给出精确 token 成本。"]
    for which in SETS:
        data=all_outputs(which)
        mech=mechanical(data)
        seen={}
        for kind in ("model","human"):
            grades=blind(data,[p for p in all_ratings if p["set"]==which and p["kind"]==kind],which)
            if grades is not None:
                seen[kind]=grades
        out["sets"][which]={"objective":mech,"blind":seen}
        notes += ["",f"## {which} · {len(data)} 题","",
                  "|候选|成功|可见事实|可编辑字段|编辑复测|严重问题|比起点新增严重|最差可见率|生成中位秒|",
                  "|--|--:|--:|--:|--:|--:|--:|--:|--:|"]
        for m in MODELS:
            r=mech["all"][m]
            n=len(mech["all"]["paired"][m+"-base"]["new_severe"]) if m!="base" else "—"
            notes.append(f"|{m}|{r['completed']}|{r['visible']}/{r['required']}|{r['editable']}|{r['edit_probes']}|"
                         f"{r['severe']}|{n}|{r['min_visible']:.1%}|{r['timings']['compose_s']['median']}|")
        if not seen:
            notes+=["","没有已核验的独立盲评数据。暂不计算档位、半档目标或审美排名。"]
        for kind,part in seen.items():
            notes+=["",f"### {'人类' if kind=='human' else '模型'}盲评 · 覆盖 {part['covered']}/{len(data)} 题","",
                    "|候选|平均档|原始分档数 1 至 5|均档≤2 题数|与起点档差|胜/平/负|",
                    "|--|--:|--|--:|--:|--|"]
            for m in MODELS:
                subset=part["subsets"]["all"]
                r=subset[m]
                pairs=subset["paired"].get(m+"-base",{})
                hist="/".join(map(str,r["raw_rating_histogram"].values()))
                notes.append(f"|{m}|{r['mean_mapped']}|{hist}|{r['count_case_mean_le2']}|"
                             f"{pairs.get('mean_delta','—')}|{'/'.join(map(str,pairs.get('wtl',[]))) or '—'}|")
            for comp in ("B-A","C-B","C-A"):
                row=part["subsets"]["all"]["paired"][comp]
                notes+=["",f"{comp} 平均档差 {row['mean_delta']}，胜平负 {row['wtl']}，严重档位回退 {row['grade_regressions']}。"]
            if not part["complete"]:
                notes+=["","覆盖不完整，不能判定是否达到预注册目标。"]
    notes+=["","## 解读限制","","档号是有序编码。平均档差和按题分层重采样区间仅作描述，不能证明等距效用或训练策略的普遍因果作用。",
            "每路线只有一次开发运行，领域模板有重复。模型评审与人类评分分开，无法替代真实用户理解测试。详见 report.json 的按族、配对、尾部、稳定性与成本记录。"]
    dump(RECORDS/"report.json",out)
    (RECORDS/"REPORT.md").write_text("\n".join(notes)+"\n")
    print("Wrote",RECORDS/"REPORT.md")
