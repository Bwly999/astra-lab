"""Offline execution adapters. The parent never imports participant code."""

from __future__ import annotations

import base64
import os
import re
import shutil
import signal
import subprocess
import sys
import threading
import uuid
from pathlib import Path

from . import __version__
from .scoring import empty_result
from .variants import checked_seed
from .suite import CASES, ROOT, SLUG, canonical, load, parse, require, sha

DEADLINE = 60
MAX_RESPONSE = 24 * 1024 * 1024
IMAGE = f"astra-worker:{__version__}"


class InfrastructureError(RuntimeError):
    """A failure to run the experiment, distinct from an artifact failing it."""


def container_args(engine, name):
    # No host mounts or passed environment. An image MUST already be available.
    return [
        engine,
        "run",
        "--name",
        name,
        "--rm",
        "-i",
        "--pull=never",
        "--network=none",
        "--read-only",
        "--user=10001:10001",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--pids-limit=128",
        "--cpus=1",
        "--memory=1g",
        "--memory-swap=1g",
        "--shm-size=256m",
        "--tmpfs=/tmp:rw,nosuid,nodev,size=256m,mode=1777",
        IMAGE,
        "python",
        "-I",
        "-m",
        "astra.worker",
    ]


def _exchange(cmd, payload, deadline):
    """Bound bytes in both directions and reap the worker on timeout."""
    proc = subprocess.Popen(
        cmd,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        start_new_session=os.name == "posix",
    )
    output = bytearray()

    def communicate():
        try:
            with proc.stdin:
                proc.stdin.write(payload)
        except (BrokenPipeError, OSError):
            pass
        with proc.stdout:
            output.extend(proc.stdout.read(MAX_RESPONSE + 1))

    thread = threading.Thread(target=communicate, daemon=True)
    thread.start()
    try:
        thread.join(deadline)
        if thread.is_alive():
            raise subprocess.TimeoutExpired(cmd, deadline)
        if len(output) > MAX_RESPONSE:
            raise InfrastructureError("Worker exceeded the response limit")
        if proc.wait(timeout=3):
            raise InfrastructureError(
                "Worker exited early. Check browser installation or local container image."
            )
        return bytes(output)
    finally:
        if proc.poll() is None or thread.is_alive():
            try:
                if os.name == "posix":
                    os.killpg(proc.pid, signal.SIGKILL)
                else:
                    proc.kill()
            except ProcessLookupError:
                pass
            proc.wait(timeout=5)
            thread.join(2)


def validate_case(case, task, frames=True):
    """Shared by the transport and offline audit before trusting any observations."""
    require(
        isinstance(case, dict)
        and set(case) == {"tests", "frames", "issue"}
        and isinstance(case["tests"], dict)
        and set(case["tests"]) == set(task.checks),
        "Incomplete worker result",
    )
    issue = case["issue"]
    require(issue is None or (isinstance(issue, str) and 0 < len(issue) < 128), "Invalid worker status")
    for item in case["tests"].values():
        require(
            isinstance(item, dict)
            and set(item) == {"pass", "detail"}
            and type(item["pass"]) is bool
            and isinstance(item["detail"], str)
            and len(item["detail"]) <= 240,
            "Invalid check output",
        )
    require(
        isinstance(case["frames"], dict) and len(case["frames"]) <= (5 if frames else 0),
        "Unexpected image count",
    )


def validate_webp(blob):
    # Check the container envelope without decoding untrusted pixels on the host.
    require(
        blob[:4] == b"RIFF"
        and blob[8:12] == b"WEBP"
        and len(blob) == int.from_bytes(blob[4:8], "little") + 8,
        "Unexpected media type",
    )


def validate_response(reply, task, source, frames):
    require(isinstance(reply, dict), "Malformed worker response")
    if "error" in reply:
        raise InfrastructureError(
            "Browser worker failed. Check Chromium, Python dependencies and suite version."
        )
    require(
        set(reply) == {"id", "browser", "source_sha256", "cases"}
        and reply["id"] == task.id
        and reply["source_sha256"] == sha(source.encode()),
        "Wrong worker response",
    )
    require(
        isinstance(reply["browser"], str) and re.fullmatch(r"[0-9.]{3,40}", reply["browser"]),
        "Invalid browser metadata",
    )
    require(set(reply["cases"]) == set(CASES), "Unexpected case selection")
    for case in reply["cases"].values():
        validate_case(case, task, frames)
        for label, data in case["frames"].items():
            require(
                SLUG.fullmatch(label) and isinstance(data, str) and len(data) < 3_000_000, "Invalid frame"
            )
            validate_webp(base64.b64decode(data, validate=True))
    return reply


class Adapter:
    """Explicit trusted-local execution or fail-closed, rootless-friendly OCI."""

    def __init__(self, digest, *, trusted_local=False, browser=None, engine=None, challenge_seed=None):
        self.digest = digest
        self.challenge_seed = checked_seed(challenge_seed)
        self.browser = None
        self.engine = None
        if trusted_local:
            require(not engine, "Select a single execution mode")
            self.mode = "trusted-local"
            if browser:
                path = Path(browser).resolve(strict=True)
                require(path.is_file(), "Provide a Chromium executable")
                self.browser = str(path)
        else:
            require(not browser, "A host browser is only usable with --trusted-local")
            require(engine in (None, "podman", "docker"), "Unknown container engine")
            self.engine = shutil.which(engine) if engine else shutil.which("podman") or shutil.which("docker")
            if not self.engine:
                raise InfrastructureError(
                    "No offline container runtime found. Install Podman or Docker and build the worker. "
                    "Only reviewed code may use --trusted-local."
                )
            self.mode = Path(self.engine).stem

    def evaluate(self, task_id, source, *, frames=True):
        task = load(task_id)
        req = {
            "id": task_id,
            "suite_sha256": self.digest,
            "source": source,
            "frames": frames,
            "challenge_seed": self.challenge_seed,
        }
        name = "astra-worker-" + uuid.uuid4().hex
        if self.engine:
            cmd = container_args(self.engine, name)
        else:
            req["browser"] = self.browser
            cmd = [
                sys.executable,
                "-I",
                "-c",
                "import sys; sys.path.insert(0,sys.argv[1]); from astra.worker import main; main()",
                str(ROOT.parent),
            ]
        try:
            response = _exchange(cmd, canonical(req), DEADLINE)
        except subprocess.TimeoutExpired:
            result = empty_result(task_id, "Task exceeded the 60 second wall limit")
            result["source_sha256"] = sha(source.encode())
            return result
        except OSError as exc:
            raise InfrastructureError("Cannot start the selected worker") from exc
        finally:
            if self.engine:
                # Only our randomly named, disposable worker. The CLI may have
                # timed out before the runtime could apply --rm on its own.
                try:
                    subprocess.run(
                        [self.engine, "rm", "-f", name],
                        stdin=subprocess.DEVNULL,
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=8,
                    )
                except (OSError, subprocess.TimeoutExpired):
                    pass
        try:
            return validate_response(parse(response), task, source, frames)
        except (ValueError, TypeError, KeyError, AttributeError, RecursionError) as exc:
            raise InfrastructureError("The worker returned unusable evidence") from exc
