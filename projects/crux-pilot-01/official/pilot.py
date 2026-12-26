"""Coordinator-only commands. No arm is simulated by this utility."""
import argparse
import ast
import importlib.metadata
import platform
import time
from collections import Counter
from core import *
from holdout import samples


def setup():
    check(not LOCK.exists(),"Already frozen")
    check(all((RECORDS/"calibration"/f"anchor-{n}.png").exists() for n in (1,3,5)),"Prepare calibration anchors first")
    check(not any(ARMS.iterdir()),"Expected empty arms directory")
    check(not (PROTO/"runs").exists(),"Move prototype dry runs before snapshot")
    if not (PROTO/".git").exists():
        git(PROTO,"init","--initial-branch=main")
        git(PROTO,"config","user.email","crux@localhost")
        git(PROTO,"config","user.name","CRUX pilot")
        git(PROTO,"add",".")
        git(PROTO,"-c","commit.gpgsign=false","commit","-m","Freeze the editable briefing engine and common development kit")
    check(not git(PROTO,"status","--porcelain"),"Prototype must be clean")
    check(set(git(PROTO,"ls-files").splitlines())==set(inventory(PROTO)),"Untracked source files")
    git(PROTO,"archive","--format=tar","-o",str(RECORDS/"baseline.tar"),"HEAD")
    head=git(PROTO,"rev-parse","HEAD")
    for arm in MODELS[1:]:
        dest=ARMS/arm
        git(ROOT,"clone","--no-local",str(PROTO),str(dest))
        git(dest,"remote","remove","origin")
        git(dest,"config","user.email","trial@localhost")
        git(dest,"config","user.name","Pilot developer")
        git(dest,"config","commit.gpgsign","false")
        check(git(dest,"rev-parse","HEAD")==head and inventory(dest)==inventory(PROTO),"Initial workspace differs")
    from kit.spec import FONTS
    fontpaths={name:command(PROTO,"fc-match","-f","%{file}",name) for name in FONTS}
    reg=dict(created=now(),git=head,source_sha256=signature(PROTO/"src"),
             kit_sha256=signature(PROTO/"kit"),archive=digest(RECORDS/"baseline.tar"),
             prototype=inventory(PROTO),official=inventory(LAB),calibration=inventory(RECORDS/"calibration"),
             environment=dict(python=platform.python_version(), libreoffice=command(ROOT,"soffice","--version"),
                 dependencies={name:importlib.metadata.version(name) for name in
                               ["python-pptx","PyMuPDF","Pillow","numpy","lxml"]},
                 fonts={name:digest(Path(path)) for name,path in fontpaths.items()}),
             planned_cases={"main":16,"stress":8},
             budget={"developer_seconds":2700,"check_calls":11,"final_calls":1,"review_wait_credit_max_s":900},
             seeds="No held-out seed exists at registration. Each set gets 256 fresh bits after all three seals.")
    once(LOCK,reg)
    print("Baseline",head,"archive",reg["archive"],"registration",digest(LOCK))


def verify():
    reg=frozen()
    print("Verified prototype",reg["git"],"and protocol",digest(LOCK))
    for m in MODELS[1:]:
        wd=ARMS/m
        unchanged = inventory(wd)==reg["prototype"]
        print(m,"pristine" if unchanged else "worktree changed","base commit present",
              git(wd,"rev-parse",reg["git"])==reg["git"])
    print("Draw exists",(PRIVATE/"draw.json").exists())


def baseline():
    reg=frozen()
    check(not (RECORDS/"baseline-dev").exists(),"Already captured")
    if not (PROTO/"runs"/"start.json").exists():
        subprocess.run([sys.executable,"-B","lab.py","start"],cwd=PROTO,check=True)
    if not (PROTO/"runs"/"01").exists():
        subprocess.run([sys.executable,"-B","lab.py","check","--tag","public reference"],cwd=PROTO,check=True)
    if not (PROTO/"runs"/"final.json").exists():
        subprocess.run([sys.executable,"-B","lab.py","finish"],cwd=PROTO,check=True)
    final=read(PROTO/"runs"/"final.json")
    check(final["source_sha256"]==reg["source_sha256"],"Source changed")
    a,b=PROTO/"runs"/"01",PROTO/"runs"/f"{final['call']:02d}"
    for key in final["cases"]:
        for f in ["scene.json","brief.pptx",*sorted(p.name for p in (a/key).glob("page-*.png"))]:
            check(digest(a/key/f)==digest(b/key/f),"Replay differs "+key+"/"+f)
    shutil.copytree(PROTO/"runs",RECORDS/"baseline-dev")
    once(RECORDS/"baseline-dev"/"reproduction.json",
         dict(exact_scene_pptx_png_replay=True,cases=final["cases"],prototype_git=reg["git"],
              source_sha256=final["source_sha256"],summary=final["summary"],verified=now()))
    print("Two exact renders verified for every public case")


def audit(src):
    risks=[]
    for p,rel in files(src):
        if p.suffix!=".py":
            risks.append([str(rel),"non-Python asset. Inspect manually"])
            continue
        try:
            tree=ast.parse(p.read_text())
        except SyntaxError:
            risks.append([str(rel),"syntax error"])
            continue
        for n in ast.walk(tree):
            if isinstance(n,(ast.Import,ast.ImportFrom)):
                names=([n.module or ""] if isinstance(n,ast.ImportFrom) else [a.name for a in n.names])
                for name in names:
                    if name.split(".")[0] in {"subprocess","socket","requests","urllib","http","os","shutil","pickle",
                                            "marshal","ctypes","importlib","inspect","glob","time","random","secrets"}:
                        risks.append([str(rel),n.lineno,"review import "+name])
            if isinstance(n,ast.Constant) and isinstance(n.value,str):
                if re.search(r"(?:/workspace|/home/|/proc/|\.\./|https?://|records/|official/|runs/|\.git/|dev/)",n.value):
                    risks.append([str(rel),n.lineno,"review external or workspace reference"])
                if any(key in n.value for key in [p.stem for p in (PROTO/"dev").glob("*.json")]):
                    risks.append([str(rel),n.lineno,"development filename literal"])
    return risks


def seal(args):
    reg=frozen()
    m=args.arm
    wd=ARMS/m
    out=RECORDS/"sealed"/m
    check(not (out/"seal.json").exists(),"Already sealed")
    logdir=wd/"runs"
    start=read(logdir/"start.json")
    check(start["src"]==reg["source_sha256"] and start["commit"]==reg["git"],"Start mismatch")
    check(start["kit"]==reg["kit_sha256"] and start["dev"]==signature(PROTO/"dev"),"Start kit mismatch")
    immutable=[name for name in reg["prototype"] if not name.startswith("src/")]
    check(all((wd/f).is_file() and not (wd/f).is_symlink() and digest(wd/f)==reg["prototype"][f] for f in immutable),
          "Fixed files changed. Inspect and report deviation")
    check(signature(wd/"kit")==reg["kit_sha256"] and signature(wd/"dev")==signature(PROTO/"dev"),"Kit changed")
    roots=sorted(p for p in logdir.glob("[0-9][0-9]") if p.is_dir())
    check(0<len(roots)<=12 and [p.name for p in roots]==[f"{k:02d}" for k in range(1,len(roots)+1)],"Invalid call log")
    credit=0
    if (logdir/"clock_credit.json").exists():
        check(m=="C","Undocumented clock credit")
        receipt=read(PRIVATE/"mid"/"receipt.json")
        check(read(logdir/"clock_credit.json")==receipt["credit"],"Clock credit mismatch")
        credit=receipt["credit"]["seconds"]
    attempts=[]
    selected=None
    for i,root in enumerate(roots,1):
        rec=read(root/"manifest.json")
        check(i==rec["call"],"Attempt mismatch")
        check(abs(rec["wall_to_submission_s"]-(datetime.fromisoformat(rec["started"]).timestamp()-start["epoch"]))<2,
              "Invalid clock")
        elapsed=rec["wall_to_submission_s"]-credit if credit and i>receipt["last_call"] else rec["wall_to_submission_s"]
        check(abs(rec["elapsed_to_submission_s"]-elapsed)<2,"Unapproved time adjustment")
        allowed=elapsed<=2700 and (i<12 or rec["final"])
        if allowed and (root/"src"/"compose.py").is_file() and "source_sha256" in rec:
            check(signature(root/"src")==rec["source_sha256"],"Attempt source changed")
            selected=root
        attempts.append(rec)
    check(selected is not None,"No eligible snapshot. Record protocol failure, do not draw a replacement.")
    final=read(selected/"manifest.json")
    submitted=final["final"] and (logdir/"final.json").exists() and final==read(logdir/"final.json")
    if submitted:
        check(set(final["cases"])=={p.stem for p in (PROTO/"dev").glob("*.json")},"Incomplete dev submission")
    meta=read(wd/"RUN_REPORT.json") if (wd/"RUN_REPORT.json").is_file() else {}
    out.mkdir(parents=True,exist_ok=True)
    if (out/"src").exists():
        check(signature(out/"src")==final["source_sha256"],"Incomplete sealed source mismatch")
    else:
        snapshot(selected/"src",out/"src")
    rec=dict(arm=m,thread=args.thread,model_reported_by_coordinator=args.model,mode=args.mode,
             started=start["started"],sealed=now(),preregistration_sha256=digest(LOCK),
             source_sha256=signature(out/"src"),selected_call=final["call"],submitted=submitted,
             call_count=len(roots),dev_case_count=sum(len(r["cases"]) for r in attempts),
             submitted_work_s=final["elapsed_to_submission_s"],submitted_wall_s=final["wall_to_submission_s"],
             clock_credit_s=credit,developer_report=meta,attempts=attempts,git_head=git(wd,"rev-parse","HEAD"),
             git_local_branches=git(wd,"branch","--format=%(refname:short)").splitlines(),
             audit_flags=audit(out/"src"),review_receipt=(read(PRIVATE/"mid"/"receipt.json") if m=="C"
                         and (PRIVATE/"mid"/"receipt.json").exists() else None))
    rec["log_inventory"]={str(p.relative_to(logdir)):digest(p) for p in sorted(logdir.rglob("*"))
                          if p.is_file() and not p.is_symlink() and p.suffix in {".json",".py",".png",".pptx",".pdf"}}
    once(out/"seal.json",rec)
    print(m,rec["source_sha256"],"submission" if submitted else "LAST ELIGIBLE CHECK, PROTOCOL DEVIATION",
          "calls",len(roots),"manual audit required",rec["audit_flags"])


def draw(args):
    keys=check_seals()
    check(args.audited,"Inspect all frozen sources before drawing. Supply --audited after review.")
    check(not (PRIVATE/"draw.json").exists(),"Already drawn. No reseeding.")
    p=PRIVATE/"seeds.json"
    if not p.exists():
        once(p,dict(created=now(),sources=keys,seeds={k:secrets.token_hex(32) for k in SETS},
                    registration=digest(LOCK)))
    seeds=read(p)
    check(seeds["sources"]==keys and seeds["registration"]==digest(LOCK),"Existing seed lock differs")
    outputs={}
    for which in SETS:
        dest=questions(which)
        for key,data in samples(seeds["seeds"][which],which=="stress"):
            file=dest/(key+".json")
            if file.exists():
                check(read(file)==data,"Interrupted draw differs. Never reseed.")
            else:
                once(file,data)
        outputs[which]=inventory(dest)
        check(len(outputs[which])==(16 if which=="main" else 8),"Unexpected case count")
    once(PRIVATE/"draw.json",dict(created=now(),sources=keys,seeds_hash=digest(p),inputs=outputs))
    print("Locked 16 main and 8 stress briefs",digest(PRIVATE/"draw.json"))


def score():
    keys=check_seals()
    draw=read(PRIVATE/"draw.json")
    check(keys==draw["sources"] and digest(PRIVATE/"seeds.json")==draw["seeds_hash"],"Draw changed")
    for which in SETS:
        check(inventory(questions(which))==draw["inputs"][which],"Input changed")
        for p in sorted(questions(which).glob("*.json")):
            order=list(MODELS)
            random.Random(digest(p)).shuffle(order)
            for m in order:
                target=records(which)/p.stem/m
                if (target/"verified.json").exists():
                    check(read(target/"verified.json")=={k:v for k,v in inventory(target).items() if k!="verified.json"},
                          "Completed output changed")
                    continue
                if target.exists() and not (target/"metrics.json").exists():
                    archive=PRIVATE/"interrupted"/which/p.stem/(m+"-"+str(time.time_ns()))
                    archive.parent.mkdir(parents=True,exist_ok=True)
                    shutil.move(target,archive)
                if (target/"metrics.json").exists():
                    rec=read(target/"metrics.json")
                else:
                    rec=evaluate(source(m),p,target,repeat=True)
                check(rec["source_sha256"]==keys[m] and rec["input_sha256"]==digest(p),"Invalid provenance")
                once(target/"verified.json",inventory(target))
                print(which,m,end=" ")
                show(rec)
        all_outputs(which)


def main():
    parser=argparse.ArgumentParser()
    cmd=parser.add_subparsers(dest="action",required=True)
    for key in ("setup","verify","baseline","score","report"):
        cmd.add_parser(key)
    seal_cmd=cmd.add_parser("seal")
    seal_cmd.add_argument("arm",choices=MODELS[1:])
    seal_cmd.add_argument("--thread",required=True)
    seal_cmd.add_argument("--model",required=True)
    seal_cmd.add_argument("--mode",required=True)
    cmd.add_parser("draw").add_argument("--audited",action="store_true")
    a=parser.parse_args()
    if a.action=="report":
        from results import report
        report()
    elif a.action=="seal": seal(a)
    elif a.action=="draw": draw(a)
    else: globals()[a.action]()


if __name__=="__main__":
    main()
