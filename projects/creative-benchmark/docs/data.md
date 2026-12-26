# Data card

**Release 1.0.0** includes ten original English commissions and thirty manually constructed JSON input objects. Each task has one desktop case, a second desktop variation and a small-screen case. A public deterministic generator can derive another version of the second object. All supplied values are synthetic.

## Inventory

- [Release manifest](../astra/manifest.json) records the task ID, version, license, source, entry filename, observed-case sizes, number of checks, participant-prompt digest and hashes for fixtures, specs and scoring code. Paths in its hash maps are relative to `astra/`.
- [Shared protocol](../astra/protocol.json) defines browser settings, delivery rules, common tests and labels.
- [Task directories](../astra/tasks) hold each `task.json` and three `cases/*.json` files. The executable probes are in [checks](../astra/checks).
- [Examples](../examples/reference) are original executable solutions. Each loads its primary fixture under the file protocol. [Control recipes](../examples/controls) identify a single reversible change and the intended failures. Their digests are [stored separately](../examples/sha256.json).
- A second [poster](../examples/alternate/afterlight/index.html) and its [source digest](../examples/alternate/sha256.json) serve as a positive control for a different solution to the same brief.
- [Calibration](evidence/calibration.json) and [gallery capture](evidence/gallery.png) come from running the reference implementation through the public runner. The capture only shows the project’s own demo.

## Origins and rights

The names of events, workshops, landscapes and bids are fictional. Tide observations, prices, routes, dates and ledger rows were written for testing. They represent neither actual field measurements nor actual organizations. No personal records, scraped submissions, external illustrations, fonts, private screenshots or copyrighted benchmark examples are included. Markup-like strings in the ledger are synthetic literal-rendering cases.

The [MIT license](../LICENSE) covers the supplied source, fixtures, prompts, control recipes, original example art and documentation. Participants retain responsibility for the rights to artifacts they supply. Review submissions and captures before sharing, especially if an artifact embeds identifying material.

The Python packages and browser are installed separately under their own licenses. See [Playwright for Python](https://pypi.org/project/playwright/1.62.0/), [Pillow](https://pypi.org/project/pillow/13.0.0/) and the [runtime dependency pins](../requirements.txt). Examples have no runtime dependency beyond a browser. System font selection may change rendering across machines.

## Selection and limitations

The commissions cover visual identity, interactive state, communication, procedural construction and error recovery. They were designed together with their checks and known-good solutions. This encourages coverage of anticipated failure modes and creates the risk of overfitting to the authors’ choices. The example run is calibration only.

The suite is small, English-language and web-only. It favors agents that can use HTML, JavaScript, SVG and Canvas and follow a detailed element contract. It does not measure all forms of open-ended creativity, sustained product development, natural-language collaboration or actual accessibility across assistive technologies. Publication exposes solutions and tests. Report prior exposure and reserve new commissions for high-stakes comparisons.
