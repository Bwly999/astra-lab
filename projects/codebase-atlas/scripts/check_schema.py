"""Validate v1 metadata shape and reference integrity. Requires the optional test extra."""

import argparse
import json
from pathlib import Path, PurePosixPath

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]


def check_graph(graph):
    schema = json.loads((ROOT / "docs/graph.schema.json").read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    Draft202012Validator(schema).validate(graph)
    for snapshot in (graph["base"], graph["head"]):
        if snapshot is None:
            continue
        files = {f["path"]: f for f in snapshot["files"]}
        assert len(files) == len(snapshot["files"]), "Duplicate path"
        assert list(files) == sorted(files), "Unsorted file paths"
        for path, file in files.items():
            assert file["module"] == str(PurePosixPath(path).parent)
            for i, symbol in enumerate(file["symbols"]):
                assert symbol["line"] <= symbol["end"] <= file["lines"]
                assert symbol["parent"] is None or symbol["parent"] < i
            for dep in file["imports"]:
                assert dep["line"] <= file["lines"]
                assert dep["target"] is None or dep["target"] in files
            for call in file["calls"]:
                assert call["line"] <= file["lines"]
                assert call["from"] is None or call["from"] < len(file["symbols"])
                assert call["to"] < len(files[call["target"]]["symbols"])
                if call["via"] is None:
                    assert call["target"] == path
                else:
                    dep = file["imports"][call["via"]]
                    assert not dep["typeOnly"]
                    assert dep["target"] == call["target"]
    if graph["base"]:
        old = {f["path"] for f in graph["base"]["files"]}
        new = {f["path"] for f in graph["head"]["files"]}
        changes = {c["path"]: c["status"] for c in graph["changes"]}
        assert len(changes) == len(graph["changes"])
        assert {p for p, v in changes.items() if v == "added"} == new - old
        assert {p for p, v in changes.items() if v == "deleted"} == old - new
        assert {p for p, v in changes.items() if v == "modified"} <= new & old


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("report", type=Path, nargs="?", default=ROOT / "examples/tidepool.atlas.json")
    options = args.parse_args()
    check_graph(json.loads(options.report.read_text(encoding="utf-8")))
    print(f"{options.report.name} | v1 schema and references valid")
