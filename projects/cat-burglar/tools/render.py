"""Rebuild the original WebP atlases, interiors and covers from Blender scripts.

The game build uses the checked-in artwork by default and never needs Blender.
This optional command writes to build/art, leaving the released artwork alone.
"""

import argparse
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "art"
ACTORS = {"cat": (20, 142), "tao": (16, 134), "toys": (20, 166)}
PRODUCTS = [*ACTORS, *(f"room{n}" for n in range(6)), "cover0", "cover1"]


def render_command(key, frames, blender, threads):
    common = [blender, "-b", "-t", str(threads), "--factory-startup", "--python-exit-code", "1", "-P"]
    if key in ACTORS:
        samples, scale = ACTORS[key]
        return common + [ART / "actors.py", "--", key, frames, str(samples), str(scale)]
    script = ART / ("rooms.py" if key.startswith("room") else "cover.py")
    resolution = ["126", "56"] if key.startswith("room") else ["1970", "92"]
    return common + [script, "--", key[-1], frames / (key + ".png"), *resolution]


def render(opts):
    # Avoid a long, expensive render when the separate postprocessing
    # environment lacks its libraries.
    subprocess.run([sys.executable, "-c", "import PIL, numpy, oidn"], check=True)
    frames = opts.frames.resolve()
    output = opts.output.resolve()
    frames.mkdir(parents=True, exist_ok=True)
    blender = shutil.which(opts.blender)
    if not opts.pack_only and not blender:
        raise SystemExit("Blender missing. Install Blender or pass --blender /path/to/blender")
    for key in opts.only or PRODUCTS:
        print("Rendering" if not opts.pack_only else "Repacking", key, flush=True)
        if not opts.pack_only:
            cmd = render_command(key, frames, blender, opts.threads)
            log = frames / (key + ".log")
            with log.open("wb") as stream:
                result = subprocess.run(cmd, cwd=ROOT, stdout=stream, stderr=subprocess.STDOUT)
            if result.returncode:
                raise SystemExit(f"Blender failed for {key}. See {log}")
        post = ART / ("pack.py" if key in ACTORS else "export.py")
        subprocess.run([sys.executable, post, frames, output, key], cwd=ROOT, check=True)
        print(output / (key + ".webp"), flush=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--blender", default="blender")
    p.add_argument("--threads", type=int, default=4)
    p.add_argument("--output", type=Path, default=ROOT / "build" / "art")
    p.add_argument("--frames", type=Path, default=ROOT / "build" / "frames")
    p.add_argument("--only", nargs="+", choices=PRODUCTS)
    p.add_argument(
        "--pack-only", action="store_true", help="Skip Blender and reuse raw PNGs from --frames"
    )
    render(p.parse_args())
