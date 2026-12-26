"""File and worker boundaries. No browser or container runtime required."""

import os
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from astra.adapters import Adapter, InfrastructureError, _exchange, container_args, validate_response
from astra.scoring import empty_result
from astra.submissions import entry, metadata, prepare, safe_read, write_json
from astra.suite import MAX_BYTES, load, read, sha


class FileTests(unittest.TestCase):
    def setUp(self):
        d = TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.root = Path(d.name) / "trial"
        prepare(self.root, ("marks",), "test")
        self.file = self.root / "marks" / "index.html"

    def test_prepare_and_inspect_never_execute(self):
        self.assertEqual(entry(self.root, "marks"), (None, "missing"))
        self.file.write_text("<script>throw Error('no execution')</script>", encoding="utf-8")
        self.assertIsNone(entry(self.root, "marks")[1])
        with self.assertRaises(FileExistsError):
            prepare(self.root, ("press",), "test")
        self.assertEqual(metadata(self.root, "test")["tasks"], ["marks"])
        with self.assertRaises(ValueError):
            metadata(self.root, "wrong")

    def test_model_provenance_is_mandatory(self):
        path = self.root / "run.json"
        baseline = read(path)
        for overrides in (
            {"kind": "model"},
            {"kind": "reference"},
            {"kind": "control"},
            {"attempt": True},
            {"seed": False},
            {"tasks": ["../x"]},
            {"tasks": []},
            {"token": "unexpected"},
        ):
            write_json(path, {**baseline, **overrides})
            with self.assertRaises(ValueError):
                metadata(self.root, "test")

    def test_regular_bounded_utf8_only(self):
        for bad in (b"", b"  ", b"\xff", b"a\x00b", b"X" * (MAX_BYTES + 1)):
            self.file.write_bytes(bad)
            self.assertEqual(entry(self.root, "marks"), (None, "invalid"))
        self.file.write_bytes(b"a" * MAX_BYTES)
        self.assertEqual(len(entry(self.root, "marks")[0]), MAX_BYTES)

    @unittest.skipUnless(os.name == "posix", "POSIX link and FIFO semantics")
    def test_linked_file_or_directory_is_rejected(self):
        source = self.root / "ignored"
        source.write_text("synthetic fixture", encoding="utf-8")
        self.file.symlink_to(source)
        self.assertEqual(entry(self.root, "marks"), (None, "invalid"))
        self.file.unlink()
        self.file.hardlink_to(source)
        self.assertEqual(entry(self.root, "marks"), (None, "invalid"))
        self.file.unlink()
        os.mkfifo(self.file)
        self.assertEqual(entry(self.root, "marks"), (None, "invalid"))
        (self.root / "alias").symlink_to(self.root / "marks", target_is_directory=True)
        with self.assertRaises((ValueError, OSError)):
            safe_read(self.root, ("alias", "prompt.md"))


class AdapterTests(unittest.TestCase):
    def test_no_silent_host_fallback(self):
        with patch("astra.adapters.shutil.which", return_value=None):
            with self.assertRaises(InfrastructureError):
                Adapter("suite")
            with self.assertRaises(ValueError):
                Adapter("suite", browser="host-browser")
        with self.assertRaises(ValueError):
            Adapter("suite", trusted_local=True, engine="docker")

    def test_container_constraints(self):
        cmd = container_args("docker", "test-name")
        self.assertTrue(
            set(
                (
                    "--pull=never",
                    "--read-only",
                    "--network=none",
                    "--user=10001:10001",
                    "--cap-drop=ALL",
                    "--security-opt=no-new-privileges",
                    "--memory=1g",
                    "--cpus=1",
                    "--pids-limit=128",
                    "--rm",
                )
            ).issubset(cmd)
        )
        self.assertTrue(set(("-v", "--mount", "--privileged", "-e", "--env-file")).isdisjoint(cmd))

    def test_command_timeout_and_oversized_response(self):
        with self.assertRaises(subprocess.TimeoutExpired):
            _exchange([sys.executable, "-c", "import time; time.sleep(8)"], b"test", 0.1)
        with patch("astra.adapters.MAX_RESPONSE", 10):
            with self.assertRaises(InfrastructureError):
                _exchange([sys.executable, "-c", "print('a'*100)"], b"test", 3)

    def test_worker_outputs_are_untrusted(self):
        expected = load("marks")
        source = "fake"
        sample = empty_result("marks", "missing")
        sample.update(source_sha256=sha(source.encode()), browser="151.0.0")
        self.assertEqual(validate_response(sample, expected, source, True), sample)
        case = sample["cases"]["main"]
        for invalid in ({"../x": "file"}, {"test": "Not a webp"}, {"x": "YWJj"}):
            case["frames"] = invalid
            with self.assertRaises(ValueError):
                validate_response(sample, expected, source, True)
        case["frames"] = {}
        case["tests"]["load"]["pass"] = 1
        with self.assertRaises(ValueError):
            validate_response(sample, expected, source, True)
        with self.assertRaises(InfrastructureError):
            validate_response({"error": "WorkerFailure"}, expected, source, True)

    def test_timed_out_artifact_keeps_its_denominator(self):
        adapter = Adapter("test", trusted_local=True)
        with patch("astra.adapters._exchange", side_effect=subprocess.TimeoutExpired("test", 60)):
            result = adapter.evaluate("relay", "fake")
        self.assertEqual(result["source_sha256"], sha(b"fake"))
        for case in result["cases"].values():
            self.assertEqual(set(case["tests"]), set(load("relay").checks))
            self.assertFalse(any(t["pass"] for t in case["tests"].values()))
