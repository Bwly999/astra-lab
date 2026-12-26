"""Offline brief/1 to editable scene/1. Prefer relationships to a flat list."""
import json
import sys
from pathlib import Path

from analysis import Graph, metric_order
from reflow import reflow
from paths import diagram
from register import register
from relations import relational
from surface import scene


def compose(case):
    graph = Graph(case) if case["kind"]=="process" else None
    data = graph.order if graph else metric_order(case["metrics"],case)
    return scene(reflow(case,graph,data,3) or register(case))


if __name__ == "__main__":
    src, dest = map(Path, sys.argv[1:])
    data = json.loads(src.read_text(encoding="utf-8"))
    dest.write_text(json.dumps(compose(data), ensure_ascii=False, indent=2)+"\n",encoding="utf-8")
