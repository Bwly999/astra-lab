# Validation and limits

[Guide](../README.md) · [Graph format](graph.md) · [Tidepool data](../examples/tidepool.atlas.json)

## Reproduce the original map

Install from this checkout in a virtual environment. The installed `codebase-atlas` program must be on `PATH`. Its three runtime dependencies are pinned in `pyproject.toml`. The browser needs no packages.

```sh
python -m pip install -e '.[test]'
python scripts/demo.py
python -m unittest discover -s tests -v
node --test tests/graph.test.cjs
python scripts/check_schema.py
```

`scripts/demo.py` creates a disposable repository, writes the original Tidepool files, commits two deterministic revisions and invokes the real CLI. The default destination is `examples/tidepool.atlas.html` with paired JSON. Use `--keep` with a new directory to inspect the fixture history.

```sh
python scripts/demo.py --keep .work/tidepool-history --output .work/demo.html
codebase-atlas diff .work/tidepool-history HEAD~1 HEAD --name Tidepool -o .work/review.html
```

| Check | Before | After |
| --- | ---: | ---: |
| Synthetic commit prefix | `cd05dba` | `6af6d43` |
| Files parsed | 22 | 22 |
| Directories | 6 | 6 |
| Unique local dependency pairs | 28 | 29 |
| Linked call candidates | 20 | 21 |
| Dependents of `shared/units.ts` | 4 | 4 |

The after snapshot has 24 local pairs when type-only imports are excluded. `app/chart.tsx` stops importing `shared/units.ts`. `engine/adjust.ts` starts importing it. The file delta consists of one addition, one deletion and four modifications. The pair delta has three additions and two removals. The two-file import cycle is intentional.

`tests/test_demo_cli.py` declares the complete expected topology by hand. The fixture is not executed. The tests regenerate the report, compare the committed artifacts byte for byte, exercise packed Git refs and check that uncommitted edits and invalid checkout configuration do not affect a committed scan.

`tests/test_scanner.py` checks all ten supported suffixes, aliases, type guards, ambiguous paths, skipped entries, unreadable syntax, byte limits, escaping and symlinks. `tests/graph.test.cjs` exercises the same pure graph engine embedded in the viewer, including a 10,000-node chain and a counterexample where a union of revision graphs would invent a path. `scripts/check_schema.py` validates the JSON Schema and also checks cross-file references, line ranges, definition parents, call bindings and change membership.

## Browser checks

The optional suite uses Python Playwright with Chromium. Install the browser once or pass an existing executable via `--browser`.

```sh
python -m pip install playwright
python -m playwright install chromium
python scripts/check_ui.py
```

The browser context is offline. The suite opens the saved HTML via `file:`, checks camera movement and pointer picking, follows imports and symbols, switches evidence layers and languages, tests paths, cycles and real before/after routes, and verifies the downloaded JSON. It also renders empty and malformed fixtures and verifies that text resembling HTML cannot take over the document.

The recorded run used Linux, Python 3.12.16, Git 2.56.1, Node.js 24.24.0 and headless Chromium 158. Desktop and drawer layouts were checked at 1280×720, 1024×768, 800×800, 720×900, 430×932, 390×844 and 320×640. The README images came from the generated Tidepool page at 1440×920. Browser emulation does not validate physical touch hardware or other browser engines.

## Opt-in public source checks

```sh
python scripts/check_public.py
```

This is the only test that downloads external sample code. It fetches fixed releases, verifies their pinned digests and reads selected source and license files into temporary directories. It invokes the scanner without importing or executing those packages and discards both their contents and generated reports. Neither upstream source nor derived reports are bundled here.

| Public release | License | Files parsed | Local file pairs | Required edges checked |
| --- | --- | ---: | ---: | ---: |
| [PyPA packaging 25.0](https://pypi.org/project/packaging/25.0/) | [Apache-2.0 or BSD-2-Clause](https://github.com/pypa/packaging/blob/25.0/LICENSE) | 16 | 26 | 2 |
| [d3-array 3.2.4](https://www.npmjs.com/package/d3-array/v/3.2.4) | [ISC](https://github.com/d3/d3-array/blob/v3.2.4/LICENSE) | 61 | 104 | 2 |

Counts apply to the Python files in the wheel and the JavaScript `src/` directory in the npm release. These smoke tests verify a small set of known dependencies. The exact edge assertions and checksums are in the script.

## Performance

```sh
python scripts/benchmark.py
python scripts/benchmark.py --sizes 300 --body-lines 80
```

The generator creates three deterministic chains of Python, JavaScript and TypeScript files across directories of 25 files. It checks every parse status and counts all local pairs and linked calls. Measurements include a fresh CLI process, file reads, parsing, graph linking and writing both JSON and HTML. They exclude fixture creation and browser rendering. The following medians come from three serial runs on one shared Linux machine. Source size and structure affect actual throughput.

| Files | Extra statements per file | Input KiB | HTML KiB | Median seconds |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 0 | 11.5 | 197.9 | 0.100 |
| 1,000 | 0 | 116.3 | 699.8 | 0.299 |
| 3,000 | 0 | 349.4 | 1,815.0 | 0.653 |
| 300 | 80 | 531.8 | 310.6 | 0.559 |

A 3,000-file synthetic map was opened offline and searched down to its final file. Its overview used 120 module nodes. A long chain exercises graph traversal, while a dense graph or one large generated file imposes different costs.

| Limit | Default | Behavior |
| --- | ---: | --- |
| Selected source files | 3,000 | `--max-files` up to 10,000 per snapshot. Exceeding it stops the command. |
| Source file size | 512 KiB | `--max-kib` up to 2,048. Oversized files retain a path with `too-large` status. |
| Total selected bytes | 32 MiB | `--total-mib` up to 128. Files that do not fit in sorted order retain `budget` status. |
| Directory or Git tree entries | 200,000 | Stops the command. A Git tree listing is also capped at 48 MiB. |
| Parser tree size per file | 80,000 nodes | Larger trees produce `syntax-limit`. This check happens after parsing. |
| Declarations, imports, bindings and call sites | 120,000 | Stops the command per snapshot. |
| Git metadata | 16 MiB packed refs, 1 million object store entries | Larger stores and Git subprocesses exceeding 60 seconds are rejected. |

The viewer starts in module mode above 320 files. It displays at most 180 directories or 320 individual files at a time. Large file views prioritize an analysis result or a two-hop neighborhood. The optional neighborhood switch narrows a normal file view to direct neighbors. The viewer limits background import strokes to 1,000 and normally draws up to 800 call pairs. Selected, hovered and highlighted edges can exceed those stroke budgets. Rendering limits do not discard indexed records. Use search and the inspector to reach omitted details.

An incomplete scan can understate reachability. Narrow the project with `--include` or `--exclude`, review coverage on both sides of a comparison, and avoid treating static paths as a test or runtime trace.
