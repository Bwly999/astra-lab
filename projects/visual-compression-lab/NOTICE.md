# Origin and licensing notes

The compiler, compact language, presets extracted from its development syntax,
browser UI, measurement scripts, tasks, original artwork and documentation are
released under the [MIT license](LICENSE). The benchmark data are synthetic. The research
briefing uses measurements from this project. The work contains no customer data,
private slide collections, photographs, external brand marks or downloaded
illustrations. No third-party
font binaries, templates, implementation source or tokenizer rank tables are bundled
in the standalone studio. The measured text of the benchmark programs and the
project's own rendered comparison examples are included.

## Tools used to run comparisons

These are development dependencies fetched at installation, with their own licenses.
Versions and license declarations are recorded in [the lockfile](package-lock.json).
The benchmark and the after-the-fact supplemental trials are separate.

| Software | Version in the study | License and role |
|---|---|---|
| [Vega-Lite](https://github.com/vega/vega-lite/blob/main/LICENSE) | 6.5.0 | BSD-3-Clause, actual chart grammar |
| [Vega](https://github.com/vega/vega/blob/main/LICENSE) | 6.4.5 | BSD-3-Clause, comparison SVG renderer |
| [Mustache.js](https://github.com/janl/mustache.js/blob/master/LICENSE) | 4.2.0 | MIT, installed-template experiment |
| [js-tiktoken](https://www.npmjs.com/package/js-tiktoken/v/1.0.21) | 1.0.21 | MIT per installed package metadata, offline token estimator. See also [upstream tiktoken](https://github.com/openai/tiktoken/blob/main/LICENSE) |
| [AntV Infographic](https://github.com/antvis/Infographic) | 0.2.20 | MIT, supplemental syntax and SSR check. Generated font links are never loaded or shipped |
| [jsdiff](https://github.com/kpdecker/jsdiff) | 10.0.1 | BSD-3-Clause, offline edit-script construction |
| [Graphviz](https://graphviz.org/license/) | dot 2.42.4 | Local CLI, installed package declares EPL-1.0 for core files. The executable is not redistributed |

The installed licenses for Vega, Vega-Lite, Mustache, AntV and jsdiff were checked
against their packages. The dependency tree is excluded from the source archive.
The standalone page contains no Vega, Graphviz or AntV execution engine. It displays
fixed, locally generated comparison output for Vega and DOT and records AntV
programs and text checks only. The references in the report are prior work, not
embedded implementations.

An optional structural audit reads the fifth-edition Part 2 and Part 4 archives
of [ECMA-376](https://ecma-international.org/publications-and-standards/standards/ecma-376/).
The specification, its schemas and source archives are excluded from this project.
The reference URLs, schema archive digests and validation counts are included.

## Typography and validation

[Fabricated test strings](corpus/development.mjs) and synthetic geometric marks are
original. Numeric character advances were measured from local
[Liberation fonts](https://github.com/liberationfonts/liberation-fonts) with
[the measurement script](tools/metrics.py). Liberation and
[Noto CJK](https://github.com/notofonts/noto-cjk) font files used in testing carry
the SIL Open Font License 1.1. Fonts named in CSS and DrawingML resolve on the
reader's system. No standalone font files are distributed. Font substitution may change fit.

Optional QA uses separately installed python-pptx (MIT), Playwright (Apache-2.0),
Pillow (MIT-CMU), NumPy and lxml (BSD-style), Chromium, LibreOffice and Poppler.
The Python package versions are listed [here](tools/requirements.txt). These
validation programs are not included in the standalone page or repository.
The local QA browser came from the `@sparticuz/chromium` test distribution. No
browser binary is redistributed. Both PDFs are generated documents. Their embedded font subsets come from
installed open fonts with document embedding
permitted under the SIL Open Font License.
