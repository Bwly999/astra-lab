"""Read two real commits through Git plumbing with an isolated control directory."""

import os
import re
import shutil
import subprocess
from collections import Counter
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Timer

from .inputs import _link, check_count, plain_read, within_budget
from .model import TREE_LIMIT, Options, ScanError, Source, safe_path

SHA = re.compile(r"[a-fA-F0-9]{40}")
REF = re.compile(r"[a-zA-Z0-9_][a-zA-Z0-9_./-]*")
REVISION = re.compile(r"([a-zA-Z0-9_][a-zA-Z0-9_./-]*)((?:[~^][0-9]{0,6})*)")


def _check_objects(root):
    gd = root / ".git"
    store = gd / "objects"
    if _link(gd.lstat()) or not gd.is_dir() or _link(store.lstat()) or not store.is_dir():
        raise ScanError("Diff requires an ordinary checkout with a local .git directory.")
    # No commondir, external alternates, links to other stores, or remote fetches.
    for rel in (
        "commondir",
        "objects/info",
        "objects/info/alternates",
        "objects/info/http-alternates",
    ):
        path = gd / rel
        try:
            info = path.lstat()
        except FileNotFoundError:
            continue
        if _link(info) or rel != "objects/info":
            raise ScanError("Linked or shared Git object stores are unsupported.")
    pending = [store]
    entries = 0
    while pending:
        with os.scandir(pending.pop()) as children:
            for e in children:
                entries += 1
                if entries > 1_000_000:
                    raise ScanError("Too many loose object store entries to inspect safely.")
                if _link(e.stat(follow_symlinks=False)):
                    raise ScanError("Refusing a link inside the Git object store.")
                if e.is_dir(follow_symlinks=False):
                    pending.append(e.path)
                elif not e.is_file(follow_symlinks=False):
                    raise ScanError("Refusing a special file inside the Git object store.")
    return store


def _read_ref(root, name, depth=0):
    if depth > 4 or not safe_path(name) or not REF.fullmatch(name):
        raise ScanError("Unsupported or invalid Git reference.")
    try:
        value = plain_read(root, ".git/" + name, 4096).decode("ascii").strip()
    except FileNotFoundError:
        return None
    if value.startswith("ref: refs/"):
        return _read_ref(root, value[5:], depth + 1)
    if not SHA.fullmatch(value):
        raise ScanError("Invalid ref. Use a local SHA-1 Git repository.")
    return value


def _packed(root):
    try:
        data = plain_read(root, ".git/packed-refs", 16 * 1024 * 1024)
    except FileNotFoundError:
        return {}
    result = {}
    for line in data.splitlines():
        digest, _, ref = line.decode("utf-8", "replace").partition(" ")
        if SHA.fullmatch(digest) and ref.startswith("refs/"):
            result[ref] = digest
    return result


def _resolve(root, rev, packed):
    match = REVISION.fullmatch(rev)
    if not match or len(rev) > 512 or not safe_path(match[1]) or ".." in rev:
        raise ScanError("Use a commit ID, HEAD, branch or tag, optionally followed by ~N or ^N.")
    name, suffix = match.groups()
    if re.fullmatch(r"[a-fA-F0-9]{4,40}", name):
        return name + suffix
    if name == "HEAD":
        head = plain_read(root, ".git/HEAD", 4096).decode("ascii").strip()
        if head.startswith("ref: refs/"):
            name = head[5:]
        else:
            if not SHA.fullmatch(head):
                raise ScanError("Cannot resolve HEAD in a local SHA-1 repository.")
            return head + suffix
    candidates = (
        [name]
        if name.startswith("refs/")
        else [
            "refs/heads/" + name,
            "refs/tags/" + name,
            "refs/remotes/" + name,
        ]
    )
    results = [(_read_ref(root, n) or packed.get(n)) for n in candidates]
    found = {x for x in results if x}
    if len(found) != 1:
        raise ScanError("Unknown or ambiguous Git reference. Try a full commit ID.")
    return found.pop() + suffix


def _tree(executable, tmp, env, oid):
    # Avoid buffering unbounded output before the tree entry guard can run.
    limit = 48 * 1024 * 1024
    command = [executable, "--no-pager", "ls-tree", "-r", "-z", "-l", oid]
    with subprocess.Popen(
        command,
        cwd=tmp,
        env=env,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
    ) as process:
        timer = Timer(60, process.kill)
        timer.start()
        try:
            data = process.stdout.read(limit + 1)
            if len(data) > limit:
                process.kill()
                raise ScanError("Git tree listing exceeds 48 MiB.")
            if process.wait():
                raise ScanError("Could not list the complete local Git tree.")
            return data
        finally:
            timer.cancel()


@contextmanager
def isolated_git(root: Path):
    """Use only the target's objects and validated refs, never its config, hooks or index."""
    executable = shutil.which("git")
    if not executable:
        raise ScanError("Git is required for diff.")
    executable = Path(executable).resolve()
    if executable.is_relative_to(root):
        raise ScanError("Use a trusted Git executable outside the scanned project.")
    try:
        store = _check_objects(root)
        packed = _packed(root)
        with TemporaryDirectory(prefix="atlas-git-") as tmp:
            control = Path(tmp)
            (control / "HEAD").write_text("ref: refs/heads/main\n", encoding="ascii")
            (control / "refs").mkdir()
            (control / "objects").mkdir()
            env = {
                "GIT_DIR": tmp,
                "GIT_OBJECT_DIRECTORY": str(store),
                "GIT_CONFIG_NOSYSTEM": "1",
                "GIT_CONFIG_GLOBAL": os.devnull,
                "GIT_NO_LAZY_FETCH": "1",
                "GIT_NO_REPLACE_OBJECTS": "1",
                "GIT_ALLOW_PROTOCOL": "",
                "GIT_TERMINAL_PROMPT": "0",
                "GIT_OPTIONAL_LOCKS": "0",
                "LC_ALL": "C",
            }
            if os.name == "nt":
                env["SystemRoot"] = os.environ.get("SystemRoot", r"C:\Windows")

            def run(*args, data=b""):
                proc = subprocess.run(
                    [executable, "--no-pager", *args],
                    cwd=tmp,
                    env=env,
                    input=data,
                    capture_output=True,
                    timeout=60,
                    check=False,
                )
                if proc.returncode:
                    raise ScanError("Git object read failed. Check commit IDs and local history.")
                return proc.stdout

            def snapshot(rev: str, options: Options):
                ref = _resolve(root, rev, packed)
                commit = run("rev-parse", "--verify", "--end-of-options", ref + "^{commit}")
                oid = commit.decode("ascii").strip()
                if not SHA.fullmatch(oid):
                    raise ScanError("Cannot resolve commit in a local SHA-1 repository.")
                tree = _tree(executable, tmp, env, oid)
                files, omitted, other = _entries(tree, options)
                selected = list(within_budget(files, options))
                if selected:
                    data = b"".join(f"{s.identity.split(':')[1]}\n".encode() for s in selected)
                    _unpack(run("cat-file", "--batch", data=data), selected)
                return oid, files, omitted, other

            yield snapshot
    except (OSError, ValueError, subprocess.TimeoutExpired) as exc:
        raise ScanError(
            "Cannot read Git history. Use a regular complete local SHA-1 checkout."
        ) from exc


def _entries(tree, options):
    omitted = Counter()
    files, other = {}, {}
    for i, row in enumerate(tree.split(b"\0")):
        if not row:
            continue
        if i >= TREE_LIMIT:
            raise ScanError("Git tree exceeds the entry limit.")
        meta, _, raw_path = row.partition(b"\t")
        mode, kind, sha, size = meta.decode("ascii").split()
        path = raw_path.decode("utf-8", "surrogateescape")
        identity = mode + ":" + sha
        if kind != "blob" or mode not in ("100644", "100755"):
            omitted["symlinks" if mode == "120000" else "special"] += 1
            other[path] = identity
        elif reason := options.classify(path):
            omitted[reason] += 1
            other[path] = identity
        else:
            files[path] = Source(path, int(size), None, identity=identity)
            check_count(len(files), options)
    return files, omitted, other


def _unpack(raw, selected):
    offset = 0
    for source in selected:
        end = raw.find(b"\n", offset)
        digest = source.identity.split(":")[1]
        if end < 0 or raw[offset:end] != f"{digest} blob {source.size}".encode():
            raise ScanError("Missing or inconsistent Git object.")
        offset = end + 1
        source.data = raw[offset : offset + source.size]
        offset += source.size + 1
        if len(source.data) != source.size or raw[offset - 1 : offset] != b"\n":
            raise ScanError("Incomplete Git object.")
