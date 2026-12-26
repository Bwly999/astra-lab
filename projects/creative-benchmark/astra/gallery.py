"""Generate a static, source-free results gallery and a standalone review packet."""

import base64
import hashlib
import json

from . import __version__
from .review import blank
from .submissions import json_text, safe_read, write_json
from .suite import CASES, IDS, PROTOCOL, ROOT, load, parse, sha


def model(dest, report, masked):
    """Use a positive list for the masked view. Never include a submission's HTML."""
    out = {
        "masked": masked,
        "version": __version__,
        "tasks": [],
        "axes": PROTOCOL["axes"],
        "human": PROTOCOL["human"],
        "cases": CASES,
        "sheet": blank(report),
        "size": len(IDS),
        "challenge": report["challenge_seed"],
    }
    if not masked:
        out.update(
            run=report["run"],
            summary=report["summary"],
            controls=[dict(c) for c in report["controls"]],
            environment=report["environment"],
        )
        for control in out["controls"]:
            task_id = control["id"]
            bad = parse(safe_read(dest, ("controls", task_id + ".json"), 500_000))
            case = next((c for c in CASES if control["losses"][c]), "main")
            good = next(r for r in report["results"] if r["id"] == task_id)
            left = good["cases"][case]["frames"]
            right = bad["cases"][case]["frames"]
            common = set(left) & set(right)
            if common:
                preferred = {
                    "press": "rebalanced",
                    "loom": "next",
                    "salvage": "import-error",
                    "ferry": "homecoming",
                }
                key = preferred.get(task_id, "initial")
                if key not in common:
                    key = sorted(common)[0]
                control["preview"] = {
                    "case": case,
                    "frame": key,
                    "reference": left[key]["path"],
                    "changed": "controls/" + right[key]["path"],
                }
    order = (
        "afterlight",
        "ferry",
        "vessel",
        "tide",
        "marks",
        "briefing",
        "press",
        "relay",
        "loom",
        "salvage",
    )
    for r in sorted(report["results"], key=lambda x: order.index(x["id"])):
        task = load(r["id"], report["challenge_seed"])
        item = {"spec": task.spec, "brief": task.brief(), "checks": task.checks, "frames": {}}
        if not masked:
            item["results"] = r
        for case, observations in r["cases"].items():
            frames = observations["frames"]
            ordered = {}
            for label in sorted(
                frames, key=lambda x: {"initial": 0, "lower-page": 1, "comparison": 2}.get(x, 3)
            ):
                entry = frames[label]
                if masked:
                    data = safe_read(dest, tuple(entry["path"].split("/")), 3_000_000)
                    if sha(data) != entry["sha256"]:
                        raise ValueError("Review frame mismatch")
                    value = "data:image/webp;base64," + base64.b64encode(data).decode()
                else:
                    value = entry["path"]
                ordered[label] = value
            item["frames"][case] = ordered
        out["tasks"].append(item)
    return out


def _hash(value):
    return base64.b64encode(hashlib.sha256(value.encode()).digest()).decode()


def page(data):
    static = ROOT / "static"
    template = (static / "gallery.html").read_text(encoding="utf-8")
    css = (static / "gallery.css").read_text(encoding="utf-8")
    script = (static / "gallery.js").read_text(encoding="utf-8")
    raw = json.dumps(data, ensure_ascii=True, separators=(",", ":")).replace("<", r"\u003c")
    title = "Masked review" if data["masked"] else "Creative benchmark"
    return (
        template.replace("@@TITLE@@", title)
        .replace("@@SCRIPT_HASH@@", _hash(script))
        .replace("@@STYLE_HASH@@", _hash(css))
        .replace("@@STYLE@@", css)
        .replace("@@SCRIPT@@", script)
        .replace("@@DATA@@", raw)
    )


def publish(dest, report):
    write_json(dest / "sheet.json", blank(report))
    for masked, filename in ((False, "index.html"), (True, "review.html")):
        html = page(model(dest, report, masked))
        (dest / filename).write_bytes(html.encode("utf-8"))


def pack(path, output):
    """Recreate one fully offline report from validated observations and images."""
    from .reports import audit, check_csv

    report = audit(path)
    dest = path.parent
    displayed = model(dest, report, False)
    masked = model(dest, report, True)
    for visible, blind in zip(displayed["tasks"], masked["tasks"]):
        visible["frames"] = blind["frames"]
    for control in displayed["controls"]:
        preview = control.get("preview")
        if not preview:
            continue
        for side in ("reference", "changed"):
            data = safe_read(dest, tuple(preview[side].split("/")), 3_000_000)
            preview[side] = "data:image/webp;base64," + base64.b64encode(data).decode()
    displayed["downloads"] = {
        "review.html": page(masked),
        "sheet.json": json_text(blank(report)),
        "report.json": json_text(report),
        "checks.csv": check_csv(report["results"]),
    }
    with output.open("x", encoding="utf-8") as f:
        f.write(page(displayed))
