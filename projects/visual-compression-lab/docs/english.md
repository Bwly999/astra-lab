# Fold · Visual Compression Lab

A dependency-free slide compiler with two authoring syntaxes, bounded layout,
data bindings, a small mark grammar, explicit local vector geometry, and an
offline PowerPoint writer. The experiment asks how much structure an author
can leave to a reusable decoder without changing the visible result.

[Offline studio](../lab.html) · [31 editable slides](../examples/gallery.pptx) ·
[Chinese briefing](../examples/research.pptx) · [Briefing source](../examples/research.book) ·
[Changes](../examples/revisions.pptx) · [Protocol](../research/PROTOCOL.md) ·
[Evidence](../results/evidence.json) · [Results](../results/summary.json) · [Illustrated report](Fold-Research.pdf)

Save the HTML file locally, open it, then select **EN**. Change the first wait
time from 18 to 22. The other bars rescale and the summary recomputes. Click a
mark to select its source line. Switch between Fold and Tags, inspect compiler
regions, and download the result. No server, external fonts or web requests are
required. Reloading clears edits.

```text
@q Quay 18 | Hill 14 | Market 8 | Orchard 4
page linen TRANSIT "The longest wait is at the quay" Simulation
  row 8:5 gap=54
    plot bar @q unit=" min" hot={q.imax.2} caption="Wait by stop"
    panel deep
      stat "{q.span.2} min" "Gap between stops" "Start the next trial at {q.argmax.2}."
```

Use Node 22+ in this project directory.

```sh
node bin/fold.mjs examples/source/H08.fold -o example.pptx --strict
node bin/fold.mjs examples/source/D14.fold -o section.svg
node --test test/*.test.mjs
node tools/build.mjs
```

## Findings

On 12 generated holdouts, 1,769 estimated output tokens in Fold reproduced
the exact ordered marks of 10,576 tokens of inferred-repeat geometry, 16,484
tokens of packed tuples or 28,779 tokens of primitive JSON. Using tags on the
same semantic tree took 2,330. The advantage over inferred repeats fell from
5.98× to 1.78× with a common brief and a format guide in every request. The
cold total for tags was 8,484 vs 8,331 for Fold. With an existing semantic
language, invest in relations and shared rules before changing punctuation.

A catalog of 13 development-only Mustache templates covered 7/12 holdouts
and beat Fold on output length on all seven. In the opposite direction, given
three hand-built artboards, a post-hoc translation synthesizer only beat
inferred repetition on the regular weave. The two irregular illustrations
were cheaper as packed patterns.

The first frozen observer passed 11/12. It misread a right-hand line chart
as a required statistic. The corrected observer passed all 12 without changing
the renders. A further 1,200 parameter variations share the same recipes.
Design families were known in advance. These are encoder and renderer checks,
with no claims about private reasoning tokens, human preference, model retries,
or an external population of slide designs.

The semantic set contains 601 native text boxes and 729 native geometric
shapes, all verified in the exported package with python-pptx. A separate
LibreOffice-to-PDF and Chromium check found no missing text runs or detected
text intersections. PowerPoint desktop was not run. Charts consist of
editable grouped vectors without an embedded workbook.

The **Deck** tab is the 10-slide Chinese briefing written as one Fold manuscript.
Edit the shared motif in the first lines or select **Factor**. An offline greedy
search tests reusable subtrees and rejects changes to the visible marks. On 16
near-identical pages, the estimated output fell from 2,512 to 1,470 tokens.
On 12 varied pages, it stayed at 1,788. These are post-hoc manuscript studies
with separator costs, reported independently of the single-page benchmark.
For details see [the plan](../research/COMPONENTS.md) and [the final measurements](../results/subgroups.json).

For the full study see [the report](../REPORT.md), [the first read](../results/first.json),
[the correction](../results/corrected.json), and [the control protocols](../research/FREEZE.md).
For a fresh measurement, install Graphviz and Node dependencies with
`npm ci --ignore-scripts`, then run `npm run verify`, `npm run replay` (also needs
`patch`), and `npm run bench`. The latter writes to `artifacts/benchmark`.
`npm run antv` and `npm run edits` are separate post-freeze experiments.
See [licenses and attribution](../NOTICE.md).
