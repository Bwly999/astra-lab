"""Build the self-written example and two deterministic, local Git revisions."""

import argparse
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SAMPLE = ROOT / "examples" / "tidepool"


def history(repo: Path):
    """Create only a new fixture checkout. Never reuse a user's Git metadata."""
    if repo.exists():
        raise ValueError("The fixture directory must be new.")
    shutil.copytree(SAMPLE, repo, ignore=shutil.ignore_patterns("__pycache__"))
    env = {
        "PATH": os.environ["PATH"],
        "GIT_AUTHOR_NAME": "Tidepool fixture",
        "GIT_COMMITTER_NAME": "Tidepool fixture",
        "GIT_AUTHOR_EMAIL": "fixture@example.invalid",
        "GIT_COMMITTER_EMAIL": "fixture@example.invalid",
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_CONFIG_GLOBAL": os.devnull,
        "GIT_DEFAULT_HASH": "sha1",
        "GIT_TERMINAL_PROMPT": "0",
    }
    if os.name == "nt":
        env["SystemRoot"] = os.environ["SystemRoot"]

    def git(*args):
        return subprocess.check_output(
            ["git", "-c", "core.autocrlf=false", "-c", "core.filemode=false", *args],
            cwd=repo,
            env=env,
            text=True,
        ).strip()

    def commit(day, message):
        date = f"2025-01-{day:02d}T12:00:00+00:00"
        env.update(GIT_AUTHOR_DATE=date, GIT_COMMITTER_DATE=date)
        git("add", "--all")
        git("commit", "-qm", message)
        return git("rev-parse", "HEAD")

    def write(path, value):
        (repo / path).write_text(value, encoding="utf-8", newline="\n")

    def replace(path, a, b):
        text = (repo / path).read_text(encoding="utf-8")
        assert a in text
        write(path, text.replace(a, b))

    git("init", "-q", "-b", "main", "--template=")
    (repo / "engine/adjust.ts").rename(repo / "engine/legacy.ts")
    write("engine/legacy.ts", "export const correction = (wind: number) => wind / 200;\n")
    replace("engine/forecast.ts", "./adjust", "./legacy")
    replace(
        "shared/units.ts",
        "Math.round(centimeters * 10) / (10 * CM_PER_METER)",
        "centimeters / CM_PER_METER",
    )
    replace("model/checks.py", "<= 120", "<= 95")
    replace(
        "app/chart.tsx",
        'import { formatHeight } from "./format";',
        'import { meters } from "../shared/units";',
    )
    replace("app/chart.tsx", "formatHeight(point.height)", "meters(point.height * 100)")
    before = commit(1, "Map coastal readings")
    (repo / "engine/legacy.ts").unlink()
    shutil.copytree(SAMPLE, repo, dirs_exist_ok=True, ignore=shutil.ignore_patterns("__pycache__"))
    after = commit(2, "Rework wind adjustment and format projected heights")
    return before, after


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--keep", type=Path, help="also keep a new two-commit checkout at this path"
    )
    parser.add_argument("--output", type=Path, default=ROOT / "examples" / "tidepool.atlas.html")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        repo = args.keep or Path(temp) / "tidepool"
        before, after = history(repo)
        print(f"Tidepool {before[:8]} → {after[:8]}", flush=True)
        subprocess.run(
            [
                "codebase-atlas",
                "diff",
                str(repo),
                before,
                after,
                "--name",
                "Tidepool",
                "--output",
                str(args.output),
                "--json",
                str(args.output.with_suffix(".json")),
                "--force",
            ],
            check=True,
        )


if __name__ == "__main__":
    main()
