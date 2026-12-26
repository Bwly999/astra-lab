"""End-to-end static extraction and omission checks on original fixtures."""

import json
import os
import tempfile
import unittest
from collections import Counter
from pathlib import Path

from codebase_atlas.model import LANGUAGES, Options, ScanError, Source
from codebase_atlas.render import render, serialize
from codebase_atlas.scan import analyze, snapshot


def fixture(files):
    sources = {}
    for path, text in files.items():
        raw = text if isinstance(text, bytes) else text.encode()
        sources[path] = Source(path, len(raw), raw)
    return {f["path"]: f for f in snapshot(sources, Counter())["files"]}


class SyntaxTests(unittest.TestCase):
    def test_each_advertised_extension(self):
        examples = {
            ".js": "export function add(a,b){return a+b}",
            ".jsx": "export const View = () => <main />;",
            ".cjs": "exports.run = function() { return 12; };",
            ".mjs": "export default function run() {}",
            ".ts": "export type Cost = number;",
            ".tsx": "export const Title = (x: string) => <b>{x}</b>;",
            ".mts": "export interface Clock {time: number}",
            ".cts": "export function score(v: number): number {return v + 1}",
            ".py": "async def score():\n    return 1",
            ".pyi": "def score(v: int) -> int: ...",
        }
        self.assertEqual(set(examples), set(LANGUAGES))
        for ext, code in examples.items():
            with self.subTest(ext=ext):
                f = fixture({"main" + ext: code})["main" + ext]
                self.assertEqual(f["status"], "ok")
                self.assertEqual(f["language"], LANGUAGES[ext])
                self.assertTrue(f["symbols"])

    def test_js_multiline_alias_types_side_effects_and_dynamic(self):
        graph = fixture(
            {
                "index.tsx": """// import {ghost} from './ghost';
const decoy = "require('./ghost')";
import read, {
  type Item,
  adjust as tune,
} from './model.js';
import type { Item as Only } from './model';
import './ready';
export { adjust as normal } from './model';
export async function ui(v: Item) {
  const y = read(v);
  tune(y);
  await import('./lazy.js');
  return <p>{y}</p>;
}
const get = name => import(name);""",
                "model.ts": """export type Item = number;
export function adjust(i: Item) {return i;}
export default function read(i: Item) {return i;}""",
                "ready/index.js": "",
                "lazy.ts": "",
            }
        )
        f = graph["index.tsx"]
        self.assertEqual(
            [d["kind"] for d in f["imports"]],
            ["import", "import", "import", "re-export", "dynamic", "dynamic"],
        )
        self.assertEqual(
            [d["target"] for d in f["imports"]],
            ["model.ts", "model.ts", "ready/index.js", "model.ts", "lazy.ts", None],
        )
        self.assertEqual([d["line"] for d in f["imports"]], [3, 7, 8, 9, 13, 16])
        self.assertTrue(f["imports"][0]["bindings"][1]["typeOnly"])
        self.assertFalse(f["imports"][0]["typeOnly"])
        self.assertTrue(f["imports"][1]["typeOnly"])
        self.assertEqual(f["imports"][-1]["resolution"], "unknown")
        self.assertEqual([c["name"] for c in f["calls"]], ["read", "tune"])
        self.assertEqual([c["confidence"] for c in f["calls"]], ["inferred", "inferred"])
        self.assertEqual(graph["model.ts"]["symbols"][f["calls"][1]["to"]]["name"], "adjust")

    def test_js_commonjs_and_namespace(self):
        result = fixture(
            {
                "a.cjs": """const {sum: plus} = require('./sum.cjs');
const lib = require('./sum.cjs');
function run() { return plus(1, 2) + lib.sum(2, 3); }
module.exports = run;""",
                "sum.cjs": "function sum(a,b) {return a+b;}\nmodule.exports = {sum};",
                "b.mjs": "import * as lib from './sum.cjs';\nlib.sum(1,2);",
                "c.cts": "import lib = require('./sum.cjs');\nlib.sum(1,2);",
            }
        )
        for p in ("a.cjs", "b.mjs", "c.cts"):
            self.assertEqual(result[p]["status"], "ok")
            self.assertEqual(result[p]["calls"][-1]["target"], "sum.cjs")
        self.assertEqual([c["name"] for c in result["a.cjs"]["calls"]], ["plus", "lib.sum"])

    def test_python_packages_aliases_and_types(self):
        graph = fixture(
            {
                "src/shell/start.py": '''"""from nowhere import invalid"""
from ..core import calc as c
from ..core.calc import (
    twice as again,
)
import core.calc as m
import core.calc
from typing import TYPE_CHECKING
if TYPE_CHECKING:
    from ..core.calc import Number

class Worker:
    def run(self):
        return c.twice(1) + again(2) + m.twice(3) + core.calc.twice(4)
''',
                "src/core/__init__.py": "",
                "src/core/calc.py": "def twice(v):\n    return v * 2\n\nclass Number: pass",
            }
        )
        f = graph["src/shell/start.py"]
        self.assertEqual([d["target"] for d in f["imports"][:4]], ["src/core/calc.py"] * 4)
        self.assertEqual(f["imports"][4]["resolution"], "external")
        self.assertTrue(f["imports"][-1]["typeOnly"])
        self.assertEqual(len(f["calls"]), 4)
        self.assertTrue(all(c["from"] == 1 for c in f["calls"]))
        self.assertEqual(f["symbols"][1]["parent"], 0)

    def test_direct_package_scan_allows_sibling_imports_only_within_root(self):
        graph = fixture(
            {
                "__init__.py": "from . import helper",
                "helper.py": "def run(): pass",
                "main.py": "from .helper import run\nrun()\nfrom ..outer import read",
                "child/start.py": "from .. import helper as h\nh.run()",
                "child/__init__.py": "",
            }
        )
        for p in ("__init__.py", "main.py", "child/start.py"):
            self.assertEqual(graph[p]["imports"][0]["target"], "helper.py")
        self.assertEqual(graph["main.py"]["imports"][1]["resolution"], "outside")
        self.assertEqual(graph["child/start.py"]["calls"][0]["target"], "helper.py")

    def test_stubs_never_add_runtime_imports(self):
        graph = fixture(
            {
                "model.pyi": "from helper import run",
                "helper.py": "def run(): pass",
                "types.d.ts": "import { run } from './helper.js';",
                "helper.ts": "export function run(){}",
            }
        )
        for p in ("model.pyi", "types.d.ts"):
            self.assertTrue(graph[p]["imports"][0]["typeOnly"])
            self.assertTrue(graph[p]["imports"][0]["bindings"][0]["typeOnly"])

    def test_ambiguity_and_unknown_dispatch_stay_separate(self):
        graph = fixture(
            {
                "app.ts": "import {run} from './a';\nrun();\nobj.run();\nimport('./missing');",
                "a.ts": "export function run() {}",
                "a.js": "export function run() {}",
                "pkg.py": "def run(): pass",
                "src/pkg.py": "def run(): pass",
                "entry.py": "from pkg import run\nrun()",
            }
        )
        for p in ("app.ts", "entry.py"):
            self.assertEqual(graph[p]["imports"][0]["resolution"], "ambiguous")
            self.assertFalse(graph[p]["calls"])
        self.assertEqual(graph["app.ts"]["unlinkedCalls"], 2)
        self.assertEqual(graph["app.ts"]["imports"][-1]["resolution"], "missing")

    def test_shadowed_parameter_cannot_create_cross_file_call(self):
        graph = fixture(
            {
                "a.py": "from b import run\ndef f(run): return run()",
                "b.py": "def run(): pass",
                "a.js": "import {run} from './b.js'; function test(run){run()}",
                "b.js": "export function run(){}",
            }
        )
        self.assertFalse(graph["a.py"]["calls"])
        self.assertFalse(graph["a.js"]["calls"])

    def test_broken_files_are_not_zero_fact_successes(self):
        graph = fixture(
            {
                "binary.ts": b"abc\0def",
                "odd.py": b"\xff",
                "bad.ts": "const {",
                "bad.py": "def (: invalid\n",
                "blank.js": "",
                "bom.py": b"\xef\xbb\xbfpass\r\n",
                "use.ts": "import './bad.ts';",
                "part.js": "require(`./${name}`)",
            }
        )
        self.assertEqual(graph["bad.py"]["status"], "parse-error")
        self.assertEqual(graph["bad.ts"]["status"], "parse-error")
        self.assertEqual(graph["binary.ts"]["status"], "binary")
        self.assertEqual(graph["odd.py"]["status"], "encoding")
        self.assertIsNone(graph["odd.py"]["unlinkedCalls"])
        self.assertIsNone(graph["binary.ts"]["lines"])
        self.assertEqual(graph["blank.js"]["lines"], 0)
        self.assertEqual(graph["bom.py"]["lines"], 1)
        self.assertEqual(graph["use.ts"]["imports"][0]["target"], "bad.ts")
        self.assertIsNone(graph["part.js"]["imports"][0]["specifier"])

    def test_metadata_omits_bodies_and_url_imports(self):
        omitted_value = "SOURCE_MARKER_TO_OMIT"
        graph = fixture(
            {
                "x.js": f"""import "https://invalid.example/{omitted_value}";
import "/outside/{omitted_value}.js";
import "../not-local.js";
const s="{omitted_value}";""",
                "x.py": f'__import__("https://invalid.example/{omitted_value}")',
            }
        )
        self.assertNotIn(omitted_value, json.dumps(graph))
        self.assertEqual(graph["x.js"]["imports"][0]["resolution"], "redacted")
        self.assertEqual(graph["x.js"]["imports"][2]["resolution"], "outside")


class InputTests(unittest.TestCase):
    def setUp(self):
        context = tempfile.TemporaryDirectory()
        self.addCleanup(context.cleanup)
        self.home = Path(context.name)
        self.project = self.home / "project"
        self.project.mkdir()

    def write(self, name, data):
        path = self.project / name
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_text(data, encoding="utf-8")

    def test_scan_only_ordinary_selected_sources(self):
        marker = self.home / "must-stay-absent"
        self.write("main.py", f"from pathlib import Path\nPath({str(marker)!r}).touch()")
        self.write("entry.js", "throw new Error('never run this');")
        for name in (
            "vendor/y.ts",
            ".hidden/x.js",
            ".env.py",
            "node_modules/foo/f.js",
            "__pycache__/tmp.py",
            "build/output.js",
            "README.md",
            "image.png",
        ):
            self.write(name, "this is not part of the graph")
        snapshot = analyze(self.project)["head"]
        self.assertEqual([f["path"] for f in snapshot["files"]], ["entry.js", "main.py"])
        self.assertEqual(snapshot["omitted"]["unsupported"], 2)
        self.assertFalse(marker.exists())

    @unittest.skipUnless(hasattr(os, "symlink"), "symlinks unsupported")
    def test_file_directory_links_loop_and_special_entries(self):
        outside = self.home / "outside"
        outside.mkdir()
        (outside / "outside.py").write_text("def private_marker(): pass", encoding="utf-8")
        self.write("app.ts", "import './fake.js';")
        try:
            (self.project / "fake.js").symlink_to(outside / "outside.py")
            (self.project / "redirect").symlink_to(outside, target_is_directory=True)
            (self.project / "loop").symlink_to(self.project, target_is_directory=True)
        except OSError:
            self.skipTest("symlink creation not allowed on this host")
        if hasattr(os, "mkfifo"):
            os.mkfifo(self.project / "pipe.py")
        graph = analyze(self.project)
        self.assertEqual(len(graph["head"]["files"]), 1)
        self.assertEqual(graph["head"]["omitted"]["symlinks"], 3)
        self.assertNotIn("private_marker", serialize(graph))
        with self.assertRaises(ScanError):
            analyze(self.project / "redirect")

    def test_globs_limits_and_deterministic_order(self):
        for p in ["b.ts", "a.ts", "app/c.ts", "tests/d.ts", "main.py"]:
            self.write(p, "x = 123")
        self.write("z.ts", "v = 1;" * 30)
        options = Options(include=("**/*.ts",), exclude=("tests/*",), max_bytes=10, total_bytes=14)
        g = analyze(self.project, options=options)
        self.assertEqual(
            [f["path"] for f in g["head"]["files"]], ["a.ts", "app/c.ts", "b.ts", "z.ts"]
        )
        self.assertEqual(
            [f["status"] for f in g["head"]["files"]], ["ok", "ok", "budget", "too-large"]
        )
        self.assertEqual(serialize(g), serialize(analyze(self.project, options=options)))
        with self.assertRaises(ScanError):
            analyze(self.project, options=Options(max_files=2))

    def test_untrusted_data_cannot_end_an_embedded_script(self):
        self.write("x.ts", "import './a</script><img src=x>.js';")
        malicious = "</title><script>throw 42</script>{{DATA}}"
        graph = analyze(self.project, name=malicious)
        html = render(graph)
        self.assertNotIn("</title><script>throw", html)
        self.assertNotIn("</script><img", html)
        self.assertEqual(html.lower().count("</script>"), 2)
        self.assertIn("default-src 'none'", html)
        self.assertNotIn(str(self.home), html)
        self.assertIn("\\u003c/script\\u003e", html)
        self.assertEqual(html, render(graph))
