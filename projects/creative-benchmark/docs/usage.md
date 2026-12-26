# Participant and operator guide

[Overview](../README.md) · [Measurement rules](protocol.md) · [Security](../SECURITY.md)

## 1. Install and check

From a trusted checkout use the [quick start](../README.md#try-it). For an installed console command, run `python -m pip install .` inside a virtual environment. `astra-bench` and `python -m astra` have the same interface. The first installation and container build may require network access.

~~~sh
python -m astra --help
python -m astra list
python -m astra verify
python -m astra brief relay
python -m astra demo --task ferry --task tide --controls -o out/first
~~~

A demonstration runs the repository’s trusted examples locally. The hash comparison detects accidental source drift. Obtain the checkout and its checksums from a source you trust.

### Preparing an offline machine

Use a staging machine of the same operating system, CPU architecture and Python version. Make a wheel directory and provision Chromium with Playwright. Include the OS dependencies required for that machine. [Playwright documents browser paths and installation options](https://playwright.dev/python/docs/browsers#managing-browser-binaries).

~~~sh
python -m pip wheel -r requirements.txt -w offline/wheels
python -m pip wheel --no-deps . -w offline/wheels
PLAYWRIGHT_BROWSERS_PATH="$PWD/offline/browsers" python -m playwright install chromium --only-shell
~~~

Transfer the prepared files subject to the dependencies’ terms. On the destination, run in a new virtual environment.

~~~sh
python -m pip install --no-index --find-links offline/wheels astra-creative-benchmark==1.0.0
export PLAYWRIGHT_BROWSERS_PATH="$PWD/offline/browsers"
astra-bench verify
astra-bench demo -o out/demo
~~~

The browser folder is needed for local execution. An isolated evaluation instead requires the prebuilt worker image on the selected runtime. Keep the exact image ID, platform and browser version in the study record.

## 2. Prepare attempts

~~~sh
python -m astra prepare out/a --task briefing --task vessel
~~~

This creates `out/a/run.json` and two task directories. Each contains `prompt.md` with the full brief, selectors, constraints, tests, score anchors and input objects. No model is invoked. Supply the prompt to a person or agent with your own tooling. Place its final raw HTML beside the prompt. Do not include code fences. Each task gets a separate context for an independent attempt.

~~~text
out/a/
  run.json
  briefing/
    prompt.md
    index.html
  vessel/
    prompt.md
    index.html
~~~

The runner only consumes `run.json` and the expected `index.html` files. Move a complete attempt into a stable input directory before inspection. Keep reports elsewhere.

### Run metadata

Use the generated file. The manifest caps the file at 8192 bytes and rejects extra keys, duplicate JSON keys, non-finite numbers, unknown task IDs and mismatched suite hashes. Text fields are printable strings of at most 180 characters. Values appear in the unmasked report.

| Field | Meaning |
| --- | --- |
| `schema` | Integer 1 |
| `suite_sha256` | Release fingerprint filled by `prepare` |
| `tasks` | Nonempty list of distinct requested IDs, including failed attempts |
| `kind` | `submission` for unattributed work, `model` for an actual model attempt, or `human` for human work |
| `label` | Public system name or study alias |
| `revision` | Precise generator or design version |
| `tools` | Agent scaffold, tools and context policy, including reference exposure |
| `budget` | Predeclared time, token and intervention limits |
| `seed` | Generation seed, or JSON null when unsupported or unknown |
| `attempt` | Positive attempt number, assigned before scoring |

All four text fields must be completed for a model run. Attribution is supplied by the operator. It is never inferred from HTML. Keep credentials, identities and machine paths out of metadata and submissions. Put additional non-sensitive study notes beside the attempt, outside the manifest.

### HTML contract

`window.render(input)` receives a fresh JSON object after load. A synchronous function or a promise is fine. Data-driven updates should settle promptly under reduced motion. Implement the task-specific interface given in the prompt. This minimal shell illustrates the handoff and earns no task-specific credit by itself.

~~~html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Draft</title>
<main><h1>Draft</h1></main>
<script>
  window.render = input => {
    document.querySelector("h1").textContent = input.title || "Draft";
  };
</script>
</html>
~~~

Use a single UTF-8 file up to 262144 bytes. Each context has a synthetic HTTPS origin. External resources, frames, unsafe evaluation and navigation are blocked. Inline JavaScript, styles, SVG, Canvas, data images and data fonts are supported. Do not assume a separate asset folder, service worker, user account or previous page state.

## 3. Evaluate

~~~sh
python -m astra inspect out/a
docker build --tag astra-worker:1.0.0 .
python -m astra evaluate out/a --engine docker -o out/a-report
python -m astra audit out/a-report/report.json
~~~

The image build belongs to setup. `--engine podman` selects an equivalent local Podman image. Without a selection, the runner looks for Podman first and then Docker. It passes the HTML over standard input and never pulls a container image at evaluation time. A machine with neither runtime stops with an infrastructure error. See the [execution boundaries](../SECURITY.md).

For a reviewed artifact from this repository you can exercise the import workflow without a container.

~~~sh
python -m astra prepare out/check --task briefing
cp examples/reference/briefing/index.html out/check/briefing/
python -m astra evaluate out/check --trusted-local --strict -o out/check-report
~~~

Leave `kind` as `submission` for this rehearsal. It replays the bundled reference. For an optional input change, use `--challenge-seed` with an integer from 0 to 2147483647. It only varies `drift` and is independent of the generation seed in `run.json`.

### Exit status

| Code | Interpretation |
| --- | --- |
| 0 | Complete command. Standard evaluation may contain failed checks. |
| 1 | Inspection found missing or invalid entries, strict evaluation lost credit, or a demo missed a check or targeted control. |
| 2 | Command, schema, fingerprint, audit or infrastructure error. Diagnose before interpreting results. |

An output directory must be new. If infrastructure fails mid-run, some frames may exist without a complete report. Retain diagnostics and rerun with a new directory.

## 4. Inspect results

| Path relative to output | Contents |
| --- | --- |
| `index.html` | Offline gallery with case, frame, check and rubric controls. Keep sibling files with it. |
| `report.json` | Conditions, task IDs, source hashes, actual drift inputs, per-case outcomes, summaries and optional control differences |
| `checks.csv` | One line per binary check, with suite-owned IDs only |
| `frames/` | Sampled WebP views with recorded SHA-256 digests |
| `controls/` | Optional raw control reports and frames |
| `review.html` | Standalone masked packet with embedded captures, no model label or machine results |
| `sheet.json` | Blank ratings with the corresponding sample fingerprint |

`audit` checks the provenance fields and measurement settings, recomputes source identity for bundled references, checks frame hashes and WebP envelopes, verifies task denominators, re-derives totals and validates control differences. It also checks `checks.csv` row for row when present. The raw JSON and frame files are sufficient for an audit. It does not authenticate third-party reports or independently re-run code.

To share a single gallery file, run `python -m astra pack out/a-report/report.json -o out/gallery.html`. This file contains captures, control previews and downloadable results. Preserve the source report folder for audits. Give reviewers only the separate masked packet.

### Build an offline example kit

From a source checkout with a successful full `demo --controls` run, use `python tools/make_kit.py out/demo -o out/kit`. It accepts only an unseeded calibration of the bundled examples. It rechecks the evidence, regenerates the gallery and writes a fresh participant folder. Open `START-HERE.html` from the unpacked kit. Switch the navigation between English and Simplified Chinese. The artifacts and original task prompts are in English.

The eleven executable examples in `artifacts/` include the alternate poster. They come from the release’s example sources. The report itself contains captured evidence. It never executes an entry supplied by a participant. Keep the folder intact and share only the relevant prompts under `entry/` during a clean evaluation. The separate `prompts.zip` contains all ten prompts, with no answers, metadata or evaluator code.

## 5. Compare revisions and collect judgments

~~~sh
python -m astra compare out/a-report/report.json out/b-report/report.json
python -m astra reviews out/a-report/report.json review-1.json review-2.json
~~~

The comparison checks for the same task set, challenge seed, adapter, platform, Python version, runner packages and compatible browser versions. It lists percentage-point changes and individual gains and losses. Verify generation budgets yourself.

Distribute a neutral copy of `review.html` to each reviewer. Each selects a short pseudonym, chooses evidence mode, scores observed dimensions, records a reason and exports a sheet. Export before closing the tab. No network or persistent browser storage is used. For manual completion start from `sheet.json`. The CLI rejects mixed evidence modes, duplicate aliases, incorrect sample IDs, noninteger ratings or scored tasks without a reason. It outputs rating histograms with explicit unrated counts. It cannot establish reviewer independence.

See [designing a study](study-design.md) before interpreting any comparison.
