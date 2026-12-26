# Freeze and evaluation plan

This checkpoint fixes the compiler (`src/`), both corpus recipes, the development
catalogue, guide strings, quality and relation checks, and first-read script.
The first seed is an unsigned 32-bit draw committed separately. The primary split
is exactly 12 instances from that seed. For sensitivity only, use 100 additional
seeds at successive unsigned offsets of 2654435761. Variants share recipes, so
they do not increase the number of independent task families.

The exact track includes objects, tuples with a palette, bounded pattern inference,
the two surface languages, external table bindings, and installed Mustache presets
when matched. For preset matching we normalize optional page style and option order,
erase table rows and prose, and retain topology, component names, call structure,
gap/padding and option names. Residual drawings are not supported by the catalogue.
Report unsupported cases explicitly. Collapse guides to a one-time charge for a warm
session and count the complete reference for cold totals. Separately account for
the authored decoder source in bytes. Report estimated o200k_base tokens on
literal strings, at least five warm-ups and 21 timings for in-process decode+SVG
and native export. Time DOT separately, including its local process.

The different-appearance track includes every single-view brief without extra
narrative/drawing except the free-form ledger. Vega-Lite handles charts and matrices,
Graphviz handles directed and sequential diagrams. Count literal SVG labels with
multiplicity, check data-to-label assignments through Vega output attributes and
directed DOT edge titles. These are weaker checks than the exact-track geometry
observer. Do not pool these with exact compression. Report mismatches.

A reference list of guides is a costed reminder for a hypothetical author familiar
with the runtimes. We did not measure how many examples a model would need to learn
a language. The same neutral, structured task brief is counted in each comparison.
There is no claim the brief alone uniquely determines exact coordinates.

## Reproduce the first read

Use the frozen tree identified in `corpus/seed.json` plus that file, install
locked dev dependencies with `npm ci --ignore-scripts`, and run
`node research/first.mjs`. Results go to stdout. The separate random draw,
first read and any post-freeze work have their own commits.
