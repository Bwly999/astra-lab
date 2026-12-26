# Contributing

A useful contribution makes a failure easier to reproduce, gives a second valid design room to pass, or adds a capability the existing tasks do not exercise. Report the release fingerprint, task, case, check and a small original synthetic reproduction. Keep private participant material out of issues and pull requests.

## Local checks

Use a fresh checkout and the setup in the [README](README.md). These commands require no model API.

~~~sh
python -m astra verify
python -m unittest discover -s tests -v
python -m astra demo --controls -o out/demo
python -m astra audit out/demo/report.json
python -m astra demo --challenge-seed 1337 -o out/changed
python tools/browser_smoke.py out/demo
~~~

Specify `--browser` on the demo and smoke script when using an existing Chromium. The smoke script expects the complete unseeded reference and control run. It also builds a reference kit, opens the bilingual start page and checks the prompts-only download. It opens the gallery, exercises phone and desktop controls, exports an unscored review sheet, checks the alternate poster and runs the participant CLI with a deliberate corruption, a placeholder, a missing entry and a modified image. All temporary examples are original test fixtures.

For optional style checks install Ruff and run `ruff check astra tests tools` and `ruff format --check astra tests tools`. The [CI workflow](.github/workflows/verify.yml) also checks an installed wheel and runs an isolated Docker rehearsal.

For a multi-project repository, keep these commands relative to this project. GitHub Actions discovers workflows at the repository root. Move or adapt the [workflow](.github/workflows/verify.yml) there and set `defaults.run.working-directory` to the project’s relative path for its jobs.

## Editing a commission

1. Edit `astra/tasks/<id>/task.json` and the three synthetic JSON objects under `cases/`. Keep the audience and practical goal explicit. Publish the required representation, precise acceptance conditions and edge cases. Describe why a human might choose a strong design over an adequate one.
2. Implement `check(page, fixture, t)` in `astra/checks/<id>.py`. Observe the actual page. Every task-specific check ID must be emitted once through `t.test(id, bool, optional_detail)`. Use `t.capture("label")` for up to three additional meaningful states. Avoid recording participant text in diagnostic details.
3. Write an original browser artifact under `examples/reference/<id>/index.html`. Inline all CSS and JS. Include an opening state for local file use and let the evaluator pass input at the hosted synthetic origin.
4. Add a recipe under `examples/controls/<id>.json`. The `find` text must occur once, `replace` must change it and `fails` must name the measurements expected to lose credit. Prefer plausible, targeted defects over totally broken pages.
5. Add independent oracle tests under `tests/`. Check counterexamples, alternate valid solutions, malformed answers and the optional input transformation in `astra/variants.py`. For a new ID also update the suite inventory, gallery order, package manifest, browser smoke checks, documentation and explicit task-count tests.

Avoid grading style by counting DOM nodes, colors, decorative objects or source lines. When a task needs an explicit geometric convention, specify it in the brief. A successful detector should isolate the targeted defect and avoid taking unrelated credit away.

## Freezing a release

`python tools/freeze.py` rewrites the task manifest and example checksums. Review the underlying edits first. Never use it to silence a failed integrity check on an untrusted checkout. Run the full tests after freezing. Changes to measurements require a new release version and a new calibration. Do not compare percentages across incompatible releases.

~~~sh
python tools/record_examples.py out/demo --out out/evidence
python -m pip wheel --no-deps . -w dist
~~~

Inspect the new calibration and gallery image before replacing the documentation record. Check the installed command in a clean environment outside the source directory. A wheel must include the full suite, browser UI and examples. Do not commit generated attempts, browser binaries, build directories, raw reports or personal review sheets.

Contributions must be original or have compatible, documented redistribution terms. The repository is distributed under the [MIT license](LICENSE).
