"""Common single-brief runner. Candidate code is a subprocess, never imported."""
import hashlib
import json
import os
from pathlib import Path
import resource
import shutil
import signal
import subprocess
import sys
import tempfile
import time

from .export import write_pptx, render
from .inspect_deck import inspect
from .spec import validate, obligations


def dump(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True, allow_nan=False)+"\n")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def files(root):
    root = Path(root)
    for p in sorted(root.rglob("*")):
        rel = p.relative_to(root)
        if set(rel.parts) & {".git","__pycache__","runs"} or p.suffix == ".pyc":
            continue
        if p.is_symlink() or not (p.is_dir() or p.is_file()):
            raise ValueError("Unsupported file type "+str(rel))
        if p.is_file():
            yield p,rel


def inventory(root):
    return {str(rel):digest(p) for p,rel in files(root)}


def signature(root):
    return hashlib.sha256(json.dumps(inventory(root),sort_keys=True, separators=(",",":")).encode()).hexdigest()


def snapshot(src,dest):
    if not (src/"compose.py").is_file() or src.is_symlink():
        raise ValueError("src/compose.py is required")
    dest.mkdir(parents=True, exist_ok=False)
    size = 0
    for p,rel in files(src):
        size += p.stat().st_size
        if size > 2*1024*1024 or p.suffix not in {".py",".json",".txt"}:
            raise ValueError("Only Python and small local JSON/text assets, 2 MiB total")
        (dest/rel).parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(p,dest/rel)
    return signature(dest)


def limits():
    resource.setrlimit(resource.RLIMIT_CPU,(12,13))
    resource.setrlimit(resource.RLIMIT_FSIZE,(8*1024*1024,8*1024*1024))
    resource.setrlimit(resource.RLIMIT_CORE,(0,0))


def compose(src, case):
    with tempfile.TemporaryDirectory(prefix="brief-input-") as folder:
        wd = Path(folder)
        snapshot(src, wd/"src")
        dump(wd/"brief.json",case)
        # Avoid case filenames, arm names and most inherited environment state.
        env = {"PATH":os.environ["PATH"],"HOME":str(wd),"TMPDIR":str(wd),
               "LANG":"C.UTF-8","LC_ALL":"C.UTF-8","PYTHONHASHSEED":"0",
               "OMP_NUM_THREADS":"1","OPENBLAS_NUM_THREADS":"1","MKL_NUM_THREADS":"1"}
        with (wd/"console.txt").open("w") as log:
            start = time.perf_counter()
            p = subprocess.Popen([sys.executable,"-B","src/compose.py","brief.json","scene.json"],
                                 cwd=wd,stdin=subprocess.DEVNULL,stdout=log,stderr=log,
                                 env=env,start_new_session=True,preexec_fn=limits)
            try:
                rc = p.wait(timeout=15)
            except subprocess.TimeoutExpired:
                os.killpg(p.pid, signal.SIGKILL)
                p.wait()
                raise TimeoutError("15-second compose limit reached")
            elapsed = time.perf_counter()-start
        if rc:
            raise ValueError(f"Composer exit {rc}. "+(wd/"console.txt").read_text(errors="replace")[-850:])
        out = wd/"scene.json"
        if not out.is_file() or out.is_symlink() or out.stat().st_size>2*1024*1024:
            raise ValueError("Missing, linked or oversized scene")
        scene = json.loads(out.read_text())
        validate(scene)
        return scene, elapsed


def evaluate(src, input_path, out, repeat=False):
    """One fresh run. A crash or malformed artifact is retained as a failed case."""
    out = Path(out)
    out.mkdir(parents=True, exist_ok=False)
    case = json.loads(input_path.read_text())
    start = time.perf_counter()
    stage = "compose"
    result = dict(case=input_path.stem, kind=case["kind"], language=case["language"],
                  input_sha256=digest(input_path), source_sha256=signature(src))
    try:
        scene,t = compose(src,case)
        result["compose_s"] = round(t,4)
        dump(out/"scene.json",scene)
        result["scene_sha256"] = digest(out/"scene.json")
        if repeat:
            stage = "replay"
            replay,t2 = compose(src,case)
            result["replay_s"] = round(t2,4)
            result["deterministic"] = replay==scene
        stage = "export"
        pptx, pdf = out/"brief.pptx", out/"brief.pdf"
        export_start = time.perf_counter()
        with tempfile.TemporaryDirectory(prefix="brief-export-") as folder:
            tmp = Path(folder)
            write_pptx(scene,pptx)
            write_pptx(scene,tmp/"blank.pptx",no_text=True)
            render([pptx,tmp/"blank.pptx"],tmp)
            shutil.copyfile(tmp/"brief.pdf",pdf)
            result["export_s"] = round(time.perf_counter()-export_start,4)
            result["pptx_sha256"] = digest(pptx)
            result["bytes"] = pptx.stat().st_size
            stage = "inspect"
            result.update(inspect(case,scene,pptx,pdf,tmp/"blank.pdf",out))
        if repeat and not result["deterministic"]:
            result["severe"] = True
            result["reasons"].append("unstable_scene")
    except Exception as e:
        result.update(status="error",severe=True,reasons=["failed_"+stage],
                      error=f"{type(e).__name__}: {str(e)[:1200]}",required=len(obligations(case)[0]),
                      visible=0,visible_rate=0.,editable=0,pages=0,edit_probe=False,issue_counts={})
    result["total_s"] = round(time.perf_counter()-start,4)
    dump(out/"metrics.json",result)
    return result


def summary(results):
    all_counts = {k for r in results for k in r["issue_counts"]}
    return dict(cases=len(results),completed=sum(r["status"]=="ok" for r in results),
                severe=sum(r["severe"] for r in results),required=sum(r["required"] for r in results),
                visible=sum(r["visible"] for r in results),editable=sum(r["editable"] for r in results),
                pages=sum(r["pages"] for r in results),edit_probes=sum(r["edit_probe"] for r in results),
                total_s=round(sum(r["total_s"] for r in results),3),
                issues={k:sum(r["issue_counts"].get(k,0) for r in results) for k in sorted(all_counts)})


def show(result):
    flags = [f"{k}={n}" for k,n in result["issue_counts"].items() if n]
    print(f"{result['case']:20s} {result['status']:5s} {result['pages']}p  "
          f"visible {result['visible']}/{result['required']}   {result['total_s']:.2f}s  "
          + " ".join(result["reasons"]+flags) + (" "+result["error"] if "error" in result else ""),
          flush=True)
