"""Reproducible mixed-language chains. Timings include process startup and both outputs."""

import argparse
import json
import subprocess
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory
from time import perf_counter


def make_project(root: Path, count: int, body_lines: int = 0):
    for index in range(count):
        lang = ["ts", "py", "js"][index % 3]
        directory = root / f"group_{index // 25:03d}"
        directory.mkdir(parents=True, exist_ok=True)
        path = directory / f"unit_{index:04d}.{lang}"
        parent = f"group_{(index - 3) // 25:03d}"
        name = f"unit_{index - 3:04d}"
        body = "previous(x) + 1" if index >= 3 else "x + 1"
        if lang == "py":
            dep = f"from {parent}.{name} import compute as previous\n" if index >= 3 else ""
            text = dep + f"\ndef compute(x: int) -> int:\n    return {body}\n"
        else:
            dep = (
                f'import {{compute as previous}} from "../{parent}/{name}.{lang}";\n'
                if index >= 3
                else ""
            )
            arg = "x: number" if lang == "ts" else "x"
            text = dep + f"\nexport function compute({arg}) {{\n  return {body};\n}}\n"
        if body_lines:
            indent = "    " if lang == "py" else "  "
            end = "" if lang == "py" else ";"
            block = "".join(f"{indent}x = (x + {i}) % 97{end}\n" for i in range(body_lines))
            text = text.replace(indent + "return ", block + indent + "return ")
        path.write_text(text, encoding="utf-8", newline="\n")


def measure(count, repeat, keep=None, body_lines=0):
    with TemporaryDirectory() as tmp:
        work = Path(tmp)
        root = work / "chains"
        make_project(root, count, body_lines)
        html, metadata = work / "atlas.html", work / "atlas.json"
        times = []
        for _ in range(repeat):
            start = perf_counter()
            subprocess.run(
                [
                    "codebase-atlas",
                    "scan",
                    str(root),
                    "--force",
                    "--json",
                    str(metadata),
                    "-o",
                    str(html),
                    "--max-files",
                    str(count),
                ],
                check=True,
                capture_output=True,
            )
            times.append(perf_counter() - start)
        files = json.loads(metadata.read_text(encoding="utf-8"))["head"]["files"]
        assert len(files) == count
        assert sum(len(f["calls"]) for f in files) == max(0, count - 3)
        assert sum(bool(i["target"]) for f in files for i in f["imports"]) == max(0, count - 3)
        assert all(f["status"] == "ok" for f in files)
        print(
            f"{count:5d} files | {median(times):.3f} s median of {repeat} | "
            f"{sum(f['bytes'] for f in files) / 1024:.1f} KiB inputs | "
            f"{html.stat().st_size / 1024:.1f} KiB HTML",
            flush=True,
        )
        if keep is not None:
            keep.mkdir(parents=True, exist_ok=True)
            with (keep / f"chains-{count}.html").open("xb") as dst:
                dst.write(html.read_bytes())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sizes", nargs="+", type=int, default=[100, 1000, 3000])
    parser.add_argument("--repeat", type=int, default=3)
    parser.add_argument(
        "--body-lines",
        type=int,
        choices=range(201),
        metavar="N",
        default=0,
        help="extra arithmetic statements per file, 0–200",
    )
    parser.add_argument("--keep", type=Path, help="optional directory for generated maps")
    args = parser.parse_args()
    if not 1 <= args.repeat <= 10 or not all(1 <= n <= 10000 for n in args.sizes):
        parser.error("Use 1–10 repeats and 1–10,000 files.")
    for n in args.sizes:
        measure(n, args.repeat, args.keep, args.body_lines)
