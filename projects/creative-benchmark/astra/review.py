"""Offline, descriptive review summaries with explicit missingness."""

from collections import Counter

from .reports import audit
from .suite import PROTOCOL, SLUG, nonempty, read, require


def blank(doc):
    return {
        "schema": 1,
        "sample_id": doc["sample_id"],
        "reviewer": "",
        "mode": "captures",
        "scores": {r["id"]: {**dict.fromkeys(PROTOCOL["human"]), "reason": ""} for r in doc["results"]},
    }


def aggregate(doc, sheets):
    require(sheets, "Supply at least one completed sheet")
    template = blank(doc)
    ids = set()
    mode = sheets[0]["mode"]
    for sheet in sheets:
        require(
            set(sheet) == set(template) and sheet["schema"] == 1 and sheet["sample_id"] == doc["sample_id"],
            "Review does not belong to this artifact set",
        )
        require(
            sheet["mode"] == mode and mode in ("captures", "hands-on"), "Separate reviews by evidence mode"
        )
        name = sheet["reviewer"]
        require(
            isinstance(name, str) and SLUG.fullmatch(name) and name not in ids,
            "Use a distinct lowercase reviewer alias on each sheet",
        )
        ids.add(name)
        require(set(sheet["scores"]) == set(template["scores"]), "Unexpected task set")
        for task, ratings in sheet["scores"].items():
            require(set(ratings) == set(template["scores"][task]), "Unexpected review fields")
            values = [ratings[key] for key in PROTOCOL["human"]]
            require(
                all(v is None or (type(v) is int and 0 <= v <= 4) for v in values),
                "Scores must be null or integers from 0 to 4",
            )
            require(
                isinstance(ratings["reason"], str)
                and len(ratings["reason"]) <= 1200
                and (all(v is None for v in values) or nonempty(ratings["reason"])),
                "Record a concrete observation for every task you rate",
            )
    distributions = {}
    for task in template["scores"]:
        distributions[task] = {}
        for axis in PROTOCOL["human"]:
            values = [s["scores"][task][axis] for s in sheets]
            counts = Counter(values)
            distributions[task][axis] = {
                "counts_0_through_4": [counts[i] for i in range(5)],
                "unrated": counts[None],
                "observed": len(values) - counts[None],
            }
    return {
        "schema": 1,
        "sample_id": doc["sample_id"],
        "sheets": len(sheets),
        "mode": mode,
        "reviewer_independence": "unverified",
        "distributions": distributions,
    }


def collect(path, sheet_paths):
    return aggregate(audit(path), [read(p) for p in sheet_paths])
