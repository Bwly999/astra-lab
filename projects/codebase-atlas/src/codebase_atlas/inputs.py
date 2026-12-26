"""Bounded filesystem input. Never import, build or execute project code."""

import os
import stat
from collections import Counter
from contextlib import ExitStack, contextmanager
from pathlib import Path

from .model import TREE_LIMIT, Options, ScanError, Source, ignored, safe_path


def _link(st):
    return stat.S_ISLNK(st.st_mode) or (
        getattr(st, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
    )


def check_root(path: Path) -> Path:
    try:
        if _link(path.lstat()) or not path.is_dir():
            raise ScanError("Choose a real project directory, not a link or file.")
        return path.resolve(strict=True)
    except OSError as exc:
        raise ScanError("Cannot access the project directory.") from exc


def _directory_fd(root, parts, stack):
    flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_DIRECTORY
    parent = os.open(root, flags)
    stack.callback(os.close, parent)
    for part in parts:
        parent = os.open(part, flags, dir_fd=parent)
        stack.callback(os.close, parent)
    return parent


@contextmanager
def _entries(root, folder):
    with ExitStack() as stack:
        if (
            os.open in os.supports_dir_fd
            and os.scandir in os.supports_fd
            and hasattr(os, "O_NOFOLLOW")
        ):
            directory = _directory_fd(root, folder.split("/") if folder else [], stack)
        else:
            directory = root
            for part in folder.split("/") if folder else []:
                directory = directory / part
                if _link(directory.lstat()):
                    raise OSError("Refusing link")
            if not directory.resolve().is_relative_to(root):
                raise OSError("Outside project")
        with os.scandir(directory) as children:
            yield children


def plain_read(root: Path, path: str, limit: int) -> bytes:
    """Open each component without following links on POSIX, including after a rename."""
    if not safe_path(path):
        raise OSError("Invalid path")
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
    with ExitStack() as stack:
        if os.open in os.supports_dir_fd and hasattr(os, "O_NOFOLLOW"):
            parent = _directory_fd(root, path.split("/")[:-1], stack)
            fd = os.open(path.rsplit("/", 1)[-1], flags, dir_fd=parent)
        else:
            current = root
            for part in path.split("/"):
                current = current / part
                if _link(current.lstat()):
                    raise OSError("Refusing link")
            if not current.resolve().is_relative_to(root):
                raise OSError("Outside project")
            fd = os.open(current, flags | getattr(os, "O_BINARY", 0))
        with os.fdopen(fd, "rb") as stream:
            st = os.fstat(stream.fileno())
            if not stat.S_ISREG(st.st_mode) or st.st_size > limit:
                raise OSError("Not a regular file within budget")
            data = stream.read(limit + 1)
            if len(data) > limit:
                raise OSError("File grew while reading")
            return data


def walk_project(root: Path, options: Options) -> tuple[dict[str, Source], Counter]:
    omitted = Counter()
    files = {}
    pending = [""]
    entries = 0
    while pending:
        folder = pending.pop()
        try:
            with _entries(root, folder) as children:
                for entry in children:
                    entries += 1
                    if entries > TREE_LIMIT:
                        raise ScanError("Too many entries. Choose a smaller project directory.")
                    path = f"{folder}/{entry.name}" if folder else entry.name
                    if ignored(entry.name):
                        omitted["ignored"] += 1
                        continue
                    if not safe_path(path):
                        omitted["invalidPath"] += 1
                        continue
                    try:
                        info = entry.stat(follow_symlinks=False)
                    except OSError:
                        omitted["inaccessible"] += 1
                        continue
                    if _link(info):
                        omitted["symlinks"] += 1
                    elif stat.S_ISDIR(info.st_mode):
                        pending.append(path)
                    elif not stat.S_ISREG(info.st_mode):
                        omitted["special"] += 1
                    elif reason := options.classify(path):
                        omitted[reason] += 1
                    else:
                        files[path] = Source(path, info.st_size, None)
                        check_count(len(files), options)
        except OSError as exc:
            if not folder:
                raise ScanError("Cannot enumerate the project directory.") from exc
            omitted["inaccessible"] += 1
    for source in within_budget(files, options):
        try:
            source.data = plain_read(root, source.path, source.size)
            if len(source.data) != source.size:
                source.data = None
                source.status = "unreadable"
        except OSError:
            source.status = "unreadable"
    return files, omitted


def check_count(count, options):
    if count > options.max_files:
        raise ScanError(
            f"More than {options.max_files} source files. Narrow --include or raise --max-files."
        )


def within_budget(files, options):
    remaining = options.total_bytes
    for path in sorted(files):
        source = files[path]
        if source.size is None or source.size > options.max_bytes:
            source.status = "too-large"
        elif source.size > remaining:
            source.status = "budget"
        else:
            remaining -= source.size
            yield source
