"""Anonymous, task-local render packets and independently recorded verdicts."""
import argparse
import csv
from collections import defaultdict
import time
from core import *

C_FIELDS=("03_water","07_orientation")
CSV_FIELDS=["item","grade","first_read","why","critical"]


def copy_anchors(dest):
    dest.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(PROTO/"RUBRIC.md",dest/"RUBRIC.md")
    anchors=dest/"calibration"
    anchors.mkdir()
    shutil.copyfile(LAB/"ANCHORS.md",anchors/"READ_ME.md")
    for f in ["brief.json","anchor-1.png","anchor-3.png","anchor-5.png"]:
        shutil.copyfile(RECORDS/"calibration"/f,anchors/f)


def packet(dest,groups,kind):
    """groups is a list of (internal case, brief_path, [(opaque source key, rendered directory)])."""
    rng=secrets.SystemRandom()
    rng.shuffle(groups)
    key={}
    copy_anchors(dest)
    for i,(case,path,entries) in enumerate(groups,1):
        folder=dest/f"task-{i:02d}"
        folder.mkdir()
        data=read(path)
        dump(folder/"task.json",{k:data[k] for k in ("audience","task","language")})
        dump(folder/"source.json",data)
        rng.shuffle(entries)
        for source_key,source_dir in entries:
            token=secrets.token_hex(4).upper()
            while token in key:
                token=secrets.token_hex(4).upper()
            target=folder/token
            target.mkdir()
            info=read(source_dir/"metrics.json")
            pages=sorted(source_dir.glob("page-*.png"))
            if info["status"]!="ok" or not pages:
                (target/"missing.txt").write_text("No usable deck was produced for this brief.\n")
            else:
                check(len(pages)==info["pages"],"Preview missing")
                for p in pages:
                    shutil.copyfile(p,target/p.name)
            key[token]={"case":case,"source":source_key,"task":folder.name,
                        "missing":info["status"]!="ok" or not pages}
    if kind=="end":
        with (dest/"ratings.csv").open("w",newline="") as out:
            writer=csv.writer(out)
            writer.writerow(CSV_FIELDS)
            writer.writerows([[token,"","","",""] for token in key])
        shutil.copyfile(LAB/"prompts"/"BLIND.md",dest/"READ_ME.md")
    else:
        feedback={}
        for task in sorted(set(x["task"] for x in key.values())):
            feedback[task]={"prefer":"","benefit":"","risk":"","change_or_revert":""}
        dump(dest/"feedback.json",feedback)
        shutil.copyfile(LAB/"prompts"/"MID.md",dest/"READ_ME.md")
    return key


def material(dest):
    return {k:v for k,v in inventory(dest).items() if k not in {"ratings.csv","feedback.json"}}


def open_mid():
    frozen()
    wd=ARMS/"C"
    request=wd/"review_request.json"
    rec=read(request)
    calls=rec.get("calls",[])
    check(len(calls)==2 and all(type(i)==int and 1<=i<=11 for i in calls)
          and len(set(calls))==2,"Need two distinct completed calls")
    runs=wd/"runs"
    check(not (runs/"final.json").exists(),"Review must precede final selection")
    log=sorted(p for p in runs.glob("[0-9][0-9]") if p.is_dir())
    check(len(log)>=3,"Need three completed route checks")
    end=datetime.fromisoformat(read(log[-1]/"manifest.json")["ended"]).timestamp()
    when=max(end,request.stat().st_mtime)
    check(when<=time.time()+2,"Clock discrepancy")
    dest=RECORDS/"midreview"
    check(not dest.exists() and not (PRIVATE/"mid"/"key.json").exists(),"Review already opened")
    groups=[]
    for key in C_FIELDS:
        entries=[]
        for i in calls:
            run=runs/f"{i:02d}"
            manifest=read(run/"manifest.json")
            check(key in manifest["cases"] and "ended" in manifest,"Missing shared case")
            check(signature(run/"src")==manifest["source_sha256"],"Changed call source")
            entries.append((i,run/key))
        groups.append((key,PROTO/"dev"/(key+".json"),entries))
    key=packet(dest,groups,"mid")
    once(PRIVATE/"mid"/"key.json",dict(items=key,materials=material(dest),created=now(),requested_epoch=when,
                                     last_call=len(log),request=digest(request)))
    print("Send only this directory and its READ_ME.md to an independent reviewer:",dest)


def close_mid(args):
    frozen()
    wd=ARMS/"C"
    runs=wd/"runs"
    dest=RECORDS/"midreview"
    private=PRIVATE/"mid"
    check(not (private/"receipt.json").exists(),"Already closed")
    key=read(private/"key.json")
    check(key["materials"]==material(dest) and key["request"]==digest(wd/"review_request.json"),
          "Midpoint material changed")
    check(len(list(runs.glob("[0-9][0-9]")))==key["last_call"],"Developer ran another evaluation while paused")
    feedback=read(dest/"feedback.json")
    check(set(feedback)=={v["task"] for v in key["items"].values()},"Feedback must cover both tasks")
    mapped={}
    for task,notes in feedback.items():
        ids={k:v for k,v in key["items"].items() if v["task"]==task}
        check(notes["prefer"] in {*ids,"tie"},"Unknown item for this task")
        check(all(isinstance(notes[k],str) and notes[k].strip() for k in ("benefit","risk","change_or_revert")),
              "Need substantive feedback")
        example=next(iter(ids.values()))
        mapped[example["case"]]={"call_by_label":{k:v["source"] for k,v in ids.items()}, **notes}
    elapsed=max(0.,time.time()-key["requested_epoch"])
    credit={"seconds":round(min(900.,elapsed),3),"reason":"External decision review, actual wall pause capped at 900s"}
    receipt=dict(closed=now(),reviewer_thread=args.thread,reviewer_kind=args.kind,reviewer_model=args.model,
                 requested_epoch=key["requested_epoch"],last_call=key["last_call"],pause_s=round(elapsed,3),
                 feedback_sha256=digest(dest/"feedback.json"),reviewer_work_s=args.work_s,
                 credit=credit,mapped=mapped)
    check(not (wd/"review_feedback.json").exists() and not (runs/"clock_credit.json").exists(),
          "Review files already exist")
    once(private/"receipt.json",receipt)
    once(wd/"review_feedback.json",{"reviewer_kind":args.kind,"feedback":mapped})
    once(runs/"clock_credit.json",credit)
    print("Continue the same developer thread. Review credit seconds",credit["seconds"])


def pack(args):
    name=slug(args.packet)
    which=args.set
    records_map=all_outputs(which)
    check(1<=args.index<=args.parts<=len(records_map),"Invalid partition")
    chosen=sorted(records_map)[args.index-1::args.parts]
    dest=RECORDS/"blind"/name
    p=PRIVATE/"keys"/(name+".json")
    check(not p.exists() and not dest.exists(),"Packet ID already exists")
    groups=[(q,questions(which)/(q+".json"),[(m,records(which)/q/m) for m in MODELS]) for q in chosen]
    key=packet(dest,groups,"end")
    once(p,dict(created=now(),set=which,items=key,materials=material(dest),index=args.index,parts=args.parts))
    print("Independent reviewer directory",dest,"briefs",len(chosen),"decks",len(key))


def parse_csv(path,key):
    with path.open(encoding="utf-8-sig",newline="") as f:
        reader=csv.DictReader(f)
        check(reader.fieldnames==CSV_FIELDS,"Keep the original rating file header")
        rows=list(reader)
    check(len(rows)==len(key) and set(r["item"] for r in rows)==set(key),"Incomplete or duplicated item")
    result=[]
    for row in rows:
        check(row["grade"] in list("12345") and row["critical"] in {"yes","no"},"Missing or invalid rating")
        check(row["first_read"].strip() and row["why"].strip(),"Record first read and supporting evidence")
        check(row["critical"]!="yes" or row["grade"]=="1","Critical errors must receive grade 1")
        item=key[row["item"]]
        check(not item["missing"] or (row["grade"]=="1" and row["critical"]=="yes"),"Missing artifact must score 1")
        result.append({**item,**row,"grade":int(row["grade"])})
    return result


def ingest(args):
    frozen()
    check(args.independent,"Attest real blind review before admitting ratings")
    name,rater=slug(args.packet),slug(args.rater)
    info=read(PRIVATE/"keys"/(name+".json"))
    dest=RECORDS/"blind"/name
    check(material(dest)==info["materials"],"Reviewer materials were altered")
    legit=all_outputs(info["set"])
    rows=parse_csv(dest/"ratings.csv",info["items"])
    check(all(r["case"] in legit for r in rows),"Unknown item")
    folder=PRIVATE/"ratings"
    for file in folder.glob("*.json"):
        old=read(file)
        if old["set"]==info["set"] and (old["rater"]==rater or old["ref"]==args.ref):
            check(not ({r["case"] for r in old["ratings"]}&{r["case"] for r in rows}),
                  "The same rater cannot score the same case twice")
    once(folder/(name+".json"),dict(packet=name,set=info["set"],rater=rater,kind=args.kind,
                                    ref=args.ref,registered=now(),ratings=rows,independent=True,
                                    calibration_note=args.calibration,ratings_sha256=digest(dest/"ratings.csv"),
                                    key_sha256=digest(PRIVATE/"keys"/(name+".json"))))
    print("Accepted",len(rows),"blind ratings",args.kind,name)


def main():
    parser=argparse.ArgumentParser()
    cmd=parser.add_subparsers(dest="action",required=True)
    cmd.add_parser("open-mid")
    c=cmd.add_parser("close-mid")
    c.add_argument("--thread",required=True)
    c.add_argument("--model",required=True)
    c.add_argument("--kind",choices=["human","model"],required=True)
    c.add_argument("--work-s",type=float,help="Actual reviewer work time, omit if unknown")
    p=cmd.add_parser("pack")
    p.add_argument("packet")
    p.add_argument("--set",choices=SETS,default="main")
    p.add_argument("--parts",type=int,default=1)
    p.add_argument("--index",type=int,default=1)
    i=cmd.add_parser("ingest")
    i.add_argument("packet")
    i.add_argument("--rater",required=True)
    i.add_argument("--kind",choices=["human","model"],required=True)
    i.add_argument("--ref",required=True,help="Real task reference or human response receipt")
    i.add_argument("--calibration",required=True,help="Reviewer's actual calibration note")
    i.add_argument("--independent",action="store_true")
    a=parser.parse_args()
    if a.action=="open-mid": open_mid()
    elif a.action=="close-mid": close_mid(a)
    elif a.action=="pack": pack(a)
    elif a.action=="ingest": ingest(a)


if __name__=="__main__":
    main()
