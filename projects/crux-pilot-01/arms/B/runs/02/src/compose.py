"""Offline brief/1 → scene/1."""
import json
import sys
from pathlib import Path

from register import register
from surface import scene

def compose(case):
    return scene(register(case))

if __name__ == "__main__":
    src, dest = map(Path,sys.argv[1:])
    dest.write_text(json.dumps(compose(json.loads(src.read_text())), ensure_ascii=False, indent=2)+"\n")
