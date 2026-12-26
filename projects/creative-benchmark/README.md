# Astra Creative Benchmark

[简体中文](README.zh-CN.md) · [Task manifest](astra/manifest.json) · [Evaluation protocol](docs/protocol.md) · [Related work](docs/related-work.md) · [Safety](SECURITY.md)

Can a chart show the right numbers but draw the wrong lengths? Can a polished deck recommend the wrong venue? Can a beautiful 3D model hide a reversed face?

Astra tests **delivered, runnable artifacts** against ten original creative commissions. Submit a self-contained HTML file for each. Chromium changes the inputs, exercises controls and measures rendered geometry, pixels and accessible semantics. The report keeps functionality, data correctness and accessibility probes separate. Human reviewers assess visual craft, usefulness and originality with task-specific anchors.

![Astra’s local gallery showing the poster, rescue game and procedural vessel from the reference run](docs/evidence/gallery.png)

*The image shows bundled examples. No models were evaluated and no human ratings were collected.*

## Try it

Use Python 3.11+ in a fresh environment. Setup downloads Python packages and a browser once. The runner, gallery, fixtures and review workflow then work offline. No API key, model subscription or server is required.

~~~sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m playwright install chromium --only-shell
python -m astra verify
python -m astra demo --controls -o out/demo
~~~

Open **`out/demo/index.html`** in a browser. Select a card to switch cases, inspect intermediate frames and read individual checks. Expand a control to compare the original and altered renders. `out/demo/review.html` is a standalone masked review packet.

To share the full gallery as one file, run `python -m astra pack out/demo/report.json -o out/gallery.html`. It includes the captures, control comparisons and downloadable review packet.

For a bilingual start page with working examples, run `python tools/make_kit.py out/demo -o out/kit` from the checkout and open **`out/kit/START-HERE.html`**. The offline kit includes the trusted examples, their report, an empty submission directory and a ZIP containing only the ten prompts.

On Windows activate with `.venv\Scripts\Activate.ps1`. On a minimal Linux host install the [Playwright system dependencies](https://playwright.dev/python/docs/browsers#install-system-dependencies) during setup. You can supply an installed Chromium executable with `--browser` on a demo or reviewed local run. Always choose a fresh output directory.

For a zero-install preview, open a bundled file such as [the rescue game](examples/reference/ferry/index.html) from a local checkout. Each example loads its primary fixture when opened directly.

## Ten commissions

Each specification below includes the creative brief, observable delivery requirements, constraints, checks and three anchored human scales. `python -m astra brief briefing` prints a complete participant prompt including the shared contract and all inputs.

| ID | Commission | What the evaluator observes |
| --- | --- | --- |
| [afterlight](astra/tasks/afterlight/task.json) | After Light | Poster hierarchy, independently painted motifs and dates crossing midnight |
| [marks](astra/tasks/marks/task.json) | Reserve signs | One-ink pictograms and their distinguishability at 24 px |
| [tide](astra/tasks/tide/task.json) | Sounding Line | Signed bars, gaps, interval endpoints, scale and table equivalence |
| [relay](astra/tasks/relay/task.json) | Relay Room | Directed arrows, routing, node collisions and the controlling path |
| [briefing](astra/tasks/briefing/task.json) | The Shortlist | A three-slide argument, access rules, tie-breaking and a no-launch case |
| [ferry](astra/tasks/ferry/task.json) | Last ferry | Rescue routes derived from the map, blocked moves, victory and undo |
| [press](astra/tasks/press/task.json) | Pocket press | Editable quantities, independent capacity constraints and repainted artwork |
| [vessel](astra/tasks/vessel/task.json) | Turned forms | Closed triangle mesh, signed volume and agreement with a rotating view |
| [loom](astra/tasks/loom/task.json) | Repeat mill | Seed replay, wrapping seams, palette use and visible canvas pixels |
| [salvage](astra/tasks/salvage/task.json) | Seed ledger | Conflicts, literal markup-like text, sort stability and failed-import recovery |

## Evaluate your own work

~~~sh
python -m astra prepare out/entry --task tide --task briefing
~~~

Give the participant the two generated `prompt.md` files. Place each answer in `index.html` beside its prompt. Complete `out/entry/run.json` with public-safe provenance. Keep the references and evaluator out of the generation context for a clean attempt. Omit `--task` to request the whole suite.

~~~sh
python -m astra inspect out/entry
docker build -t astra-worker:1.0.0 .
python -m astra evaluate out/entry --engine docker -o out/run
python -m astra audit out/run/report.json
~~~

`inspect` reads bounded files without executing HTML. `evaluate` defaults to an already built Podman or Docker image and refuses to fall back to host execution. Use `--trusted-local` only for code you have reviewed and trust. Containers reduce exposure and require a trusted runtime. See the [isolation guide](SECURITY.md) before handling unfamiliar code.

Once the artifacts are frozen, add `--challenge-seed 1337` to `evaluate` to vary the second case deterministically. Retain identical seeds for paired comparisons. [Submission format and report fields](docs/usage.md) cover incomplete entries, offline setup, human review export and revision comparisons.

## What the demonstration establishes

The [recorded calibration](docs/evidence/calibration.json) passed **378 of 378** scheduled check instances on the supplied references. Ten targeted corruptions caused **44** failures. Inflated chart bars failed geometry on three cases while all labels stayed correct. Muting live announcements affected the seed ledger’s accessibility axis alone. [See every intervention](docs/controls.md).

A [second poster](examples/alternate/afterlight/index.html) tests the opposite risk. The same checks should accept a different composition, type system and illustration. [Replay it as a participant submission](examples/README.md#two-ways-to-answer-one-brief).

These are regression tests for the evaluator. They provide no estimate of model quality, rater agreement or general creative ability. The tasks, generators and references are public. A score cannot rule out memorization, intentional manipulation or a weak visual solution.

## Development

~~~sh
python -m unittest discover -s tests -v
python tools/browser_smoke.py out/demo
~~~

[Contributing](CONTRIBUTING.md) explains how to update a task, reproduce the calibration and check an installed wheel. [Study design](docs/study-design.md) covers matched revisions and blinded reviews without a combined score or leaderboard.

The [MIT license](LICENSE) covers this original source, briefs, synthetic fixtures, examples and demonstration captures. [Data provenance and dependency notes](docs/data.md) describe their origin and scope.
