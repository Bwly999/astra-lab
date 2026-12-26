"""Run with python -m astra from the checkout or use the installed astra-bench command."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from . import __version__
from .adapters import InfrastructureError
from .reports import audit, compare, measure, print_summary
from .review import collect
from .submissions import entry, metadata, prepare, references
from .suite import IDS, load, select, sha, verify


def parser():
    p = argparse.ArgumentParser(
        prog="astra-bench", description="Evaluate creative engineering artifacts offline."
    )
    p.add_argument("--version", action="version", version=__version__)
    commands = p.add_subparsers(dest="command", required=True)
    commands.add_parser("list", help="List the original commissions")
    commands.add_parser("verify", help="Check release hashes and task definitions, without running HTML")
    commands.add_parser("brief", help="Print an entire task prompt with fixtures").add_argument(
        "id", choices=IDS
    )
    for op, help_ in (
        ("prepare", "Create an empty submission directory"),
        ("inspect", "Validate submission files without execution"),
        ("evaluate", "Evaluate a submission using a disposable container by default"),
        ("demo", "Run bundled, hash-checked examples locally"),
        ("audit", "Verify report totals, evidence and controls"),
    ):
        cmd = commands.add_parser(op, help=help_)
        if op != "demo":
            cmd.add_argument("path", type=Path, metavar="REPORT" if op == "audit" else "DIRECTORY")
        if op in ("prepare", "demo"):
            cmd.add_argument(
                "--task", action="append", choices=IDS, help="Repeat to select tasks. Default is all."
            )
        if op in ("demo", "evaluate"):
            cmd.add_argument("--out", "-o", required=True, type=Path, help="A new report directory")
            cmd.add_argument(
                "--challenge-seed", type=int, help="Reproducibly vary the drift case for each task"
            )
            cmd.add_argument("--browser", help="Chromium executable for a local run")
        if op == "demo":
            cmd.add_argument(
                "--controls", action="store_true", help="Also evaluate targeted negative controls"
            )
        if op == "evaluate":
            cmd.add_argument("--engine", choices=["podman", "docker"], help="Select the local OCI runtime")
            cmd.add_argument(
                "--trusted-local",
                action="store_true",
                help="Run reviewed HTML on this host. Do not use on untrusted code.",
            )
            cmd.add_argument("--strict", action="store_true", help="Exit 1 if any check is missing or fails")
    pack = commands.add_parser("pack", help="Export a self-contained gallery with download links")
    pack.add_argument("report", type=Path)
    pack.add_argument("--out", "-o", required=True, type=Path)
    diff = commands.add_parser("compare", help="List paired check gains and losses")
    diff.add_argument("before", type=Path)
    diff.add_argument("after", type=Path)
    reviews = commands.add_parser("reviews", help="Count anonymous ratings separately from machine checks")
    reviews.add_argument("report", type=Path)
    reviews.add_argument("sheets", nargs="+", type=Path)
    return p


def run(args):
    op = args.command
    if op == "list":
        for name in IDS:
            spec = load(name).spec
            print(f"{name:12} {spec['category']:20} {spec['title']}")
    elif op == "verify":
        fingerprint = verify()
        references(IDS)
        print(f"Verified Astra {__version__}  {fingerprint}")
    elif op == "brief":
        print(load(args.id).brief(), end="")
    elif op == "prepare":
        prepare(args.path, select(args.task), verify())
        print("Add each index.html beside its prompt.md and complete run.json.")
    elif op == "inspect":
        meta = metadata(args.path, verify())
        issues = 0
        for name in meta["tasks"]:
            src, issue = entry(args.path, name)
            issues += bool(issue)
            print(f"{name:12} {issue or sha(src.encode())}")
        return int(issues > 0)
    elif op in ("evaluate", "demo"):
        return measure(args, demo=op == "demo")
    elif op == "audit":
        print_summary(audit(args.path))
    elif op == "pack":
        from .gallery import pack

        pack(args.report, args.out)
        print(f"Open {args.out}")
    elif op == "compare":
        compare(args.before, args.after)
    elif op == "reviews":
        print(json.dumps(collect(args.report, args.sheets), indent=2))
    return 0


def main():
    try:
        return run(parser().parse_args())
    except (
        OSError,
        ValueError,
        TypeError,
        KeyError,
        AttributeError,
        InfrastructureError,
        RecursionError,
    ) as error:
        print(f"Cannot complete this run. {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
