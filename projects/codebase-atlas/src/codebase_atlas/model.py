"""Internal parser records. Raw call sites are discarded after linking."""

import re
from dataclasses import dataclass, field
from fnmatch import fnmatchcase
from pathlib import PurePosixPath

LANGUAGES = {
    ".py": "Python",
    ".pyi": "Python",
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".cts": "TypeScript",
    ".mts": "TypeScript",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".mjs": "JavaScript",
    ".cjs": "JavaScript",
}
IGNORED = frozenset(
    {
        "__pycache__",
        "node_modules",
        "bower_components",
        "vendor",
        "venv",
        "target",
        "coverage",
        "build",
        "dist",
        "out",
        "site-packages",
    }
)
# Hard bounds also apply when a caller supplies unusual CLI limits.
TREE_LIMIT = 200_000
FILE_LIMIT = 10_000
SYNTAX_LIMIT = 80_000
FACT_LIMIT = 120_000
SAFE_PATH = re.compile(r"^[^\x00-\x1f\x7f\\\ud800-\udfff\u202a-\u202e\u2066-\u2069]+$")


class ScanError(Exception):
    """A recoverable error with a user-facing description."""


@dataclass(frozen=True)
class Options:
    include: tuple[str, ...] = ()
    exclude: tuple[str, ...] = ()
    max_files: int = 3000
    max_bytes: int = 512 * 1024
    total_bytes: int = 32 * 1024 * 1024

    def classify(self, path: str) -> str | None:
        """Return an omission category or None for a selected source file."""
        if not safe_path(path):
            return "invalidPath"
        if any(ignored(name) for name in path.split("/")):
            return "ignored"
        if not language(path):
            return "unsupported"
        if self.include and not any(matches(path, x) for x in self.include):
            return "filtered"
        if any(matches(path, x) for x in self.exclude):
            return "filtered"
        return None


def matches(path: str, pattern: str) -> bool:
    return fnmatchcase(path, pattern) or (
        pattern.startswith("**/") and fnmatchcase(path, pattern[3:])
    )


def safe_path(path: str) -> bool:
    return bool(
        len(path) <= 1024
        and SAFE_PATH.fullmatch(path)
        and all(p not in ("", ".", "..") for p in path.split("/"))
    )


def ignored(name: str) -> bool:
    return name.startswith(".") or name in IGNORED


def language(path: str) -> str | None:
    return LANGUAGES.get(PurePosixPath(path).suffix.lower())


@dataclass
class Source:
    path: str
    size: int | None
    data: bytes | None
    status: str = "ok"
    identity: str = ""  # Used only for detecting changes, never serialized.


@dataclass
class Unit:
    path: str
    lines: int | None = None
    symbols: list[dict] = field(default_factory=list)
    imports: list[dict] = field(default_factory=list)
    sites: list[tuple] = field(default_factory=list)
    aliases: list[tuple[str, str]] = field(default_factory=list)
    calls: list[dict] = field(default_factory=list)
    # Candidate name shadowing intentionally reduces inferred coverage.
    shadowed: set[str] = field(default_factory=set)
    status: str = "ok"

    def define(self, name, kind, start, end, parent=None, exports=None):
        ordinal = len(self.symbols)
        self.symbols.append(
            {
                "name": name,
                "kind": kind,
                "line": start,
                "end": end,
                "parent": parent,
                "exports": exports or [],
            }
        )
        return ordinal

    def dependency(self, specifier, kind, line, bindings=(), types=False):
        self.imports.append(
            {
                "specifier": specifier,
                "kind": kind,
                "line": line,
                "bindings": list(bindings),
                "typeOnly": bool(types),
            }
        )

    def record(self, size: int | None) -> dict:
        return {
            "path": self.path,
            "module": str(PurePosixPath(self.path).parent),
            "language": language(self.path),
            "lines": self.lines,
            "bytes": size,
            "status": self.status,
            "symbols": self.symbols,
            "imports": self.imports,
            "calls": self.calls,
            "unlinkedCalls": len(self.sites) - len(self.calls) if self.status == "ok" else None,
        }


def binding(name, local, types=False):
    return {"name": name, "local": local, "typeOnly": bool(types)}
