"""Console entry point, also used by the reproducible example build."""

import argparse
import os
import sys
from pathlib import Path
from tempfile import NamedTemporaryFile

from . import __version__
from .model import Options, ScanError
from .render import render, serialize
from .scan import analyze


def parser():
    cli = argparse.ArgumentParser(
        prog="codebase-atlas",
        description="Map Python, TypeScript and JavaScript into one offline HTML document.",
    )
    cli.add_argument("--version", action="version", version=__version__)
    commands = cli.add_subparsers(dest="command", required=True)
    for command, desc in (
        ("scan", "Map a local working directory."),
        ("diff", "Compare two Git commits."),
    ):
        sub = commands.add_parser(command, help=desc, description=desc)
        sub.add_argument("project", type=Path, help="directory to analyze")
        if command == "diff":
            sub.add_argument("base", help="earlier commit, e.g. HEAD~1")
            sub.add_argument("head", help="later commit, e.g. HEAD")
        sub.add_argument(
            "-o",
            "--output",
            type=Path,
            default=Path("atlas.html"),
            help="offline .html destination (default atlas.html)",
        )
        sub.add_argument("--json", type=Path, help="also save graph metadata as .json")
        sub.add_argument("--name", help="display name (default directory name)")
        sub.add_argument(
            "--include",
            action="append",
            default=[],
            metavar="GLOB",
            help="case-sensitive relative path glob, repeat for alternatives",
        )
        sub.add_argument(
            "--exclude",
            action="append",
            default=[],
            metavar="GLOB",
            help="exclude matching paths, repeat as needed",
        )
        sub.add_argument(
            "--max-files", type=int, default=3000, help="1–10000 per snapshot (default 3000)"
        )
        sub.add_argument("--max-kib", type=int, default=512, help="1–2048 per file (default 512)")
        sub.add_argument(
            "--total-mib", type=int, default=32, help="1–128 per snapshot (default 32)"
        )
        sub.add_argument(
            "--force", action="store_true", help="replace existing regular output files"
        )
    return cli


def destination(path: Path, ext: str, force: bool, project: Path):
    # A report requested inside the project must not be redirected elsewhere
    # by a checked-in directory link. Explicit outside destinations are fine.
    root = Path(os.path.abspath(project))
    parent = Path(os.path.abspath(path.parent))
    if parent.is_relative_to(root) and not path.parent.resolve().is_relative_to(root.resolve()):
        raise ScanError("Refusing an output directory redirected outside the scanned project.")
    if path.suffix.lower() != ext:
        raise ScanError(f"Expected an {ext} output path.")
    if path.is_symlink() or (path.exists() and not path.is_file()):
        raise ScanError("Output must be a regular file and cannot be a link.")
    if path.exists() and not force:
        raise ScanError("An output file already exists. Choose a new path or use --force.")


def write_output(path, content, force):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(
        "w", encoding="utf-8", newline="\n", dir=path.parent, delete=False
    ) as stream:
        temp = Path(stream.name)
        try:
            stream.write(content)
            stream.close()
            if force:
                os.replace(temp, path)
            else:
                os.link(temp, path)
        finally:
            temp.unlink(missing_ok=True)


def main(argv=None):
    args = parser().parse_args(argv)
    try:
        destination(args.output, ".html", args.force, args.project)
        if args.json:
            destination(args.json, ".json", args.force, args.project)
        revisions = (args.base, args.head) if args.command == "diff" else None
        options = Options(
            tuple(args.include),
            tuple(args.exclude),
            args.max_files,
            args.max_kib * 1024,
            args.total_mib * 1024 * 1024,
        )
        graph = analyze(args.project, name=args.name, options=options, revisions=revisions)
        page = render(graph)
        write_output(args.output, page, args.force)
        if args.json:
            write_output(args.json, serialize(graph) + "\n", args.force)
        records = graph["head"]["files"]
        available = sum(f["status"] == "ok" for f in records)
        pairs = {(f["path"], i["target"]) for f in records for i in f["imports"] if i["target"]}
        print(
            f"{args.output.name} | {available}/{len(records)} files parsed | {len(pairs)} local dependencies"
        )
        if revisions:
            print(f"{len(graph['changes'])} mapped changes | {graph['otherChanges']} other changes")
        if not records:
            print("No matching source files in the current snapshot.", file=sys.stderr)
        elif available < len(records):
            print("Some files lack syntax facts. See Coverage in the atlas.", file=sys.stderr)
        return 0
    except ScanError as exc:
        print(f"codebase-atlas: {exc}", file=sys.stderr)
    except OSError as exc:
        print(f"codebase-atlas: {exc.strerror or 'I/O error'}", file=sys.stderr)
    return 2
