"""Offline brief/1 to editable scene/1 composer."""
import json
from pathlib import Path
import sys

from layout import Deck


def compose(case):
    deck = Deck(case)
    if case["kind"] == "evidence":
        from evidence import compose_evidence
        compose_evidence(deck)
    else:
        from workflow import compose_process
        compose_process(deck)
    return deck.result()


if __name__ == "__main__":
    src, dest = map(Path, sys.argv[1:])
    case = json.loads(src.read_text(encoding="utf-8"))
    dest.write_text(json.dumps(compose(case), ensure_ascii=False,
                               allow_nan=False, separators=(",", ":")) + "\n",
                    encoding="utf-8")
