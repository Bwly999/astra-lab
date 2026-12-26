"""Transparent, separate task-macro averages. No aesthetic or global score."""

from __future__ import annotations

from .suite import CASES, PROTOCOL, load


def empty_result(name, reason):
    return {
        "id": name,
        "source_sha256": None,
        "browser": None,
        "cases": {
            case: {
                "tests": {k: {"pass": False, "detail": reason} for k in load(name).checks},
                "frames": {},
                "issue": reason,
            }
            for case in CASES
        },
    }


def percent(values):
    return round(100 * sum(values) / len(values), 2) if values else None


def axis_score(cases, checks, axis):
    tests = [
        entry["tests"][key]["pass"]
        for entry in cases.values()
        for key, (dim, _) in checks.items()
        if dim == axis
    ]
    return {"passed": sum(tests), "possible": len(tests), "percent": percent(tests)}


def summarize(result):
    task = load(result["id"])
    result["title"] = task.spec["title"]
    result["category"] = task.spec["category"]
    result["axes"] = {axis: axis_score(result["cases"], task.checks, axis) for axis in PROTOCOL["axes"]}
    return result


def summary(results):
    def across(axis, case=None):
        fractions = []
        for result in results:
            stats = (
                result["axes"][axis]
                if case is None
                else axis_score({case: result["cases"][case]}, load(result["id"]).checks, axis)
            )
            fractions.append(stats["passed"] / stats["possible"])
        return percent(fractions)

    return {
        "tasks": len(results),
        "submitted": sum(r["source_sha256"] is not None for r in results),
        "macro_percent": {axis: across(axis) for axis in PROTOCOL["axes"]},
        "case_macro_percent": {
            case: {axis: across(axis, case) for axis in PROTOCOL["axes"]} for case in CASES
        },
        "unobserved_cases": sum(bool(c["issue"]) for r in results for c in r["cases"].values()),
        "human": {key: None for key in PROTOCOL["human"]},
    }


def passed(results):
    return all(
        not c["issue"] and all(x["pass"] for x in c["tests"].values())
        for r in results
        for c in r["cases"].values()
    )


def sensitivity(good, bad, control):
    losses = {
        case: [
            key
            for key, check in good["cases"][case]["tests"].items()
            if check["pass"] and not bad["cases"][case]["tests"][key]["pass"]
        ]
        for case in CASES
    }
    affected = {key for names in losses.values() for key in names}
    return {
        "id": good["id"],
        "name": control["name"],
        "kind": control["kind"],
        "reason": control["reason"],
        "source_sha256": bad["source_sha256"],
        "targets": control["fails"],
        "losses": losses,
        "detected": (
            set(control["fails"]) <= affected and not any(c["issue"] for c in bad["cases"].values())
        ),
        "before": good["axes"],
        "after": bad["axes"],
    }
