# Codebase Atlas

[简体中文](README.zh-CN.md) · [Offline demo](examples/tidepool.atlas.html) · [Example JSON](examples/tidepool.atlas.json) · [Graph format](docs/graph.md)

**Which files could a change reach, and through which imports?** Codebase Atlas turns a local Python, TypeScript or JavaScript project into one interactive HTML file. Follow an import to its line number, step through a cycle, or compare the shortest path to a dependency before and after a commit. The viewer runs from disk without a server, account or network connection.

![Tidepool in Codebase Atlas. Directory islands surround a selected forecasting module. The inspector shows outgoing imports and their source lines.](docs/tidepool.jpg)

## Try it in a minute

Download [`tidepool.atlas.html`](examples/tidepool.atlas.html) using **Download raw file**, then open the saved HTML in a browser. The fixture and its two Git revisions are original to this project.

1. Click **Path**. Enter `app/dashboard.tsx` and `shared/clock.js`. The four-step route goes through `forecast.ts`, `cache.js` and `keys.js`. Each step includes the consumer’s import line.
2. Select **Map**, search for `shared/units.ts` and click **Trace impact**. Both revisions have four dependents. Their identities changed. `chart.tsx` is reachable only before the edit and `adjust.ts` only after it. Click either one to see the evidence in the correct revision.
3. Open **Diff** to inspect three new and two removed import pairs. **Cycles** walks the closed route between `currents.ts` and `swell.ts`.
4. Select `engine/forecast.ts`, open **Symbols**, then click `forecast`. Follow the possible call to `meters`. Amber dashed edges are name-based guesses. Only local imports participate in paths, cycles and impact.

## Generate an atlas

Use **Python 3.10+** with a supported Tree-sitter wheel. Git is needed for comparisons. From a trusted checkout of Codebase Atlas, create an isolated environment and install the scanner.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install .
codebase-atlas scan examples/tidepool -o map.html --json graph.json
```

On Windows, activate the environment with `.venv\Scripts\Activate.ps1` in PowerShell. Open `map.html` directly. To analyze another local project, pass its directory to the installed command.

```sh
codebase-atlas scan ../my-project -o project.html --name "Project"
codebase-atlas scan ../my-project --include 'src/*' --exclude '*.test.ts' -o core.html
codebase-atlas diff ../my-project HEAD~1 HEAD -o review.html --json review.json
```

- `scan` reads the working directory, including untracked files that pass the filters. `diff` reads two committed trees. It leaves the checkout untouched and ignores uncommitted changes.
- Repeat `--include` for alternatives. Any `--exclude` match wins. Quote patterns for the shell. Matching is case-sensitive against the entire relative path, and `*` also matches slashes. A leading `**/` also matches at the root.
- Outputs default to `atlas.html`. Existing destinations require `--force`. Use `--name` to replace the directory name in the report.
- Use `codebase-atlas scan --help` or `codebase-atlas diff --help` for resource limits.

## Explore

| Goal | Controls |
| --- | --- |
| Understand a directory | Switch **Files / Modules**. Pick a module to inspect its incoming and outgoing relationships and drill into its files. |
| Navigate | Drag to orbit in 3D. Shift-drag to pan. Drag to pan in 2D. Use the wheel, pinch or `+` / `-` to zoom. Press `F` to reset. |
| Inspect one dependency | Click a linked file to follow it. Click its `L#` button for the import specifier, binding names and type-only status. |
| Find files | Press `/`. Try `lang:ts -dir:tests`, `sym:forecast`, `is:cycle`, `is:changed` or `is:unavailable`. Terms combine with AND. |
| Reduce clutter | In **Layers**, focus the selected neighborhood or hide links. Toggling type-only imports recomputes the analysis. |
| Check coverage | Open **Coverage** to distinguish syntax failures, skipped paths, unresolved targets and bare imports. |
| Use a phone | Open the file drawer from the top left. Tap a tower or use the lower detail button. Tap **中文** for the Chinese interface. |

The 3D map projects real world coordinates and a movable camera onto a canvas. Each island represents a directory. Tower height uses a logarithmic line-count scale. The 2D view collapses strongly connected components for ranking, then draws individual files in dependency layers. Both layouts use the same evidence.

## What the scanner knows

| Input | Extractor | Indexed evidence |
| --- | --- | --- |
| `.py`, `.pyi` | Python `ast` | Imports, aliases, relative packages, classes, functions, methods, common type guards |
| `.ts`, `.tsx`, `.mts`, `.cts` | Tree-sitter TypeScript / TSX | Declarations, imports, re-exports, type-only imports, literal dynamic imports, common require patterns |
| `.js`, `.jsx`, `.mjs`, `.cjs` | Tree-sitter JavaScript | ESM, CommonJS, JSX and local declarations |

The file path and syntax are observed. Resolving a target uses documented path rules. Inferred calls require a matching local declaration or import binding. Dynamic dispatch, generated files, package export maps, custom compiler aliases, arbitrary import hooks and runtime behavior can remain unknown. A missing path means **no path in the indexed graph**.

Impact walks reverse imports from one file or all changed files. It searches each revision independently. This prevents an old edge and a new edge from creating a route that never existed. Renames appear as deletion plus addition. Pair-level differences describe mapped dependencies, so check coverage before interpreting a disappearance.

## Safety and scale

The scanner reads files as data. It does not run builds, import the subject’s modules, load project plugins, install project dependencies, or follow scanned symlinks. Git comparisons use an isolated Git control directory and local objects. Use a stable checkout and a trusted Git executable. See the [input boundaries](docs/graph.md#input-boundaries) before processing unfamiliar material.

**Review reports before sharing.** The HTML and JSON contain relative paths, symbol and binding names, import metadata and possibly commit IDs. They omit source listings and Git author details. Metadata can still be sensitive. Check the project’s license and permissions before redistribution.

Default limits are 3,000 supported files, 512 KiB per file and 32 MiB per snapshot. Larger maps start at directory level and bound visible detail. Search and graph queries still use the complete indexed snapshot. See [measured performance and validation](docs/validation.md) for the limits and fixtures.

## Development

```sh
python -m pip install -e '.[test]'
python scripts/demo.py
python -m unittest discover -s tests -v
node --test tests/graph.test.cjs
python scripts/check_schema.py
```

Node.js 18+ is used only for the graph tests. Browser tests, opt-in public-source checks and benchmarks have [separate instructions](docs/validation.md). The frontend has no build step or runtime CDN dependency.

## Related work

[Madge](https://github.com/pahen/madge) visualizes module dependencies and cycles. [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) supports dependency rules and reports. [CodeCharta](https://codecharta.com/docs/overview/introduction/) maps code metrics into a 3D city and compares snapshots. Atlas focuses on a portable review workflow with paired revision graphs, navigable source-line evidence and explicit uncertainty for calls.

[MIT license](LICENSE). All Tidepool source and demo images are original. The scanner depends on separately distributed open-source Tree-sitter packages.
