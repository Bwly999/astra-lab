"""Read just a bounded manifest and the known HTML entries from an input tree."""

from __future__ import annotations

import json
import os
import stat
from pathlib import Path

from .suite import MAX_BYTES, ROOT, load, nonempty, parse, read, require, select, sha

EXAMPLES = ROOT / "examples" if (ROOT / "examples").is_dir() else ROOT.parent / "examples"


def safe_read(base: Path, parts: tuple[str, ...], maximum=MAX_BYTES) -> bytes:
    """Use path components from the suite, never from participant-controlled JSON.

    Open relative to a pinned directory on POSIX. On other platforms require a
    stationary input tree and reject links and junctions in every component.
    """
    require(
        parts and all(p not in ("", ".", "..") and "/" not in p and "\\" not in p for p in parts),
        "Invalid file component",
    )
    if os.open in os.supports_dir_fd and hasattr(os, "O_NOFOLLOW"):
        flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
        folder = os.open(base, flags | os.O_DIRECTORY)
        try:
            for part in parts[:-1]:
                new = os.open(part, flags | os.O_DIRECTORY, dir_fd=folder)
                os.close(folder)
                folder = new
            fd = os.open(parts[-1], flags, dir_fd=folder)
        finally:
            os.close(folder)
        f = os.fdopen(fd, "rb")
    else:
        target = base
        for piece in ("", *parts):
            target = target / piece
            require(
                not target.is_symlink() and not getattr(target, "is_junction", lambda: False)(),
                "Links are not accepted",
            )
        require(target.is_file(), "Expected a regular file")
        f = target.open("rb")
    with f:
        info = os.fstat(f.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1, "A regular file with one link is required")
        data = f.read(maximum + 1)
    require(0 < len(data) <= maximum, "File is empty or too large")
    return data


def prepare(dest, names, digest):
    dest.mkdir(parents=True, exist_ok=False)
    meta = {
        "schema": 1,
        "suite_sha256": digest,
        "tasks": list(names),
        "kind": "submission",
        "label": "Unattributed submission",
        "revision": "unspecified",
        "tools": "unspecified",
        "budget": "unspecified",
        "seed": None,
        "attempt": 1,
    }
    write_json(dest / "run.json", meta)
    for name in names:
        (dest / name).mkdir()
        (dest / name / "prompt.md").write_text(load(name).brief(), encoding="utf-8")


def metadata(base, digest):
    return validate_metadata(parse(safe_read(base, ("run.json",), 8192)), digest)


def validate_metadata(meta, digest):
    """Apply the same provenance requirements on ingestion and report audit."""
    require(
        isinstance(meta, dict)
        and set(meta)
        == {
            "schema",
            "suite_sha256",
            "tasks",
            "kind",
            "label",
            "revision",
            "tools",
            "budget",
            "seed",
            "attempt",
        },
        "Use the run.json from prepare and do not add fields",
    )
    require(type(meta["schema"]) is int and meta["schema"] == 1, "Unexpected run schema")
    require(meta["suite_sha256"] == digest, "This run targets a different release")
    require(meta["kind"] in ("model", "human", "submission"), "Unknown run kind")
    require(
        isinstance(meta["tasks"], list) and meta["tasks"] and all(map(nonempty, meta["tasks"])),
        "List the requested tasks",
    )
    meta["tasks"] = list(select(meta["tasks"]))
    for field in ("label", "revision", "tools", "budget"):
        value = meta[field]
        require(nonempty(value) and value.isprintable() and len(value) <= 180, f"Check run field {field}")
        if meta["kind"] == "model":
            require(
                value not in ("unspecified", "Unattributed submission"),
                "Describe the model and run conditions",
            )
    require(meta["seed"] is None or type(meta["seed"]) is int, "Seed must be an integer or null")
    require(type(meta["attempt"]) is int and meta["attempt"] > 0, "Attempt must be a positive integer")
    return meta


def entry(base, name):
    try:
        raw = safe_read(base, (name, "index.html"))
        source = raw.decode("utf-8")
        require("\x00" not in source and source.strip(), "Empty or invalid document")
        return source, None
    except FileNotFoundError:
        return None, "missing"
    except (ValueError, OSError):
        return None, "invalid"


def references(names):
    sources = {}
    controls = {}
    hashes = read(EXAMPLES / "sha256.json")
    for name in names:
        html = safe_read(EXAMPLES, ("reference", name, "index.html"))
        recipe = safe_read(EXAMPLES, ("controls", name + ".json"))
        expected = {"source": sha(html), "control": sha(recipe)}
        require(expected == hashes[name], f"Changed example or control in {name}")
        source = html.decode()
        op = parse(recipe)
        validate_control(name, op, source)
        sources[name] = source
        controls[name] = op
    return sources, controls


def validate_control(name, op, source):
    require(set(op) == {"kind", "name", "reason", "find", "replace", "fails"}, "Invalid control fields")
    require(op["kind"] in ("incomplete", "corrupt", "deceptive"), "Unknown control kind")
    require(
        nonempty(op["find"]) and source.count(op["find"]) == 1 and op["find"] != op["replace"],
        f"Ambiguous mutation in {name}",
    )
    require(op["fails"] and set(op["fails"]) <= set(load(name).checks), f"Unknown mutation target in {name}")


def mutate(source, control):
    return source.replace(control["find"], control["replace"], 1)


def json_text(obj):
    return json.dumps(obj, indent=2, ensure_ascii=False, allow_nan=False) + "\n"


def write_json(path, obj):
    path.write_bytes(json_text(obj).encode("utf-8"))
