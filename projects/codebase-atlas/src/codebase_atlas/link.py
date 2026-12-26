"""Conservative, path-based resolution. No configuration or package lookup."""

import posixpath
import re
from collections import defaultdict

from .model import LANGUAGES, Unit, language

JS_EXTS = tuple(x for x, lang in LANGUAGES.items() if lang != "Python")
PRIVACY = re.compile(r"(?:^(?:[A-Za-z]:|[~/\\]|file:|data:)|://|[?#\x00-\x1f\x7f\\])")
CALLABLE = {"function", "class"}


def _one(candidates):
    found = sorted(set(candidates))
    if len(found) == 1:
        return found[0], "local"
    return None, "ambiguous" if found else "missing"


def _js(unit, dep, files):
    spec = dep["specifier"]
    if not spec.startswith(("./", "../")) and spec not in (".", ".."):
        return None, "unknown" if spec.startswith(("@/", "$", "#")) else "external"
    path = posixpath.normpath(posixpath.join(posixpath.dirname(unit.path), spec))
    if path == ".." or path.startswith("../"):
        return None, "outside"
    if path in files and language(path) in ("TypeScript", "JavaScript"):
        return path, "local"
    stem, ext = posixpath.splitext(path)
    substitution = {
        ".js": (".ts", ".tsx", ".d.ts"),
        ".jsx": (".tsx",),
        ".cjs": (".cts", ".d.cts"),
        ".mjs": (".mts", ".d.mts"),
    }
    if ext in substitution:
        return _one(stem + e for e in substitution[ext] if stem + e in files)
    for base in (path, posixpath.normpath(posixpath.join(path, "index"))):
        options = [base + e for e in (*JS_EXTS, ".d.ts") if base + e in files]
        if options:
            return _one(options)
    return None, "missing"


def _python(unit, dep, files):
    spec = dep["specifier"]
    level = len(spec) - len(spec.lstrip("."))
    parts = spec[level:].split(".") if spec[level:] else []
    if any(not part.isidentifier() for part in parts):
        return None, "unknown"
    if level:
        directory = unit.path.split("/")[:-1]
        root_package = "__init__.py" in files or "__init__.pyi" in files
        if level > len(directory) + int(root_package) or (not parts and not dep["bindings"]):
            return None, "outside"
        bases = ["/".join(directory[: len(directory) - level + 1] + parts)]
    else:
        path = "/".join(parts)
        bases = [path, "src/" + path]

    def targets(stems):
        found = []
        for stem in stems:
            for suffix in ("", "/__init__"):
                py = (stem + suffix + ".py").lstrip("/")
                if py in files:
                    found.append(py)
                elif py + "i" in files:
                    found.append(py + "i")
        return found

    direct = targets(bases)
    if dep["kind"] == "from":
        item = dep["bindings"][0]
        name = item["name"]
        children = targets([posixpath.join(p, name) for p in bases]) if name != "*" else []
        if children:
            if any(
                any(s["name"] == name and s["parent"] is None for s in files[p].symbols)
                for p in direct
            ):
                return None, "ambiguous"
            item["namespace"] = True
            return _one(children)
        # 'from . import missing' in __init__.py does not establish a self-cycle.
        if not parts and unit.path in direct and not any(s["name"] == name for s in unit.symbols):
            return None, "missing"
    if direct:
        return _one(direct)
    return None, "missing" if level else "external"


def resolve(unit: Unit, files: dict[str, Unit]):
    python = language(unit.path) == "Python"
    for dep in unit.imports:
        spec = dep["specifier"]
        if not spec:
            target, status = None, "unknown"
        elif len(spec) > 256 or PRIVACY.search(spec):
            dep["specifier"] = None
            target, status = None, "redacted"
        elif python:
            target, status = _python(unit, dep, files)
        else:
            target, status = _js(unit, dep, files)
        dep.update(target=target, resolution=status)


def link_calls(files: dict[str, Unit]):
    # Index only top-level declarations. Never connect identical names by a
    # project-wide search. A syntax fact about a call is not proof of dispatch.
    locals_by_file = {}
    exports = {}
    for path, unit in files.items():
        local, public = defaultdict(list), defaultdict(list)
        for i, symbol in enumerate(unit.symbols):
            if symbol["parent"] is None and symbol["kind"] in CALLABLE:
                local[symbol["name"]].append(i)
                for name in symbol["exports"]:
                    public[name].append(i)
        locals_by_file[path], exports[path] = local, public
    for path, unit in files.items():
        aliases = defaultdict(list)
        for index, dep in enumerate(unit.imports):
            if dep["kind"] == "re-export" or dep["typeOnly"]:
                continue
            for item in dep["bindings"]:
                if not item["typeOnly"]:
                    aliases[item["local"]].append((dep, item, index))
        for owner, name, line in unit.sites:
            if not name or name.split(".", 1)[0] in unit.shadowed:
                continue
            candidates = []
            if "." not in name:
                candidates.extend((path, x, None) for x in locals_by_file[path].get(name, ()))
            prefix, sep, member = name.rpartition(".")
            key = prefix if sep else name
            matches = aliases.get(key, ())
            if key in unit.shadowed or len(matches) > 1:
                continue
            for dep, item, idx in matches:
                dest = dep["target"]
                if not dest:
                    continue
                namespace = item["name"] == "*" or item.get("namespace")
                if namespace and sep:
                    wanted = member
                elif namespace and dep["kind"] == "require":
                    wanted = "default"
                elif not namespace and not sep:
                    wanted = item["name"]
                else:
                    continue
                candidates.extend((dest, x, idx) for x in exports[dest].get(wanted, ()))
            if len(candidates) != 1:
                continue
            dest, symbol, via = candidates[0]
            unit.calls.append(
                {
                    "confidence": "inferred",
                    "from": owner,
                    "line": line,
                    "name": name,
                    "target": dest,
                    "to": symbol,
                    "via": via,
                }
            )
