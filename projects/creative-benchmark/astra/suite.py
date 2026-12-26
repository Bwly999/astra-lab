"""Versioned, file-backed commissions shared by every adapter."""

from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from . import __version__
from .variants import variant

ROOT = Path(__file__).resolve().parent
IDS = ("afterlight", "marks", "tide", "relay", "briefing", "ferry", "press", "vessel", "loom", "salvage")
CATEGORIES = {"Visual design", "Data communication", "Interaction", "Procedural", "Robustness"}
SLUG = re.compile(r"[a-z][a-z0-9_-]{0,47}\Z")
MAX_BYTES = 262144


def canonical(data: Any) -> bytes:
    return json.dumps(
        data, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False
    ).encode()


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate JSON key")
        result[key] = value
    return result


def parse(data: bytes | str):
    """Refuse duplicate keys, invalid Unicode and non-finite numbers."""
    value = json.loads(data, object_pairs_hook=_object)
    canonical(value)
    return value


def read(path: Path):
    return parse(path.read_bytes())


PROTOCOL = read(ROOT / "protocol.json")
CASES = PROTOCOL["cases"]


def require(ok, explanation):
    if not ok:
        raise ValueError(explanation)


def nonempty(s):
    return isinstance(s, str) and bool(s.strip())


def check_spec(spec, name):
    require(
        isinstance(spec, dict)
        and set(spec)
        == {"title", "id", "category", "summary", "prompt", "deliverable", "constraints", "checks", "rubric"},
        f"Wrong fields in {name}",
    )
    require(spec["id"] == name and name in IDS, "Unknown commission")
    require(spec["category"] in CATEGORIES, f"Unknown category in {name}")
    require(all(nonempty(spec[k]) for k in ("title", "summary", "prompt")), f"Missing brief in {name}")
    for key in ("deliverable", "constraints"):
        lines = spec[key]
        require(
            isinstance(lines, list) and lines and all(map(nonempty, lines)), f"Incomplete {key} in {name}"
        )
    checks = spec["checks"]
    require(
        isinstance(checks, dict) and not set(checks).intersection(PROTOCOL["checks"]), "Check ID conflict"
    )
    for key, definition in checks.items():
        require(
            SLUG.fullmatch(key)
            and isinstance(definition, list)
            and len(definition) == 2
            and definition[0] in PROTOCOL["axes"]
            and nonempty(definition[1]),
            f"Invalid check in {name}",
        )
    for axis in PROTOCOL["axes"]:
        require(sum(d[0] == axis for d in checks.values()) >= 2, f"Too few {axis} probes in {name}")
    require(set(spec["rubric"]) == set(PROTOCOL["human"]), "Human axes do not match")
    for anchors in spec["rubric"].values():
        require(
            isinstance(anchors, list)
            and len(anchors) == 3
            and all(map(nonempty, anchors))
            and len(set(anchors)) == 3,
            f"Incomplete anchors in {name}",
        )


@dataclass(frozen=True)
class Task:
    spec: dict
    fixtures: dict

    @property
    def id(self):
        return self.spec["id"]

    @property
    def checks(self):
        return {**PROTOCOL["checks"], **self.spec["checks"]}

    def brief(self) -> str:
        """All information needed by a participant, without reference code."""
        s = self.spec
        lines = [f"# {s['title']}", "", f"Astra {__version__} · {self.id} · {s['category']}", "", s["prompt"]]
        for heading, contents in (
            ("Delivery contract", PROTOCOL["contract"]),
            ("Commission requirements", s["deliverable"]),
            ("Constraints", s["constraints"]),
        ):
            lines.extend(["", "## " + heading, ""])
            lines.extend("- " + x for x in contents)
        lines.extend(
            [
                "",
                "## Automatic checks",
                "",
                "Each check counts once per case within its axis. Conditions are evaluated in the rendered browser.",
                "",
            ]
        )
        for key, (axis, description) in self.checks.items():
            lines.append(f"- **{key}** ({PROTOCOL['axes'][axis]}) {description}")
        lines.extend(
            [
                "",
                "## Human review",
                "",
                "Use 1 and 3 for intermediate performance. Leave unobserved axes blank.",
            ]
        )
        for dim, title in PROTOCOL["human"].items():
            lines.extend(["", "### " + title, ""])
            lines.extend(f"- **{score}** {a}" for score, a in zip((0, 2, 4), s["rubric"][dim]))
        lines.extend(["", "## Inputs", "", "Browser settings", "", json.dumps(PROTOCOL["environment"])])
        for name, config in CASES.items():
            lines.extend(
                [
                    "",
                    f"### {name} · {config['width']} × {config['height']}",
                    "",
                    config["purpose"],
                    "",
                    "~~~json",
                    json.dumps(self.fixtures[name], indent=2, ensure_ascii=False),
                    "~~~",
                ]
            )
        return "\n".join(lines) + "\n"


def load(name: str, challenge_seed=None) -> Task:
    require(name in IDS, "Unknown task")
    base = ROOT / "tasks" / name
    spec = read(base / "task.json")
    check_spec(spec, name)
    fixtures = {case: read(base / "cases" / f"{case}.json") for case in CASES}
    fixtures["drift"] = variant(name, fixtures["drift"], challenge_seed)
    require(all(isinstance(f, dict) and f for f in fixtures.values()), "Empty or malformed fixture")
    require(len(set(map(canonical, fixtures.values()))) == len(CASES), f"Duplicate fixture in {name}")
    return Task(spec, fixtures)


def file_sha(relative):
    return sha((ROOT / relative).read_bytes())


def dataset_manifest():
    """Rebuild in memory for verification. Only maintainers write the result."""
    require(PROTOCOL["version"] == __version__, "Version mismatch")
    tasks = []
    for name in IDS:
        task = load(name)
        path = f"tasks/{name}"
        files = [f"{path}/task.json", f"checks/{name}.py", *(f"{path}/cases/{c}.json" for c in CASES)]
        tasks.append(
            {
                "id": name,
                "title": task.spec["title"],
                "category": task.spec["category"],
                "version": __version__,
                "origin": "Original brief and hand-authored synthetic fixtures",
                "license": "MIT",
                "entry": f"{name}/index.html",
                "checks_per_case": len(task.checks),
                "brief_sha256": sha(task.brief().encode()),
                "sha256": {p: file_sha(p) for p in files},
            }
        )
    return {
        "schema": 1,
        "name": PROTOCOL["name"],
        "version": __version__,
        "license": PROTOCOL["license"],
        "cases": CASES,
        "environment": PROTOCOL["environment"],
        "tasks": tasks,
        "sha256": {
            p: file_sha(p)
            for p in (
                "protocol.json",
                "suite.py",
                "checks/common.py",
                "worker.py",
                "adapters.py",
                "scoring.py",
                "variants.py",
                "submissions.py",
                "reports.py",
                "review.py",
            )
        },
    }


def verify():
    actual = dataset_manifest()
    require(
        read(ROOT / "manifest.json") == actual, "Manifest mismatch. Restore the matching benchmark release."
    )
    return sha(canonical(actual))


def select(requested):
    names = tuple(requested or IDS)
    require(names and len(names) == len(set(names)) and set(names) <= set(IDS), "Invalid task selection")
    return tuple(n for n in IDS if n in names)
