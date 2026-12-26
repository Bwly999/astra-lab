# Contributing

Use Node.js 18 or newer. The CLI and offline demo have no production dependencies. Run `npm test` after changes. If you change code included in the demo, run `node tools/bundle.js` first. Keep `index.html` reproducible from the source tree. The browser test setup is in the [README](README.md#verify-and-extend).

## Where to work

| Area | Source |
| --- | --- |
| Queue generators and random streams | `src/corpus.js` |
| Independent feasibility checks and tiny exact solver | `src/audit.js` |
| Priority language, baseline dispatch, sweeps | `src/policy.js` |
| Selection, experiment stages, replay, reduction | `src/lab.js` |
| Paired metrics and resampling | `src/metrics.js` |
| Browser components and styling | `web/` |
| Independent cross-language checks | `tools/oracle.py` |
| Offline entry point tests | `tests/browser.py` |

## Adding a feature or baseline

Define the inputs available at decision time and a deterministic tie rule. Keep the language bounded. Extend the independent implementation and include a fixture or property test with a directly recomputable answer. If work per candidate changes, provide a fair control and report runtime separately.

## Changing the experiment

AE-1 is a recorded experiment. A change to data generation, search, scoring, selection or reporting should have a new version and retain earlier evidence. Describe the new hypothesis and evaluation budget before examining a fresh holdout. Distinguish search-seed variability from data-seed variability. Report negative results and counterexamples as well as gains.

Use synthetic or explicitly redistributable instances. Keep machine-specific paths, credentials, local settings, generated browser profiles and unrelated data out of contributions. The demo should work with network access disabled.
