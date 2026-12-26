"""Offline layout engine for editable brief/1 presentations."""
import json
import sys
from pathlib import Path
from overview import Overview


def compose(case):
    return Overview(case).make()


if __name__ == "__main__":
    src, dest = map(Path, sys.argv[1:])
    deck = compose(json.loads(src.read_text(encoding="utf-8")))
    dest.write_text(json.dumps(deck, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf-8")

