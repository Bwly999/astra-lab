"""Build evidence packages, read back their counts and compare matched runs."""

from __future__ import annotations

import base64
import csv
import importlib.metadata
import io
import platform
import re
from datetime import datetime, timezone

from . import __version__
from .adapters import Adapter, validate_case, validate_webp
from .scoring import empty_result, passed, sensitivity, summarize, summary
from .submissions import entry, metadata, mutate, references, safe_read, validate_metadata, write_json
from .suite import CASES, PROTOCOL, SLUG, canonical, load, parse, require, select, sha, verify
from .variants import checked_seed


def sample_id(results, digest, challenge_seed=None):
    """Bind review sheets to the inputs and captures as well as source hashes."""
    return sha(
        canonical(
            {
                "suite": digest,
                "challenge_seed": challenge_seed,
                "artifacts": [
                    [
                        result["id"],
                        result["source_sha256"],
                        {k: v["frames"] for k, v in result["cases"].items()},
                    ]
                    for result in results
                ],
            }
        )
    )


def save_frames(root, result):
    for case, item in result["cases"].items():
        for label, blob in item["frames"].items():
            data = base64.b64decode(blob, validate=True)
            path = f"frames/{result['id']}-{case}-{label}.webp"
            (root / path).write_bytes(data)
            item["frames"][label] = {"path": path, "sha256": sha(data)}


def check_csv(results):
    # Only integers and release-owned identifiers. Candidate-provided free
    # text is deliberately left out of CSV to avoid spreadsheet formulae.
    stream = io.StringIO(newline="")
    out = csv.writer(stream)
    out.writerow(("task", "case", "axis", "check", "passed"))
    for result in results:
        task = load(result["id"])
        for case in CASES:
            for key, (axis, _) in task.checks.items():
                check = result["cases"][case]["tests"][key]
                out.writerow((result["id"], case, axis, key, int(check["pass"])))
    return stream.getvalue()


def reference_meta(names, digest):
    return {
        "kind": "reference",
        "label": "Reference implementations",
        "tasks": list(names),
        "revision": __version__,
        "attempt": 1,
        "seed": None,
        "tools": "Bundled examples",
        "budget": "Not a model run",
        "suite_sha256": digest,
        "schema": 1,
    }


def measure(args, *, demo):
    digest = verify()
    controls = []
    if demo:
        names = select(args.task)
        sources, recipes = references(names)
        meta = reference_meta(names, digest)
    else:
        meta = metadata(args.path, digest)
        names = meta["tasks"]
    seed = checked_seed(args.challenge_seed)
    adapter = Adapter(
        digest,
        trusted_local=demo or args.trusted_local,
        browser=args.browser,
        challenge_seed=seed,
        engine=None if demo else args.engine,
    )
    dest = args.out
    dest.mkdir(parents=True, exist_ok=False)
    (dest / "frames").mkdir()
    started = datetime.now(timezone.utc)
    results = []
    for n, name in enumerate(names, 1):
        print(f"[{n}/{len(names)}] {name}", flush=True)
        source, error = (sources[name], None) if demo else entry(args.path, name)
        if error:
            result = empty_result(name, error)
        else:
            result = adapter.evaluate(name, source)
            save_frames(dest, result)
        results.append(summarize(result))
        if demo and args.controls:
            op = recipes[name]
            bad = summarize(adapter.evaluate(name, mutate(source, op)))
            controls.append(sensitivity(result, bad, op))
            # Keep every control check. An isolated delta does not show if
            # the intervention also caused unrelated failures.
            folder = dest / "controls"
            (folder / "frames").mkdir(exist_ok=True, parents=True)
            save_frames(folder, bad)
            write_json(folder / f"{name}.json", bad)
    report = {
        "schema": 1,
        "version": __version__,
        "sample_id": sample_id(results, digest, seed),
        "run": meta,
        "challenge_seed": seed,
        "drift_inputs": {name: load(name, seed).fixtures["drift"] for name in names},
        "environment": {
            "started_utc": started.isoformat(timespec="seconds"),
            "adapter": adapter.mode,
            "runner_python": platform.python_version(),
            "runner_os": platform.system(),
            "runner_arch": platform.machine(),
            "runner_packages": {p: importlib.metadata.version(p) for p in ("playwright", "Pillow")},
            "browser_settings": PROTOCOL["environment"],
            "case_viewports": CASES,
        },
        "summary": summary(results),
        "results": results,
        "controls": controls,
    }
    write_json(dest / "report.json", report)
    (dest / "checks.csv").write_bytes(check_csv(results).encode())
    from .gallery import publish

    publish(dest, report)
    audit(dest / "report.json")
    print_summary(report)
    print(f"Open {dest / 'index.html'}")
    incomplete = not passed(results) or not all(c["detected"] for c in controls)
    return int((demo or args.strict) and incomplete)


def print_summary(report):
    summary_ = report["summary"]
    stats = "   ".join(f"{PROTOCOL['axes'][k]} {v:.2f}%" for k, v in summary_["macro_percent"].items())
    print(f"{summary_['submitted']}/{summary_['tasks']} entries   {stats}")
    print("Human judgments uncollected.")
    if report["controls"]:
        caught = sum(c["detected"] for c in report["controls"])
        print(f"{caught}/{len(report['controls'])} targeted control changes detected.")
    if summary_["unobserved_cases"]:
        print(f"{summary_['unobserved_cases']} cases have incomplete observations. See the issue fields.")


def audit_result(root, result):
    """Validate expected fields before using a run's numbers or file names."""
    require(
        isinstance(result, dict)
        and set(result) == {"browser", "cases", "id", "source_sha256", "title", "category", "axes"},
        "Unexpected result fields",
    )
    name = result["id"]
    task = load(name)
    require(isinstance(result["cases"], dict) and set(result["cases"]) == set(CASES), "Missing case")
    browser = result["browser"]
    require(browser is None or re.fullmatch(r"[0-9.]{3,40}", browser), "Invalid browser metadata")
    source = result["source_sha256"]
    require(source is None or re.fullmatch(r"[a-f0-9]{64}", source), "Bad source hash")
    for case, item in result["cases"].items():
        validate_case(item, task)
        checks = item["tests"]
        for label, entry_ in item["frames"].items():
            expected = f"{name}-{case}-{label}.webp"
            require(
                SLUG.fullmatch(label)
                and set(entry_) == {"path", "sha256"}
                and entry_["path"] == "frames/" + expected,
                "Unexpected image path",
            )
            data = safe_read(root, ("frames", expected), 3_000_000)
            require(sha(data) == entry_["sha256"], "Frame mismatch")
            validate_webp(data)
        if not source or browser is None:
            require(
                browser is None
                and not item["frames"]
                and item["issue"]
                and not any(x["pass"] for x in checks.values()),
                "Missing source or browser received credit",
            )
        if checks["load"]["pass"]:
            require("initial" in item["frames"], "Missing render evidence")
    require(canonical(result) == canonical(summarize(dict(result))), "Incorrect task scores or labels")


def audit_environment(env):
    fields = {
        "adapter",
        "runner_python",
        "runner_os",
        "runner_arch",
        "runner_packages",
        "started_utc",
        "case_viewports",
        "browser_settings",
    }
    require(isinstance(env, dict) and set(env) == fields, "Unexpected environment fields")
    require(
        env["adapter"] in ("trusted-local", "podman", "docker")
        and canonical(env["case_viewports"]) == canonical(CASES)
        and canonical(env["browser_settings"]) == canonical(PROTOCOL["environment"]),
        "Incompatible measurement conditions",
    )
    packages = env["runner_packages"]
    require(
        isinstance(packages, dict)
        and set(packages) == {"playwright", "Pillow"}
        and all(isinstance(v, str) and v.isprintable() and 0 < len(v) <= 100 for v in packages.values())
        and all(
            isinstance(env[key], str) and env[key].isprintable() and len(env[key]) <= 100
            for key in ("runner_python", "runner_os", "runner_arch")
        ),
        "Invalid environment metadata",
    )
    started = datetime.fromisoformat(env["started_utc"])
    require(started.tzinfo == timezone.utc, "Specify a UTC start time")


def audit(path):
    """Check internal consistency and local evidence, not the identity of the evaluator."""
    root = path.parent
    doc = parse(safe_read(root, (path.name,), 8_000_000))
    digest = verify()
    require(
        isinstance(doc, dict)
        and set(doc)
        == {
            "schema",
            "version",
            "sample_id",
            "run",
            "challenge_seed",
            "drift_inputs",
            "environment",
            "summary",
            "results",
            "controls",
        }
        and type(doc["schema"]) is int
        and doc["schema"] == 1
        and doc["version"] == __version__
        and doc["run"]["suite_sha256"] == digest,
        "Wrong report release",
    )
    audit_environment(doc["environment"])
    results = doc["results"]
    require(isinstance(results, list) and isinstance(doc["controls"], list), "Invalid observation lists")
    names = [r["id"] for r in results]
    require(names == doc["run"]["tasks"] == list(select(names)), "Unexpected task selection")
    if doc["run"]["kind"] == "reference":
        require(
            canonical(doc["run"]) == canonical(reference_meta(names, digest)), "Invalid reference metadata"
        )
    else:
        validate_metadata(doc["run"], digest)
    seed = checked_seed(doc["challenge_seed"])
    require(
        canonical(doc["drift_inputs"])
        == canonical({name: load(name, seed).fixtures["drift"] for name in names}),
        "Drift inputs do not match the reported challenge",
    )
    require(doc["sample_id"] == sample_id(results, digest, seed), "Artifact fingerprint mismatch")
    for result in results:
        audit_result(root, result)
    require(canonical(doc["summary"]) == canonical(summary(results)), "Incorrect macro scores")
    try:
        matrix = safe_read(root, ("checks.csv",), 500_000)
    except FileNotFoundError:
        pass  # An audit can also be run with only the raw JSON and frame evidence.
    else:
        require(matrix == check_csv(results).encode(), "CSV does not match the recorded observations")
    if doc["run"]["kind"] == "reference":
        sources, ops = references(names)
        require(
            all(sha(sources[r["id"]].encode()) == r["source_sha256"] for r in results), "Mismatched reference"
        )
    if doc["controls"]:
        require(
            [c["id"] for c in doc["controls"]] == names and doc["run"]["kind"] == "reference",
            "Unexpected controls",
        )
        for good, control in zip(results, doc["controls"]):
            name = good["id"]
            bad = parse(safe_read(root, ("controls", f"{name}.json"), 500_000))
            require(
                bad["id"] == name and bad["source_sha256"] == sha(mutate(sources[name], ops[name]).encode()),
                "Mismatched control",
            )
            audit_result(root / "controls", bad)
            require(
                canonical(control) == canonical(sensitivity(good, bad, ops[name])), "Incorrect control delta"
            )
    return doc


def compare(before, after):
    a, b = audit(before), audit(after)
    require(a["challenge_seed"] == b["challenge_seed"], "Compare the same challenge seed")
    require(a["run"]["tasks"] == b["run"]["tasks"], "Compare only matched task selections")
    versions = {r["browser"] for doc in (a, b) for r in doc["results"] if r["browser"]}
    require(
        len(versions) <= 1
        and all(
            a["environment"][k] == b["environment"][k]
            for k in (
                "adapter",
                "runner_python",
                "runner_os",
                "runner_arch",
                "runner_packages",
                "browser_settings",
                "case_viewports",
            )
        ),
        "Compare matched browsers, platforms and adapters",
    )
    print("Changes in percentage points (later minus earlier)")
    for k, title in PROTOCOL["axes"].items():
        initial, final = [r["summary"]["macro_percent"][k] for r in (a, b)]
        print(f"{title}  {initial:.2f} → {final:.2f}  {final - initial:+.2f}")
    for r, s in zip(a["results"], b["results"]):
        for case, observations in r["cases"].items():
            changes = []
            for key, x in observations["tests"].items():
                y = s["cases"][case]["tests"][key]
                if x["pass"] != y["pass"]:
                    changes.append(("+" if y["pass"] else "-") + key)
            if changes:
                print(f"{r['id']}/{case}  " + "  ".join(changes))
    print("Human judgment requires separate paired review.")
