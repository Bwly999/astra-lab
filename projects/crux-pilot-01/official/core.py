"""Shared coordinator paths and provenance helpers."""
import json
import os
from pathlib import Path
import random
import re
import secrets
import shutil
import subprocess
import sys
from datetime import datetime,timezone

ROOT = Path(__file__).resolve().parents[1]
PROTO, LAB, RECORDS, ARMS = [ROOT/k for k in ("prototype","official","records","arms")]
LOCK = RECORDS/"preregistration.json"
PRIVATE = RECORDS/"private"
SETS = ("main","stress")
MODELS = ("base","A","B","C")
sys.path.insert(0,str(PROTO))
from kit.judge import dump,digest,signature,inventory,files,snapshot,evaluate,show,summary


def now():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def read(p):
    return json.loads(p.read_text())


def once(p,record):
    p.parent.mkdir(parents=True,exist_ok=True)
    with p.open("x") as f:
        json.dump(record,f,ensure_ascii=False,indent=2,sort_keys=True,allow_nan=False)
        f.write("\n")


def command(cwd,*cmd):
    return subprocess.check_output(cmd,cwd=cwd,text=True,stderr=subprocess.STDOUT).strip()


def check(ok,msg):
    if not ok:
        raise ValueError(msg)


def slug(name):
    check(re.fullmatch("[a-zA-Z][a-zA-Z0-9_-]{0,48}",name),"Choose a short alphanumeric ID")
    return name


def git(cwd,*args):
    return command(cwd,"git",*args)


def frozen():
    reg=read(LOCK)
    check(reg["prototype"]==inventory(PROTO),"Prototype has changed since pre-registration")
    check(reg["official"]==inventory(LAB),"Coordinator code or protocol has changed since pre-registration")
    check(reg["calibration"]==inventory(RECORDS/"calibration"),"Calibration materials changed")
    check(reg["archive"]==digest(RECORDS/"baseline.tar"),"Baseline archive has changed")
    check(reg["git"]==git(PROTO,"rev-parse","HEAD"),"Unexpected prototype commit")
    return reg


def source(arm):
    if arm=="base":
        return PROTO/"src"
    return RECORDS/"sealed"/arm/"src"


def check_seals():
    reg=frozen()
    keys={"base":reg["source_sha256"]}
    for arm in MODELS[1:]:
        path = RECORDS/"sealed"/arm
        manifest = read(path/"seal.json")
        check(manifest["preregistration_sha256"]==digest(LOCK),"Seal refers to another protocol")
        check(signature(source(arm))==manifest["source_sha256"],arm+" seal mismatch")
        keys[arm]=manifest["source_sha256"]
    return keys


def records(which):
    return RECORDS/"scored"/which


def questions(which):
    return PRIVATE/"inputs"/which


def all_outputs(which):
    keys=check_seals()
    draw=read(PRIVATE/"draw.json")
    check(keys==draw["sources"],"Candidate set changed")
    check(inventory(questions(which))==draw["inputs"][which],"Input digest mismatch")
    groups={}
    for p in sorted(questions(which).glob("*.json")):
        groups[p.stem]={}
        for m in MODELS:
            folder=records(which)/p.stem/m
            rec=read(folder/"metrics.json")
            check(rec["source_sha256"]==keys[m] and rec["input_sha256"]==digest(p),"Mixed provenance")
            check(read(folder/"verified.json")=={k:v for k,v in inventory(folder).items() if k!="verified.json"},
                  "Output changed "+str(folder))
            groups[p.stem][m]=rec
    check(len(groups)==(16 if which=="main" else 8),"Incomplete set")
    return groups
