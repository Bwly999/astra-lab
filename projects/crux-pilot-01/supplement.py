"""Independent, standard-library checks and clearly labelled exploratory slices."""
from collections import Counter
from pathlib import Path
import csv
import hashlib
import io
import json
from statistics import mean, median

ROOT = Path(__file__).resolve().parent
R = ROOT / "records"
P = R / "private"
ARMS = ("base","A","B","C")
PAIRS = ("A-base","B-base","C-base","B-A","C-B","C-A")


def read(path):
    return json.loads(path.read_text())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def split_of(case):
    if case["kind"] == "process":
        return "return" if any(n["name"] in ("Correct the request","补正申请") for n in case["nodes"]) else "no_return"
    return "budget" if "预算" in case["title"] or "budget" in case["title"] else "service"


def results():
    if not __debug__:
        raise SystemExit("Run this validation without -O")
    reg = read(R/"report.json")
    original = reg["sets"]["main"]["blind"]["model"]
    assert original["complete"] and original["rater_count"] == 4
    assert "human" not in reg["sets"]["main"]["blind"] and not reg["sets"]["stress"]["blind"]
    cases, positions, groups, packets = {}, {m:[0]*4 for m in ARMS}, {}, {}
    for panel in range(1,5):
        name = "panel"+str(panel)
        mapping = read(P/"keys"/(name+".json"))["items"]
        with (R/"blind"/name/"ratings.csv").open(encoding="utf-8-sig", newline="") as f:
            rows = list(csv.DictReader(f))
        for i, row in enumerate(rows):
            info = mapping[row["item"]]
            q, m = info["case"], info["source"]
            source = read(P/"inputs"/"main"/(q+".json"))
            grade = int(row["grade"])
            assert row["critical"] == "no" and info["task"] == "task-%02d"%(1+i//4)
            assert grade == original["per_case"][q][m]["grade"]
            assert original["per_case"][q][m]["n"] == 1
            assert q not in packets or packets[q] == name
            packets[q] = name
            cases.setdefault(q,{})[m] = grade
            groups[q] = [source["kind"],split_of(source),source["language"]]
            positions[m][i%4] += 1
    assert len(cases) == 16 and all(set(r) == set(ARMS) for r in cases.values())
    summaries, splits = {}, {}
    for group in ("all","evidence","process","budget","service","return","no_return"):
        table = [cases[q] for q in sorted(cases) if group=="all" or group in groups[q]]
        if group in ("all","evidence","process"):
            compare = original["subsets"][group]
            for m in ARMS:
                scores = [x[m] for x in table]
                c = compare[m]
                assert c["mean_mapped"] == mean(scores) and c["median_case_grade"] == median(scores)
                assert c["min_case_grade"] == min(scores) and c["count_case_mean_le2"] == sum(x<=2 for x in scores)
                assert c["raw_rating_histogram"] == {str(i):scores.count(i) for i in range(1,6)}
            for key in PAIRS:
                a,b = key.split("-")
                diff = [x[a]-x[b] for x in table]
                comp = compare["paired"][key]
                assert comp["mean_delta"] == mean(diff)
                assert comp["wtl"] == [sum(d>0 for d in diff),diff.count(0),sum(d<0 for d in diff)]
                assert not (comp["grade_regressions"] or comp["new_reviewer_critical"] or comp["new_mechanical_severe"])
                if b == "base" and group == "all":
                    assert min(diff)>0 and mean(diff)>=.5 and comp["target_and_no_new_severe"]
            dest=summaries
        else:
            assert len(table)==4
            dest=splits
        dest[group] = {m:mean(x[m] for x in table) for m in ARMS}
    loo={}
    for packet in sorted(set(packets.values())):
        keep=[case for q,case in cases.items() if packets[q]!=packet]
        loo[packet]={}
        for key in PAIRS:
            a,b=key.split("-")
            loo[packet][key]=round(mean(x[a]-x[b] for x in keep),6)
    files=[]
    for n,dev in [("03","03_water"),("04","07_orientation")]:
        folder=ROOT/"arms"/"C"/"runs"
        a,b=[folder/i/dev/"page-1.png" for i in (n,"12")]
        assert digest(a)==digest(b)
        files.append(dict(checkpoint=n,brief=dev,final_check="12",page=1,matched_png_sha256=digest(a)))
    calls=[]
    for m in ARMS[1:]:
        for log in read(R/"sealed"/m/"seal.json")["attempts"]:
            cases_run = log["cases"]
            failed = [c for c in cases_run if read(ROOT/"arms"/m/"runs"/("%02d"%log["call"])/c/"metrics.json")["status"]!="ok"]
            assert len(failed) == len(cases_run)-log["summary"]["completed"]
            calls.append([m,log["call"],log["tag"],log["elapsed_to_submission_s"]," ".join(cases_run),log["summary"]["completed"]," ".join(failed),log["source_sha256"]])
    matrix=[[q,*groups[q],packets[q],*[cases[q][m] for m in ARMS]] for q in sorted(cases)]
    return {"verified_preregistered_means":summaries, "post_hoc_only":{"case_type_means":splits,"positions_first_to_fourth":positions,
            "leave_one_packet_out_differences":loo},"confirmed_midpoint_pages":files},matrix,calls


def as_csv(rows):
    buf=io.StringIO(newline="")
    csv.writer(buf).writerows(rows)
    return buf.getvalue().encode("utf-8")


def exports():
    obj,matrix,calls=results()
    return {"supplement.json":(json.dumps(obj,ensure_ascii=False,indent=2,sort_keys=True)+"\n").encode(),
            "grades.csv":as_csv([["case","family","subtype_exploratory","language","panel",*ARMS],*matrix]),
            "development.csv":as_csv([["arm","call","tag","charged_seconds_at_entry","briefs","completed","failed_briefs","source_sha256"],*calls])}


if __name__=="__main__":
    for name,content in exports().items():
        if (ROOT/"analysis"/name).read_bytes()!=content:
            raise SystemExit("Difference in "+name)
        print("MATCH",name)

