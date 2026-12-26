"""Pack the original artwork and game modules into a single, offline HTML."""

import argparse
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
ASSETS = ROOT / "assets"
MODULES = ("geometry", "simulation", "scene", "sound", "panels", "input", "app")
IMPORT = re.compile(r"""^import\s*\{([^}]+)\}\s+from\s+['"]\./(\w+)\.mjs['"];?[ \t]*$""", re.M)


def read(path):
    return path.read_text(encoding="utf-8")


def icon(match):
    key = match[1]
    return f'<svg class="ic {key}" aria-hidden="true"><use href="#i-{key}"/></svg>'


def compile_modules():
    """For this game's small named-export modules, share one private scope.

    No eval, browser import resolution or external build dependencies are
    involved. A module with a new import syntax should fail the build.
    """
    files = []
    known = {}
    for name in MODULES:
        source = read(SRC / (name + ".mjs"))
        for imports, module in IMPORT.findall(source):
            if module not in known:
                raise ValueError(f"{module} must be compiled before {name}")
            for item in imports.split(","):
                if item.strip() and not re.search(r"\b" + re.escape(item.strip()) + r"\b", known[module]):
                    raise ValueError(f"Unknown name {item.strip()} from {module}")
        source = IMPORT.sub("", source).lstrip()
        source = re.sub(r"^export ", "", source, flags=re.M)
        if re.search(r"^(import|export)\b", source, re.M) or "</script" in source.lower():
            raise ValueError(f"Unsupported module syntax in {name}")
        known[name] = source
        files.append(f"// --- {name}.mjs ---\n{source}")
    return "\n".join(files)


def build(out, assets=ASSETS):
    levels = json.loads(read(SRC / "levels.json"))
    atlas = {k: json.loads(read(assets / (k + ".json"))) for k in ("cat", "tao", "toys")}
    names = [*atlas, "cover0", "cover1"] + [f"room{i}" for i in range(len(levels))]
    img = {}
    for name in names:
        raw = (assets / (name + ".webp")).read_bytes()
        if (
            raw[:4] != b"RIFF"
            or raw[8:12] != b"WEBP"
            or int.from_bytes(raw[4:8], "little") + 8 != len(raw)
        ):
            raise ValueError(f"Invalid background {name}")
        img[name] = "data:image/webp;base64," + base64.b64encode(raw).decode("ascii")
    content = re.sub(r"@icon\((\w+)\)", icon, read(SRC / "index.html"))
    content = content.replace(
        "@favicon", base64.b64encode(read(SRC / "favicon.svg").encode()).decode("ascii")
    )
    for mark, path in [("SYMBOLS", "icons.svg"), ("TITLE", "title.svg")]:
        content = content.replace(f"<!-- {mark} -->", read(SRC / path))
    content = content.replace("<!-- LICENSE -->", "<!--\n" + read(ROOT / "LICENSE") + "-->")
    content = content.replace("/* STYLES */", read(SRC / "style.css"))
    bundle = json.dumps(
        dict(levels=levels, atlas=atlas, img=img), ensure_ascii=False, separators=(",", ":")
    )
    content = content.replace("/* DATA */", "const BUNDLE=" + bundle.replace("<", r"\u003c") + ";")
    content = content.replace("/* GAME */", compile_modules())
    if re.search(r"""(?:src|href)\s*=\s*["'](?:https?:|//)""", content, re.I):
        raise ValueError("External resource in offline build")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(content.replace("\r\n", "\n").encode("utf-8"))
    print(f"{out} ({out.stat().st_size:,} bytes)")
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("-o", "--output", type=Path, default=ROOT / "dist" / "猫猫大盗.html")
    parser.add_argument(
        "--assets", type=Path, default=ASSETS, help="Directory of exported WebP and JSON files"
    )
    args = parser.parse_args()
    build(args.output, args.assets)
