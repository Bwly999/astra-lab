"""Produce deterministic JSON-ready snapshots, including explicit coverage gaps."""

from collections import Counter
from dataclasses import asdict
from pathlib import Path

from . import __version__, js_parser, python_parser
from .history import isolated_git
from .inputs import check_root, walk_project
from .link import link_calls, resolve
from .model import FACT_LIMIT, FILE_LIMIT, Options, ScanError, Source, Unit, language


def parse(source: Source) -> Unit:
    unit = Unit(source.path, status=source.status)
    if source.status != "ok" or source.data is None:
        return unit
    if b"\0" in source.data:
        unit.status = "binary"
        return unit
    try:
        text = source.data.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n")
    except UnicodeDecodeError:
        unit.status = "encoding"
        return unit
    unit.lines = text.count("\n") + bool(text and not text.endswith("\n"))
    parser = python_parser if language(source.path) == "Python" else js_parser
    try:
        parser.extract(unit, text)
    except (SyntaxError, ValueError, RecursionError, OverflowError):
        return Unit(source.path, lines=unit.lines, status="parse-error")
    if source.path.lower().endswith((".pyi", ".d.ts", ".d.mts", ".d.cts")):
        for dep in unit.imports:
            dep["typeOnly"] = True
            for item in dep["bindings"]:
                item["typeOnly"] = True
    return unit


def snapshot(sources: dict[str, Source], omitted: Counter, commit=None) -> dict:
    units = {}
    facts = 0
    for path in sorted(sources):
        unit = parse(sources[path])
        facts += len(unit.symbols) + len(unit.imports) + len(unit.sites)
        facts += sum(len(dep["bindings"]) for dep in unit.imports)
        if facts > FACT_LIMIT:
            raise ScanError("Too many syntax facts. Narrow the scan with --include or --exclude.")
        units[path] = unit
    for unit in units.values():
        resolve(unit, units)
    link_calls(units)
    return {
        "commit": commit,
        "files": [u.record(sources[p].size) for p, u in units.items()],
        "omitted": dict(sorted(omitted.items())),
    }


def analyze(root: Path, *, name=None, options: Options | None = None, revisions=None) -> dict:
    options = options or Options()
    root = check_root(Path(root))
    if not (
        1 <= options.max_files <= FILE_LIMIT
        and 1 <= options.max_bytes <= 2048 * 1024
        and 1 <= options.total_bytes <= 128 * 1024 * 1024
    ):
        raise ScanError("Limits must be positive and within the ranges shown in --help.")
    title = name if name is not None else (root.name or "Project")
    if not title.strip() or len(title) > 100 or not title.isprintable():
        raise ScanError("Use --name with a printable project name of 1 to 100 characters.")
    limits = {k: v for k, v in asdict(options).items() if isinstance(v, int)}
    graph = {
        "schema": "codebase-atlas/1",
        "generator": __version__,
        "name": title,
        "limits": limits,
        "base": None,
        "changes": None,
        "otherChanges": None,
        "filtered": bool(options.include or options.exclude),
    }
    if revisions is None:
        files, skipped = walk_project(root, options)
        graph["head"] = snapshot(files, skipped)
    else:
        with isolated_git(root) as read:
            before, old, ignored_old, other_old = read(revisions[0], options)
            after, new, ignored_new, other_new = read(revisions[1], options)
        graph["base"] = snapshot(old, ignored_old, before)
        graph["head"] = snapshot(new, ignored_new, after)
        graph["changes"] = [
            {
                "path": p,
                "status": "added" if p not in old else "deleted" if p not in new else "modified",
            }
            for p in sorted(old.keys() | new.keys())
            if p not in old or p not in new or old[p].identity != new[p].identity
        ]
        graph["otherChanges"] = sum(
            other_old.get(p) != other_new.get(p)
            for p in other_old.keys() | other_new.keys()
            if p not in old and p not in new
        )
    return graph
