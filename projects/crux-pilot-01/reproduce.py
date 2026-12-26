#!/usr/bin/env python3
"""Read-only verification and separate re-rendering of the completed CRUX pilot.

Run with Python 3.12. The 'verify' command only needs the standard library.
The experiment lock and recorded scores are never rewritten by this entry point.
"""
import argparse
import csv
from datetime import datetime, timezone
import hashlib
import io
import json
from pathlib import Path
import random
import re
import sys
import tarfile

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parent
REC = ROOT / "records"
PRIV = REC / "private"
MODELS = ("base", "A", "B", "C")
SETS = ("main", "stress")
LOCK_SHA = "9dd56de057538cc802a3e13021f02c3339ac086edd4a8cc630aff1cd49c65d3a"
READERS = ("reader1", "reader2", "reader3", "reader4")
sys.path[:0] = [str(ROOT / "prototype"), str(ROOT / "official")]


def read(p):
    return json.loads(p.read_text(encoding="utf-8"))


def h(b):
    return hashlib.sha256(b).hexdigest()


def digest(p):
    return h(p.read_bytes())


def require(condition, message):
    if not condition:
        raise ValueError(message)


def inventory(folder):
    result = {}
    for p in folder.rglob("*"):
        rel = p.relative_to(folder)
        if {".git", "__pycache__"} & set(rel.parts) or p.suffix == ".pyc":
            continue
        require(not p.is_symlink(), "Symlinks are not part of this archive")
        if p.is_file():
            result[rel.as_posix()] = digest(p)
    return result


def signature(folder):
    return h(json.dumps(inventory(folder), sort_keys=True, separators=(",", ":")).encode())


def source(m):
    return (ROOT / "prototype" if m == "base" else REC / "sealed" / m) / "src"


def materials(dest):
    return {p: v for p, v in inventory(dest).items() if p not in ("ratings.csv", "feedback.json")}


def verify():
    # The released copy replaces 8 private task references, lab paths and random
    # temporary directory names. No experimental Python source was rewritten.
    manifest = ROOT / "SHA256SUMS"
    if not manifest.exists():
        raise ValueError("Missing SHA256SUMS. Extract the entire archive.")
    entries = {}
    for line in manifest.read_text().splitlines():
        expected, name = line.split("  ", 1)
        rel = Path(name)
        require(not rel.is_absolute() and ".." not in rel.parts and name not in entries, name)
        p = ROOT / rel
        require(not p.is_symlink() and ROOT in p.resolve().parents and digest(p) == expected, "Digest mismatch " + name)
        entries[name] = expected
    redacted = read(ROOT / "provenance/privacy.json")["changed_files"]
    for name, row in redacted.items():
        require(not name.endswith(".py") and row["release_sha256"] == digest(ROOT/name), name)

    def original(p):
        rel = p.relative_to(ROOT).as_posix()
        return redacted[rel]["original_sha256"] if rel in redacted else digest(p)

    def check_original(folder, expected):
        actual = inventory(folder)
        require(set(actual) == set(expected), "Incomplete folder " + str(folder))
        for name, sha in expected.items():
            require(original(folder/name) == sha, "Evidence hash mismatch " + name)

    require(digest(REC/"preregistration.json") == LOCK_SHA, "Registration")
    reg = read(REC/"preregistration.json")
    check_original(ROOT/"prototype", reg["prototype"])
    check_original(ROOT/"official", reg["official"])
    check_original(REC/"calibration", reg["calibration"])
    require(digest(REC/"baseline.tar") == reg["archive"], "Baseline bundle")
    with tarfile.open(REC/"baseline.tar") as t:
        require(not any(not (m.isfile() or m.isdir()) for m in t.getmembers()), "Unusual tar entry")
        require({m.name: h(t.extractfile(m).read()) for m in t.getmembers() if m.isfile()} == reg["prototype"], "Baseline contents")
    draw = read(PRIV/"draw.json")
    seed = read(PRIV/"seeds.json")
    audit = read(PRIV/"pre_draw_audit.json")
    receipt = read(PRIV/"phase2-receipt.json")
    require(digest(PRIV/"seeds.json") == draw["seeds_hash"], "Seed digest")
    require(receipt["input_manifest_sha256"] == digest(PRIV/"draw.json"), "Draw digest")
    require(receipt["pre_draw_audit"] == original(PRIV/"pre_draw_audit.json"), "Audit digest")
    require(audit["completed_utc"] < seed["created"] <= draw["created"], "Draw chronology")
    require(draw["sources"] == receipt["source_sha256"] == audit["source_digests"], "Source identities")
    require({m:signature(source(m)) for m in MODELS} == draw["sources"], "Candidate drift")
    require(reg["source_sha256"] == draw["sources"]["base"], "Baseline source")
    require(receipt["per_case_csv_sha256"] == digest(PRIV/"objective_cases.csv"), "Case metrics")
    require(receipt["score_log_sha256"] == digest(PRIV/"score-execution.log"), "Scoring log")
    summary = read(REC/"report.json")
    require(summary["registration"] == LOCK_SHA, "Report identity")
    dev_cases = failed = calls = 0
    for arm in MODELS[1:]:
        seal = read(REC/"sealed"/arm/"seal.json")
        require(seal["source_sha256"] == draw["sources"][arm], arm)
        require(seal["sealed"] < audit["completed_utc"] and seal["preregistration_sha256"] == LOCK_SHA, arm)
        require(original(REC/"sealed"/arm/"seal.json") == audit["arms"][arm]["seal_digest"], arm)
        require(all(seal[k] == v for k, v in summary["arms"][arm].items()), arm)
        runs = ROOT/"arms"/arm/"runs"
        check_original(runs, seal["log_inventory"])
        require(read(ROOT/"arms"/arm/"RUN_REPORT.json") == seal["developer_report"], arm)
        for entry in seal["attempts"]:
            d = runs / ("%02d" % entry["call"])
            require(read(d/"manifest.json") == entry, "Run manifest " + str(d))
            require(entry["source_sha256"] == signature(d/"src"), "Run source " + str(d))
            cases = [read(d/c/"metrics.json") for c in entry["cases"]]
            require(sum(r["status"] == "ok" for r in cases) == entry["summary"]["completed"], "Dev count")
            failed += sum(r["status"] != "ok" for r in cases)
            dev_cases += len(cases)
            calls += 1
        require(signature(runs/("%02d" % seal["selected_call"])/"src") == draw["sources"][arm], arm)
    require((calls, dev_cases, failed) == (35,173,7), "Historical failures")
    mid = read(PRIV/"mid"/"receipt.json")
    require(mid == summary["arms"]["C"]["review_receipt"] and mid["reviewer_kind"] == "model", "Mid review")
    require(digest(REC/"midreview"/"feedback.json") == mid["feedback_sha256"], "Mid feedback")
    require(materials(REC/"midreview") == read(PRIV/"mid"/"key.json")["materials"], "Mid materials")
    # Replay the two stored seeds in memory. This operation never draws new samples.
    from holdout import samples
    data = {}
    total_pages = 0
    for s in SETS:
        inputs = PRIV/"inputs"/s
        require(inventory(inputs) == draw["inputs"][s], "Inputs " + s)
        data[s] = {}
        for q, brief in samples(seed["seeds"][s], s == "stress"):
            p = inputs/(q+".json")
            require(read(p) == brief, "Seed replay " + q)
            data[s][q] = {}
            for m in MODELS:
                f = REC/"scored"/s/q/m
                proof = inventory(f)
                del proof["verified.json"]
                require(proof == read(f/"verified.json"), "Scored material " + str(f))
                metric = read(f/"metrics.json")
                require(metric["source_sha256"] == draw["sources"][m] and metric["input_sha256"] == digest(p), "Pairing")
                require(metric["status"] == "ok" and metric["deterministic"] and metric["edit_probe"], "Run status")
                require(metric["scene_sha256"] == digest(f/"scene.json") and metric["pptx_sha256"] == digest(f/"brief.pptx"), "Deck digests")
                require(metric["pages"] == len(list(f.glob("page-*.png"))), "Rendered pages")
                total_pages += metric["pages"]
                data[s][q][m] = metric
        require(len(data[s]) == reg["planned_cases"][s], s)
    require(total_pages == receipt["verified_png_pages"] == 122, "Page count")
    refs = read(PRIV/"panel_receipts.json")
    require(refs["human_rater_count"] == 0 and len(refs["reviewers"]) == 4, "Review provenance")
    seen, ids, first_reads = set(), set(), set()
    for i, reviewer in enumerate(refs["reviewers"], 1):
        panel = reviewer["packet"]
        require(reviewer["rater"] == READERS[i-1] and panel == "panel"+str(i), "Panel identity")
        dest = REC/"blind"/panel
        keyfile = PRIV/"keys"/(panel+".json")
        key = read(keyfile)
        admitted = read(PRIV/"ratings"/(panel+".json"))
        require(key["materials"] == materials(dest), "Anonymous images " + panel)
        require(key["set"] == "main" and key["index"] == i and key["parts"] == 4, panel)
        require(admitted["kind"] == reviewer["kind"] == "model" and admitted["independent"] and not reviewer["reported_unblinding"], panel)
        require(admitted["ref"] == reviewer["ref"] and admitted["calibration_note"] == reviewer["calibration"], panel)
        block = receipt["review_packages"][panel]
        require(admitted["key_sha256"] == reviewer["key_sha256"] == digest(keyfile) == block["private_key_sha256"], panel)
        require(admitted["ratings_sha256"] == reviewer["ratings_sha256"] == digest(dest/"ratings.csv"), panel)
        with (dest/"ratings.csv").open(encoding="utf-8-sig", newline="") as f:
            rd = csv.DictReader(f)
            fields = ["item","grade","first_read","why","critical"]
            require(rd.fieldnames == fields, "Ratings header")
            rows = list(rd)
        blank = io.StringIO(newline="")
        w = csv.writer(blank)
        w.writerow(fields)
        w.writerows([[row["item"],"","","",""] for row in rows])
        require(h(blank.getvalue().encode()) == block["original_blank_csv_sha256"], "Original anonymized order")
        require(len(rows) == len(admitted["ratings"]) == 16, panel)
        panel_pages, pairs = 0, set()
        for row, registered in zip(rows,admitted["ratings"]):
            token = row["item"]
            mapping = key["items"][token]
            q, m = mapping["case"], mapping["source"]
            task = dest/mapping["task"]
            require(read(task/"source.json") == read(PRIV/"inputs"/"main"/(q+".json")), "Brief")
            original = REC/"scored"/"main"/q/m
            require(inventory(task/token) == {p.name:digest(p) for p in original.glob("page-*.png")}, "Copy")
            pages = data["main"][q][m]["pages"]
            panel_pages += pages
            require({**mapping, **row, "grade":int(row["grade"])} == registered, "Registration evidence")
            require(token not in ids and (q,m) not in seen and row["first_read"].strip() and row["why"].strip(), "Missing or duplicate row")
            page_refs = [int(n) for n in re.findall("第([0-9]+)页",row["why"])]
            require(page_refs and all(1 <= x <= pages for x in page_refs), "Evidence references")
            require(row["grade"] in list("12345") and row["critical"] in {"yes","no"}, "Grade range")
            require(row["critical"] != "yes" or row["grade"] == "1", "Critical rule")
            ids.add(token)
            pairs.add((q,m))
            seen.add((q,m))
            first_reads.add(row["first_read"])
        require(panel_pages == block["actual_pages"] == reviewer["reviewed_pages"], "Panel page count")
        require(pairs == {(q,m) for q in sorted(data["main"])[i-1::4] for m in MODELS}, "Partition")
    require(len(seen) == len(ids) == 64, "64 paired ratings")
    print(f"Verified {len(entries)} files. {calls} development calls, {dev_cases} cases, {failed} failed attempts retained.")
    print("24 original inputs, 96 decks, 122 pages, 64 model ratings, 0 human ratings. No re-draw.")
    return data

def stats(data):
    # These functions are the original registered calculations. Their source
    # hashes have just been compared against the unmodified registration.
    import results
    packets = results.admitted()
    recorded = read(REC/"report.json")["sets"]
    for s in SETS:
        actual = {"objective":results.mechanical(data[s]), "blind":{}}
        for kind in ("model","human"):
            found = [a for a in packets if a["kind"] == kind and a["set"] == s]
            report = results.blind(data[s], found, s)
            if report is not None:
                actual["blind"][kind] = report
        require(actual == recorded[s], "Original report differs for " + s)
    model = recorded["main"]["blind"]["model"]
    require(model["complete"] and model["rater_count"] == 4, "Review count")
    print("Registered mechanical and blind tables match, including all stratified case bootstrap intervals.")
    for label in ("all", "evidence", "process"):
        group = model["subsets"][label]
        print(label," | ".join(f"{m} {group[m]['mean_mapped']:.4f}" for m in MODELS))
        for key, p in group["paired"].items():
            print(key, "%+.4f" % p["mean_delta"], p["wtl"], p["exploratory_95pct_case_bootstrap"])


def replay(data, args):
    import kit.judge as judge
    dest = args.out.resolve()
    require(ROOT != dest and ROOT not in dest.parents and not dest.exists(), "Choose a new folder outside the evidence tree")
    require(not args.case or args.split, "Use --set with --case")
    dest.mkdir(parents=True, exist_ok=False)
    ledger = dest/"comparison.jsonl"
    count = drift = 0
    for s in ([args.split] if args.split else SETS):
        for q in sorted(data[s]):
            if args.case and q != args.case:
                continue
            input_path = PRIV/"inputs"/s/(q+".json")
            sequence = list(MODELS)
            random.Random(digest(input_path)).shuffle(sequence)
            for m in sequence:
                if args.arm and m != args.arm:
                    continue
                expected = data[s][q][m]
                orig = REC/"scored"/s/q/m
                folder = dest/s/q/m
                actual = judge.evaluate(source(m), input_path, folder, repeat=True)
                # Office may include fresh timestamps in PDF metadata. Compare
                # the actual rendered PNGs, native document, scene and metrics.
                ignore = {"compose_s","replay_s","export_s","total_s"}
                diffs = sorted(k for k in (set(actual)|set(expected))-ignore if expected.get(k) != actual.get(k))
                same_png = {p.name:digest(p) for p in orig.glob("page-*.png")} == {p.name:digest(p) for p in folder.glob("page-*.png")}
                row = {"set":s, "case":q, "arm":m, "status":actual["status"], "fields_different":diffs,
                       "png_identical":same_png,"scene_identical":actual.get("scene_sha256")==expected["scene_sha256"],
                       "pptx_identical":actual.get("pptx_sha256")==expected["pptx_sha256"],
                       "total_seconds":actual["total_s"],"pages":actual["pages"]}
                with ledger.open("a", encoding="utf-8") as f:
                    f.write(json.dumps(row, sort_keys=True)+"\n")
                count += 1
                drift += bool(diffs or not same_png)
                print(s,q,m,actual["status"],"same" if not diffs and same_png else ("DRIFT "+str(diffs)),flush=True)
    print(f"Re-rendered {count} attempts. Drift on {drift}. Recorded evidence unchanged.")
    require(count and not drift,"Check the comparison ledger, dependency versions and installed fonts")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    cmd = p.add_subparsers(dest="action", required=True)
    cmd.add_parser("verify")
    cmd.add_parser("stats")
    c = cmd.add_parser("replay")
    c.add_argument("--out", type=Path, required=True)
    c.add_argument("--set", dest="split", choices=SETS)
    c.add_argument("--case", choices=["q%02d" % i for i in range(1,17)])
    c.add_argument("--arm", choices=MODELS)
    args = p.parse_args()
    data = verify()
    if args.action == "stats":
        stats(data)
    elif args.action == "replay":
        if args.case:
            require(args.split and args.case in data[args.split], "Invalid case for set")
        replay(data, args)


if __name__ == "__main__":
    main()

