# Reading a Codebase Atlas graph

[Guide](../README.md) · [JSON Schema, draft 2020-12](graph.schema.json) · [Complete example](../examples/tidepool.atlas.json)

The top-level `schema` identifier is `codebase-atlas/1`. A `scan` sets `base`, `changes`, `otherChanges` and `head.commit` to null. A `diff` contains two independent snapshots with full local commit IDs. An empty change array means Git reported no changes to the mapped paths. A null change array means history was not requested.

`generator` records the scanner version. `name` is the report label. `limits` stores numeric source budgets in bytes and files. `filtered` records whether user-supplied file filters were present. The filters themselves are omitted.

## Identity and direction

All identifiers refer to one snapshot. File IDs are unique, sorted, case-sensitive relative POSIX paths. A directory ID is the containing directory of a file, with `.` for files at the scan root. A module aggregates files in that exact directory. It is a navigation aid and makes no claim about package or deployment boundaries.

| Entity or relation | Representation | Meaning |
| --- | --- | --- |
| File | `snapshot.files[]` | `path`, `module`, `language`, `lines`, `bytes` and `status` |
| Definition | `file.symbols[i]` | Identifier, declaration kind, source range and explicit export aliases when available |
| Definition parent | `symbol.parent` | Earlier symbol index in this file, or null for a top-level declaration |
| Import evidence | `file.imports[i]` | Consumer line, syntax kind, literal specifier when available, binding names, type-only flag and resolution result |
| Local dependency | `file.path → import.target` | Static import evidence linked to a path in the same snapshot |
| Candidate call | `file.calls[i]` | Consumer symbol `from` calls a possible `target` file and symbol `to` at `line`. `confidence` is always `inferred`. |
| Change | `changes[]` | `path` and `added`, `deleted` or `modified`, based on Git object ID and regular file mode |

Lines are 1-based and inclusive. Indices are 0-based. `call.from` can be null for file-scope calls. `call.via` is the index of the source file’s import when the binding came from an import. A null `via` indicates an unqualified local match. `to` indexes the target file’s symbols. Indices may change between revisions. Use paths and declaration names for human comparison.

### Example

The following records are shortened for readability. In Tidepool, the first import of `engine/forecast.ts` names `meters`. The same file contains a call with that name on line 9.

```json
{
  "path": "engine/forecast.ts",
  "imports": [
    {
      "line": 1,
      "kind": "import",
      "specifier": "../shared/units",
      "target": "shared/units.ts",
      "resolution": "local",
      "typeOnly": false,
      "bindings": [{ "name": "meters", "local": "meters", "typeOnly": false }]
    }
  ],
  "calls": [
    {
      "line": 9,
      "name": "meters",
      "from": 0,
      "target": "shared/units.ts",
      "to": 0,
      "via": 0,
      "confidence": "inferred"
    }
  ]
}
```

The import and its binding are syntax facts. The file target follows an explicit local path rule. The name match supports a possible call. Runtime execution and dispatch are unknown.

## How resolution works

- **JavaScript and TypeScript.** Parse ES imports and exports, literal dynamic imports, TypeScript import assignments, common literal `require` calls and common CommonJS exports. Try an exact supported relative path first. If a requested `.js`, `.jsx`, `.mjs` or `.cjs` file is absent, try corresponding TypeScript source extensions. Extensionless imports try source files, then directory `index` files. Multiple matches at one priority remain ambiguous. Package aliases, export maps, `tsconfig` remapping and bundler-specific behavior are not evaluated.
- **Python.** Resolve dotted absolute names against the project root and `src/`. Resolve leading dots within the package hierarchy, including a package scanned directly when its root contains `__init__.py` or `__init__.pyi`. Try module and package initializer forms, preferring `.py` over its `.pyi` stub. For `from p import q`, a concrete `p/q.py` can be the dependency. If a package also defines `q` as an indexed declaration, the result is ambiguous. Python emits separate evidence records for individual imported names. Import hooks, custom source roots, wildcard binding expansion and runtime package initialization side effects are not modeled.
- **Type-only links.** Explicit TypeScript type imports, all-type named imports, declarations in `.d.ts`, `.d.mts`, `.d.cts` or `.pyi`, and imports under recognized `TYPE_CHECKING` guards are marked. A mixed import keeps its value dependency. This classification is syntactic and can differ from compiler output.
- **Possible calls.** Match direct names, simple aliases or a known namespace member to one indexed function or class. Imported calls require an export match. Known collisions and many shadowed names are suppressed conservatively. The analysis does not follow object instances, inheritance, runtime rebinding, arbitrary higher-order calls or long re-export chains. Methods can own call sites even when no dispatch target is inferred. `unlinkedCalls` counts observed call sites without a candidate.

`resolution` is one of the following values.

| Value | Interpretation |
| --- | --- |
| `local` | One mapped target. Its own syntax may be unavailable. |
| `external` | Bare or absolute module name with no known local mapping. This also covers some unrecognized aliases. Installation was not checked. |
| `missing` | No matching relative target. A filter or unsupported extension can cause this. |
| `ambiguous` | More than one plausible candidate. |
| `outside` | Resolution would leave the selected root. |
| `unknown` | Computed or unsupported form, including some escaped strings. |
| `redacted` | The specifier was withheld, for example a URL, absolute filesystem path or overly long string. |

Only `local` records carry a target. A missing specifier is represented by null. Names and relative paths are still metadata that can identify a project. Redaction is deliberately limited.

## Queries and changes

The browser groups records by ordered pair. A pair is type-only when every contributing record is type-only. Disabling this layer drops type-only records before building the adjacency lists. Paths, cycles and affected sets are recomputed. Hiding import strokes changes only the drawing. Inferred calls have a separate overlay and never enter import adjacency lists.

- **Path** uses breadth-first search from consumer to dependency. Equal-length choices are ordered by path. A zero-length path is valid when start and destination are the same indexed file.
- **Cycles** uses iterative Kosaraju strongly connected components. A single file qualifies only with a self-import. Selecting a member shows a real closed walk within its component. A component can contain several cycles.
- **Impact** traverses reverse imports from a single file or a sorted set of changed files. Each consumer retains its distance and next step toward a nearest seed. The displayed chain reads forward, so the line beside each step belongs to the consumer. Seeds are excluded from dependent counts.
- **Comparison** runs the traversal once in each snapshot. A dependent may be reachable before only, after only or in both. Counts in the snapshot switcher apply to the selected side. The list spans both sides. Selecting a one-sided result switches to its evidence. No traversal combines edges from different commits.
- **Diff** compares ordered file pairs and type-only status. Multiple statements for the same pair count once. Import renaming or line movement alone does not create a new pair. Git file changes are path-based, including mode changes. Renames appear as removal and addition. `otherChanges` counts changed paths absent from both mapped sets without listing those paths.

The graph algorithms are linear in indexed files plus local pairs, apart from deterministic ordering and display layout. Camera and search filters restrict drawing. Query results are based on the full indexed snapshot for the current type-only setting.

## Input boundaries

**Filesystem.** Scan only regular files with the [listed suffixes](../README.md#what-the-scanner-knows). Skip dot-prefixed entries, `__pycache__`, `node_modules`, `bower_components`, `vendor`, `venv`, `target`, `coverage`, `build`, `dist`, `out` and `site-packages`. Skip links, reparse points, special files, non-UTF-8 paths, path components with control or bidirectional override characters, backslashes and paths longer than 1,024 characters. This is independent of `.gitignore`. On systems supporting directory descriptors and `O_NOFOLLOW`, each scanner-opened path component is opened without following links. Other platforms inspect components before opening. Use a stable checkout without concurrent writers.

**Git.** Use a complete, local SHA-1 checkout with a regular `.git` directory. The scanner resolves simple refs, packed refs and commit IDs with optional `~N` and `^N` suffixes. It reads trees with [`git ls-tree`](https://git-scm.com/docs/git-ls-tree) and blobs with [`git cat-file --batch`](https://git-scm.com/docs/git-cat-file). The scanner creates an isolated temporary Git control directory. It never checks out files, runs a text conversion, reads the subject’s Git configuration or invokes a project build. The object store is checked for links, special files and alternates. Network protocols, lazy fetching and replacement objects are disabled. Linked worktrees, bare repositories, SHA-256 repositories, submodule contents and external alternates are unsupported.

**Output.** The report includes the built-in viewer, an inline stylesheet and encoded JSON data. A content security policy allows the hashed application script and stylesheet. Text derived from the graph goes into text nodes. The scanner does not embed source listings, absolute project roots, author profiles, commit messages or credentials from Git configuration. A report can still reveal relative paths, names, import strings and change history. Treat it like project metadata. Only open trusted generated HTML.

**Unavailable facts.** The status is `ok`, `binary`, `encoding`, `unreadable`, `too-large`, `budget`, `syntax-limit` or `parse-error`. Non-OK files retain their path and any known size or line count. Their lists of extracted facts are empty and `unlinkedCalls` is null. Incoming imports may still point at them. An absent definition or dependency on such a file is inconclusive. The parser accepts UTF-8 including an optional BOM. Python syntax support follows the interpreter running the scanner.

This reader provides no sandbox for adversarial inputs. Use current parser and Git releases and isolate resource-intensive or untrusted material appropriately. Native parser memory use and parsing time can vary significantly with source shape. See [validation and limits](validation.md).
