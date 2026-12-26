# Reproduction and verification

Run commands from this project directory. The checked-in HTML, SVG and PowerPoint
artifacts are already usable. Building these artifacts needs only Node 22+.
The optional measurement scripts use locked development dependencies. No runtime
dependency directory is expected in a source archive.

## Fast path

```sh
node tools/build.mjs
node --test test/*.test.mjs
node bin/fold.mjs examples/source/D01.fold -o one.pptx --strict
node bin/fold.mjs examples/research.book -o brief.pptx --strict
node bin/factor.mjs examples/research.book -o inferred.book bytes
node bin/fold.mjs examples/bound.fold --data examples/tables.json -o same.svg --strict
```

Source order is slide order. The CLI accepts one program from standard input as
`-` and writes to `-o`. Supply one input for SVG, JSON, Fold and Tags, or up to 500
inputs for PPTX. A multi-page `.book` must be named explicitly, can use up to 64 pages and requires a PPTX destination. A JSON output includes the visible scene and separate provenance.
Passing `--strict` blocks writes on compiler warnings. The tool writes the
specified destination, so choose a fresh path for personal edits.

## Study

Install Graphviz with the `dot` command and the standard `patch` command. The latter
is only needed to reconstruct the historical first read.

```sh
npm ci --ignore-scripts
npm test
npm run verify
npm run replay
npm run pilot
npm run bench
node research/verify.mjs artifacts/benchmark
npm run antv
npm run edits
npm run stress
npm run sensitivity
npm run components
node bin/factor.mjs examples/research.book -o token-result.book tokens
```

* `verify` decodes 225 exact programs, recalculates input, output and guide lengths,
  confirms every corresponding visible scene and SVG, checks the serialized summaries,
  reads comparison labels and relationships, replays 45 patches and reconstructs both decks.
* `replay` copies a minimal file set to a fresh subdirectory of `artifacts/`, applies
  the small historical patch there, verifies frozen file digests and compares both
  versions against the preserved JSON. It needs no Git history. It never modifies
  the working compiler. The original and corrected records differ on H08 only.
* `bench` writes new files to `artifacts/benchmark/`. The measurement uses 5 warm-ups
  and 21 observed iterations. Machine, font and runtime differences affect timing.
  Graphviz runs in a separate process. The original `results/` is left untouched.
* `antv` and `edits` write independent supplemental measurements. The AntV adapter
  uses server-side rendering. It inspects the SVG text without loading external
  font instructions. The trial tool does not fetch resources or submit prompts.

* `stress` records boundary cases including silent failures. `sensitivity` prices
  an alternate tokenizer, gzip batches, compiler modules and retry thresholds.
* `components` measures structural and refined (literal subgroup) extraction
  separately. The CLI's default search uses the refined strategy. The candidate
  list is bounded, and the no-op fallback is the fully inlined program. The
  original hand-written version can be shorter than both alternatives.
* `npm run verify` also checks the two supplemental component logs, the recorded
  AntV content checks and the trial runner's pricing of a failed answer followed
  by a successful one. For independent renderer runs, use the separate commands.

## Future authoring trials

```sh
node research/trial.mjs H03 fold
node research/trial.mjs H03 fold examples/source/H03.fold
node research/trial.mjs D01 bound examples/bound.fold
```

With no paths the tool prints a single guide and neutral brief. With answer paths
it evaluates **all** supplied attempts, charging the complete guide and task input
per attempt plus the actual returned strings (including trailing whitespace).
Use independent authors or fresh contexts and hold the method assignment fixed
before viewing any examples. Record time, repair prompts, tool messages and model
usage separately if your process includes them. A reissued identical prompt with
no feedback is the only retry policy this helper prices. Use one new, unpublished
split for a blinded study. Existing tasks are public.

Exact appearance is evaluated against the saved reference and requires identical
visible marks. The brief may allow other valid designs. A separate contract result
is available for Fold and Tags with provenance. It is a proxy, not an equivalence
proof. The tool has no network calls, no paid API integration and no model telemetry.

## Optional browser and Office audit

Use a Python 3.12 environment with [the recorded package versions](../tools/requirements.txt),
LibreOffice Impress, Poppler (`pdftotext`, `pdftoppm`) and a local Chromium. For
font comparisons install Liberation Sans and Serif, and Noto Sans CJK SC. Supply
a local browser executable using `FOLD_CHROMIUM` or use Playwright's normal
Chromium installation.

```sh
python3 -m pip install -r tools/requirements.txt
python3 -m playwright install chromium --only-shell
node --input-type=module -e "import {gallery} from './corpus/all.mjs'; import {render} from './tools/render.mjs'; render(gallery,'artifacts/all')"
python3 tools/office.py artifacts/all
python3 tools/contact.py artifacts/all/gallery.pdf
node tools/brief.mjs
python3 tools/office.py artifacts/brief
python3 tools/edit_check.py
python3 tools/lab_qa.py
python3 tools/paper.py
```

Run Office checks in a fresh output directory. The rendering helper writes one scene
JSON, one annotated SVG and two authoring syntaxes per case, plus the deck. The
Office audit verifies native shapes and positions, rejects external links and images,
renders with an isolated office profile, and compares 1440 × 810 browser and PDF
rasters. It ignores a possible 1 px rounding border. The contact sheet is optional.
The lab test loads the local file and exercises live data, source changes, errors,
navigation, both languages, downloads, layout and responsive widths. It fails on
unexpected network requests. The screenshots it writes are local inspection aids.

The brief command renders all pages of the Chinese research manuscript.
Its audited PDF appears as `artifacts/brief/gallery.pdf`. The included
[reading copy](../examples/research.pdf) has PDF creation metadata and may
differ in bytes. The PPTX and offline HTML builds are deterministic. The edit
check changes a real text run and a custom geometry in a separate copy, reopens
the package and inspects the independently rendered PDF. The changed copy
deliberately has inconsistent narrative text to illustrate the limits of a
direct shape edit. It is excluded from the source distribution.

The PDF tool uses the local report, stored measurements and two regenerated SVG
revisions. It uses the Chromium print engine to typeset 16 A4 pages, checks each
block for overflow, prevents any dependency on fetched assets and verifies
selected numbers in the PDF text. The result is `artifacts/report/Fold-Research.pdf`.
It is a reading copy. Use [REPORT.md](../REPORT.md) for links to local evidence.
The PDF layout intentionally depends on the report's block boundaries. Recheck
pagination whenever you add, remove or reorder paragraphs.

## Optional XML schema validation

The [schema audit](../tools/schema_check.py) takes the original ZIP downloads
of [ECMA-376](https://ecma-international.org/publications-and-standards/standards/ecma-376/).
Use fifth-edition Part 2 (December 2021) and Part 4 (December 2016). Keep both
outer ZIP archives intact. The tool neither fetches schemas nor extracts files
to disk. It uses lxml with a local, in-memory resolver. The following example
assumes you saved the two published archives in `artifacts/schema`.

```sh
python3 tools/schema_check.py artifacts/schema/part2.zip artifacts/schema/part4.zip
```

The [recorded results](../results/schema.json) include SHA-256 identifiers of
the two nested schema archives. Across the three example decks, 62 PresentationML
or DrawingML parts, 62 relationship parts and 3 content-type records validated.
All 115 relationship targets resolved within their packages. Each part was also
checked against a deliberately invalid copy held in memory. This checks
structural validity only. It does not establish PowerPoint rendering fidelity.

## Reference environment

The original audit used Python 3.12.16, LibreOfficeDev 26.8.0.0.alpha0, Poppler
25.03.0, Chromium 158.0.8127.0 and the versioned Python packages. These are
observations, not requirements to install a development office release. PowerPoint
desktop, Keynote and Google Slides were not tested.

The metric data in `src/widths.mjs` is already included. To derive it anew, run
`python3 tools/metrics.py` with Fontconfig and Liberation fonts installed.
Rebuilding font measurements may change wrapping. Run the tests again afterward.
