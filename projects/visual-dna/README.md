# Visual DNA

[中文使用说明](README.zh-CN.md) · [How measurement works](docs/method.md) · [Benchmark](docs/evaluation.md) · [JSON Schema](docs/visual-dna.schema.json)

Visual DNA is an offline workbench for turning a handful of visual references into an editable style recipe. Inspect spacing, color and typography, replace the words, then generate a new poster or slide. You can open the bench directly from disk. It needs no account, API, build step or runtime package.

![An original orange exhibition poster typeset by Visual DNA](fixtures/phase-shift.svg)

## Try it in a minute

1. Download and extract the source, then open **[index.html](index.html)** in a modern browser. If you have the standalone file, open **visual-dna.html** directly. Select **中文** for the Chinese interface.
2. Select **Compare**. The left or upper image is the original reference plate. The other is your new composition. The twelve library styles are hand-authored starting points.
3. Select **Research** in the Content menu. Open **Analysis**, inspect the evidence and try **Apply this suggestion**. **Match whitespace** tests artwork scales against the reference using your current words.
4. Change the palette, geometry, type or motif in **Adjust**. Use **All fields** to change every piece of text. The six formats include square, portrait, story and a 390 × 844 mobile canvas.
5. In **Code**, edit and apply the DNA JSON or copy SVG and JSX. **Export** downloads SVG, HTML, PNG at 2×, a React component, a PowerPoint slide, or a reusable JSON recipe.

On a phone, the bottom bar opens Styles, Canvas, Content, Design, Analysis and Code. On a keyboard, use `G` for guides, `F` for focus, `Esc` to leave a view and `Ctrl/⌘ Z` to undo.

## From reference to a new brief

![Tone Index reference, Canopy drift from inferred style, then the same research words in another style](docs/transfer.svg)

The first plate is an original study constructed from circles, rules and live type. The second uses the **Canopy drift** research brief and the measured plate’s inferred recipe. The generator draws a new orbital motif. The third reuses the same facts with another style.

In the [saved analysis](docs/example-analysis.json) the sample has **83.75%** background-like pixels. The declared title size is **160 px** with a **150.4 px** baseline step. The proposed two-part layout and font category are inferences. Matching artwork scale moves the new composition from 82.25% to 83.39% whitespace.

## Bring your own material

Use one to six images or pages you own or have permission to analyze. **Add references** accepts files and drag-and-drop. Each import replaces the local set. The first six deck pages fit within the shared selection limit. Select an imported thumbnail to inspect one page, or use **Apply combined DNA** for the set.

| Input | Evidence available | Limits |
| --- | --- | --- |
| PNG, JPEG, WebP | Pixel colors, spacing, balance, regions and repeated geometry | Still images, 24 MP and 16,000 px per edge |
| SVG | Pixel evidence plus explicit text declarations, including supported inherited attributes | Simple geometry, text and gradients, up to 2 MB |
| PPTX | Approximate page rendering, positioned text, basic shapes and supported embedded pictures | Up to 16 MB per file. No master, chart, animation or effect rendering |

All files have a 16 MB ceiling. The importer rebuilds supported SVG, skips external resources and processes local raster data. Imported images and edits remain in tab memory. **Reloading clears them.** Save your results first. No source picture, brand mark, path or text is copied into the recipe. The separate analysis JSON can contain declared font names.

A screenshot supplies **no confirmed font family**. The tool has no OCR. Color roles, grid count, display family and motif are suggestions. The Analysis panel keeps them separate from sampled measurements and declared properties. For heavily styled slides, use an image export when pixel appearance is the priority.

## Use it from code

Node.js 20 or newer runs the renderer without installing packages. Commands write generated output to standard output.

```sh
node scripts/render.js --style grove --brief research --format square > canopy.svg
node scripts/render.js --dna fixtures/signal.dna.json --brief workshop --type html > workshop.html
node scripts/render.js --style sol --brief bilingual --format mobile --type report
node scripts/render.js --help
```

Pass `--content brief.json` for one content object in the shape of a [sample brief](fixtures/briefs.json). The core also exports a CommonJS API.

```js
const V = require('./')
const dna = V.validateDNA(require('./fixtures/signal.dna.json'))
const page = V.compose(dna, V.briefs.research, 'landscape')
if (!page.report.ok) throw Error('Review layout')
console.log(V.toSVG(page))
```

The same model feeds `V.toHTML(page)` and `V.toJSX(page)`. In the browser, `VisualDNA.readReferences(files)` returns preview and report pairs. For pixel buffers in either runtime, use `V.analyzePixels({ width, height, data })` with interleaved RGBA bytes. See [contracts and limitations](docs/method.md).

## Verify and reproduce

For a loopback-only preview, run `npm start` and open [the local workbench](http://127.0.0.1:4173). To build one portable file, run `npm run build`. The result is `dist/visual-dna.html`. Both use built-in Node facilities.

```sh
npm ci
npx playwright install chromium --only-shell
npm run check
```

Set `VISUAL_DNA_CHROME` to an existing Chromium executable to use it for tests. `npm test` runs the dependency-free Node suite. `npm run test:browser` exercises local-file and loopback entry points. `npm run bench` compares inference against fixed and palette-only recipes. [Full evaluation notes](docs/evaluation.md) explain how to regenerate each result and independently read the exported presentation.

Across 24 additional synthetic plates the recorded run identified 24 SVG and 22 raster layouts. The fixed and palette-only baselines each matched 4. These are controlled examples, with no accuracy claim for arbitrary artwork or photographs.

## Twelve original styles

![Twelve exhibition poster variants spanning six structures](docs/gallery.svg)

## License

[MIT](LICENSE) covers the project code and authored fixtures. The bundled Latin subset of Inter is distributed under the [SIL Open Font License 1.1](assets/OFL.txt). See [asset provenance](docs/credits.md). You retain responsibility for permission to use your own inputs and for reviewing exports.
