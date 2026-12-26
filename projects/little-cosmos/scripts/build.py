"""Assemble a standalone HTML file. Build requirements: Python >= 3.10 only."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
MODS = ("dynamics", "scenes", "challenges", "forecast", "camera", "game", "atlas", "sky",
        "icons", "panels", "sound", "input", "app")
HTML = ROOT / "dist" / "Cosmic-Creator.html"


def text(path):
    return (ROOT / path).read_text(encoding="utf-8").strip()


def module(name):
    # The source uses named, one-line ES imports, no renames or default exports.
    src = text(f"src/{name}.mjs")
    src = re.sub(r"^import \{[^\n]+\} from '\./\w+\.mjs';\n?", "", src, flags=re.M)
    src = re.sub(r"^export (?=(?:class|function|const) )", "", src, flags=re.M)
    if re.search(r"^(?:export|import) ", src, re.M) or "</script" in src.lower():
        raise ValueError(f"Unsupported module syntax in {name}")
    return "// " + name + "\n" + src


def build():
    parts = {
        "JS": "\n\n".join(map(module, MODS)),
        "CSS": text("src/base.css") + "\n" + text("src/style.css"),
        "LICENSE": text("LICENSE"),
        "NEBULA": b64encode((ROOT / "art/nebula.webp").read_bytes()).decode("ascii"),
        "NUCLEUS": b64encode((ROOT / "art/comet.webp").read_bytes()).decode("ascii"),
    }
    source = text("src/shell.html")
    for key, val in parts.items():
        mark = "{{" + key + "}}"
        if source.count(mark) != 1:
            raise ValueError("Missing/duplicate template field " + key)
        source = source.replace(mark, val)
    if re.search(r"\{\{[A-Z]+\}\}|https?://|(?:src|href)=['\"](?!data:)", source):
        raise ValueError("Unexpected template field or external URL")
    return (source + "\n").encode("utf-8")


if __name__ == "__main__":
    payload = build()
    HTML.parent.mkdir(exist_ok=True)
    HTML.write_bytes(payload)
    print(f"{HTML.name}   {len(payload):,} bytes   sha256 {sha256(payload).hexdigest()}")
