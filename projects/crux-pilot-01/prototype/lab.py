"""Single local entry point. Run 'python3 lab.py --help'."""
import argparse
from datetime import datetime,timezone
import json
from pathlib import Path
import platform
import subprocess
import time
from kit.judge import dump, snapshot, evaluate, show, summary, signature

HERE = Path(__file__).resolve().parent
RUNS = HERE/"runs"
DEV = HERE/"dev"
MAX_SECONDS = 45*60
MAX_CALLS = 12


def utc():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def read(p):
    return json.loads(p.read_text())


def git():
    try:
        return subprocess.check_output(["git","rev-parse","HEAD"],cwd=HERE,text=True,stderr=subprocess.DEVNULL).strip()
    except Exception:
        return None


def start():
    RUNS.mkdir(exist_ok=True)
    rec = dict(started=utc(),epoch=time.time(),commit=git(),src=signature(HERE/"src"),
               kit=signature(HERE/"kit"), dev=signature(DEV),python=platform.python_version(),
               caps=dict(wall_s=MAX_SECONDS, calls=MAX_CALLS))
    with (RUNS/"start.json").open("x") as f:
        json.dump(rec,f,sort_keys=True,indent=2)
    print("Started",rec["started"],"·",len(list(DEV.glob("*.json"))),"public briefs")


def attempts():
    return sorted(p for p in RUNS.glob("[0-9][0-9]") if p.is_dir())


def elapsed(rec):
    # Only the coordinator may supply a recorded interruption credit.
    path = RUNS/"clock_credit.json"
    credit = min(900,max(0,read(path)["seconds"])) if path.exists() else 0
    return round(time.time()-rec["epoch"]-credit,3)


def status():
    t = read(RUNS/"start.json")
    print("Elapsed",elapsed(t),"s of",MAX_SECONDS,"·",len(attempts()),"of",MAX_CALLS,"calls")
    for p in attempts():
        if (p/"manifest.json").exists():
            rec = read(p/"manifest.json")
            print(p.name,rec["tag"],rec.get("summary","interrupted"))


def run(final,selected,tag):
    rec = read(RUNS/"start.json")
    if (RUNS/"final.json").exists():
        raise SystemExit("Already submitted")
    count = len(attempts())+1
    if count > MAX_CALLS or (not final and count==MAX_CALLS):
        raise SystemExit("No remaining calls for this command. The last call is reserved for finish.")
    if signature(HERE/"kit")!=rec["kit"] or signature(DEV)!=rec["dev"]:
        raise SystemExit("Restore the fixed kit and inputs")
    names = {p.stem:p for p in sorted(DEV.glob("*.json"))}
    if selected:
        if not set(selected)<=set(names):
            raise SystemExit("Unknown brief. Choose from "+", ".join(names))
        names = {s:names[s] for s in dict.fromkeys(selected)}
    folder = RUNS/f"{count:02d}"
    folder.mkdir()
    manifest = dict(started=utc(),call=count,commit=git(),tag=tag,final=final,cases=list(names),
                    elapsed_to_submission_s=elapsed(rec),wall_to_submission_s=round(time.time()-rec["epoch"],3))
    dump(folder/"manifest.json",manifest)
    manifest["source_sha256"] = snapshot(HERE/"src",folder/"src")
    dump(folder/"manifest.json",manifest)
    results = []
    for name,path in names.items():
        r = evaluate(folder/"src",path,folder/name)
        results.append(r)
        show(r)
    manifest.update(summary=summary(results),ended=utc(),elapsed_s=elapsed(rec))
    manifest["over_budget"] = manifest["elapsed_to_submission_s"] > MAX_SECONDS
    dump(folder/"manifest.json",manifest)
    if final:
        dump(RUNS/"final.json",manifest)
    print(json.dumps(manifest["summary"],ensure_ascii=False))
    print("Saved", folder.relative_to(HERE),"· elapsed",manifest["elapsed_s"],"s",
          "· submitted late" if manifest["over_budget"] else "")
    if any(r["status"]!="ok" for r in results):
        raise SystemExit(1)


def main():
    parser = argparse.ArgumentParser(description="Create, render, and check editable decision briefs")
    cmds = parser.add_subparsers(dest="action",required=True)
    cmds.add_parser("start",help="Start the local trial clock once")
    cmds.add_parser("status",help="Show elapsed time and attempts")
    check = cmds.add_parser("check",help="Run a public development evaluation")
    check.add_argument("cases",nargs="*",help="Brief stems, default all")
    check.add_argument("--tag",required=True,help="Short trial note")
    finish = cmds.add_parser("finish",help="Freeze current source and evaluate all public briefs once")
    finish.add_argument("--tag",default="submission")
    a = parser.parse_args()
    if a.action=="start":
        start()
    elif a.action=="status":
        if not (RUNS/"start.json").exists():
            print("Not started")
            return
        status()
    else:
        if not (RUNS/"start.json").exists():
            raise SystemExit("Run python3 lab.py start first")
        run(a.action=="finish",getattr(a,"cases",None),a.tag)


if __name__=="__main__":
    main()
