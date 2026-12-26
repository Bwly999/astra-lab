"""Build one self-contained file with only the Python standard library."""

import argparse
from base64 import b64encode
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
SRC = ROOT / "src"
CORE = "math physics levels game workshop camera models mesh cached"
MODULES = CORE + " gl icons sound effects input app"
OUTPUT = ROOT / "dist" / "万物拆迁.html"
IMPORT = re.compile(r"""^import\s+\{[^}]+\}\s+from\s+['"]\./([a-z]+)\.mjs['"];""", re.M)


def bundle(names=MODULES):
    """Join explicit named imports in dependency order into one classic script."""
    sources = []
    seen = set()
    for name in names.split():
        script = (SRC / (name + ".mjs")).read_text(encoding="utf8")
        for dep in IMPORT.findall(script):
            if dep not in seen:
                raise ValueError(f"{name} needs {dep} earlier in the module list")
        script = IMPORT.sub("", script)
        script = re.sub(r"^export (?=class |function |const )", "", script, flags=re.M)
        if re.search(r"^(?:import|export)\s", script, re.M):
            raise ValueError(f"Unsupported module syntax in {name}.mjs")
        seen.add(name)
        sources.append(script)
    return "\n".join(sources)


def data(name, mime="image/webp"):
    return f"data:{mime};base64," + b64encode((ASSETS / name).read_bytes()).decode("ascii")


def build(path=OUTPUT, test=False):
    src = (SRC / "index.html").read_text(encoding="utf8")
    css = (SRC / "style.css").read_text(encoding="utf8")
    logo = (ASSETS / "logo.svg").read_text(encoding="utf8")
    js = bundle()
    if test:
        js += "\nwindow.__lab = app;\n"
    license_text = (ROOT / "LICENSE").read_text(encoding="utf8")
    license_text += "\nEmbedded font only, licensed separately under SIL OFL 1.1\n"
    license_text += (ROOT / "licenses" / "OFL-1.1.txt").read_text(encoding="utf8")
    # Game strings are single-line. Whitespace at the start of shader lines
    # has no semantic role. Keep line breaks for comments and GLSL directives.
    js = "\n".join(line.strip() for line in js.splitlines() if line.strip())
    css = "\n".join(line.strip() for line in css.splitlines() if line.strip())
    js = "/*\n" + license_text + '*/\n(()=>{\n"use strict";\n' + js + "\n})();"
    if "</script" in js.lower():
        raise ValueError("Script contains an HTML closing tag")
    for key, content in [("/*@styles*/", css), ("<!--@logo-->", logo), ("/*@game*/", js)]:
        if src.count(key) != 1:
            raise ValueError("Unexpected template marker " + key)
        src = src.replace(key, content)
    replacements = {n: data(n + ".webp") for n in ("duck", "bay", "balloon", "thumbs")}
    replacements["caption"] = data("toy-bay-sc.woff2", "font/woff2")
    for name, uri in replacements.items():
        key = "{{" + name + "}}"
        if src.count(key) != 1:
            raise ValueError("Unexpected resource marker " + key)
        src = src.replace(key, uri)
    src = "\n".join(line.rstrip() for line in src.splitlines()) + "\n"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(src.encode("utf8"))
    print(path, path.stat().st_size, "bytes")
    return src


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=OUTPUT)
    args = parser.parse_args()
    build(args.out)
