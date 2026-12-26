# How the workbench makes decisions

Visual DNA has a **measurement record**, a **style suggestion** and a **content model**. Keep them separate in integrations. A user can override every DNA field without changing the measurements, and can reuse the same content with another DNA file.

## Inputs and privacy

The static bench has no upload endpoint or telemetry. The page policy blocks remote connections and active objects. Local SVG files are parsed into an inert XML tree and rebuilt from a small set of allowed shapes, paints, transforms and text attributes. Script, event, external image, stylesheet, filter and foreign-object features are outside that set. Simple gradient references can target local IDs. XML document types and entities are rejected. The bench draws the result through an image decoder and retains a flattened preview in memory.

The PPTX adapter reads the presentation, its page relationships, slide XML, the first theme and supported local picture parts. It limits archive entries, expanded XML sizes and picture decoding. It accepts stored and DEFLATE entries and verifies their CRC. It follows the presentation’s page order. External relationships, macros, animations, transitions and executable objects are ignored. Supported pictures are decoded and re-encoded into local previews. They never enter a DNA recipe or the new composition. A page with unsupported elements can yield incomplete measurements.

| Resource | Bound |
| --- | --- |
| One input file | 16 MiB |
| SVG | 2 MiB, 5,000 nodes, depth 32 |
| Still image | 24 million pixels, 16,000 px per edge |
| A local set | 6 images or pages, with the first deck pages taken in presentation order |
| PPTX XML | 2 MiB per part, 12 MiB total |
| PPTX pictures | First 16 per page, 8 MiB per part, 24 MiB expanded and 24 million decoded pixels per presentation |
| Pixel API | Interleaved RGBA, up to 1,048,576 sampled pixels |

Compressed decks require browser support for `DecompressionStream('deflate-raw')`. The importer approximates solid fills, text runs, rectangular and elliptical shapes, group offsets and simple picture rectangles. Page masters, placeholder defaults, theme substitutions, rotated groups, clipping, complex drawing paths, crops and paragraph wrapping may change. Compare the preview before relying on an estimate. For dense decks or unsupported SVG features, a raster export may give better pixel evidence.

## Evidence

`readReferences` returns an array of `{preview, report}`. The preview is a local image data URL. `report.measured` contains pixel and declaration evidence. `report.inferred` explains proposed roles and choices, and `report.dna` contains only editable style fields. `report.notes` records adapter limitations. See [a complete example](example-analysis.json).

**Color sampling.** Downsample to at most 400 px on the long edge and composite transparency on white. Group each sRGB channel into 32 bins. Process up to 192 frequent bins, merging centers within 25 RGB distance units. Report up to 12 centers and their coverage. Their shares need not total 100%. The background candidate maximizes 70% border frequency plus 30% overall frequency. The perimeter band is 2% of the short edge. Border support below 55% triggers a warning.

**Foreground and whitespace.** A sample pixel is foreground if its Euclidean distance from the estimated paper color exceeds 30 in 8-bit RGB. Whitespace is the complement of this mask. These are conditional measurements. A photograph, gradient, noisy edge or full-bleed image can defeat the paper assumption. This proxy does not count semantic empty space.

**Margins and grid.** The first and last rows and columns with at least 0.5% foreground support establish the four margins, in percent of the corresponding axis. The layout inset is the median of their pixel widths as a percentage of the short edge. For vertical clearance, measure the 16–79% height band, ignoring columns with at most 1.2% support. Keep gaps at least 2.6% of frame width. Horizontal clearance uses full-width rows. Internal gaps suggest columns. They do not establish an author’s actual grid.

**Balance and relationships.** Foreground weight grows as the square root of the pixel’s color distance from paper. A weighted centroid and four quadrant shares describe its distribution. The eight-connected foreground components supply regions, area, weight shares, leading-edge alignments and groups of similarly sized rectangles. The three highest-weight regions are summarized separately. Region coordinates use percent from the top left. Edge clusters have a tolerance of 1.5 percentage points. The detector also compares horizontal shifts of vertical edge samples in three wide bands. A high match across a wide span suggests a modular repeat. Letters or image textures can produce spurious matches. Region weight is a geometric proxy and does not predict human attention.

**Typography.** SVG text and tspan declarations can include inherited values and supported inline styles. PPTX positions use 9,525 EMUs per CSS pixel and declared point sizes use 96/72 px per point. Report size levels, counts, modal weight and family declarations, and the ratio of the largest and smallest reported sizes. Aligned same-size baselines within 0.75–1.8 em supply a candidate line step. Raster data produces no type declarations. A font stack in the report describes the file. A font category in the recipe describes the generator’s choice.

## Inference and reuse

The role selector considers border support, declaration evidence, contrast and chroma. It can suggest a tint when a second accent is missing. Layout selection considers centered anchors, repeated edges, large horizontal separations, central gutters, title start position and weight distribution. The motif selector maps a few statistics to one of the project’s procedural motifs. It never receives a reference path, shape list, text string or bitmap.

For multiple references, `combine(reports)` uses median scalar parameters, majority categorical choices and one palette minimizing the sum of role-wise RGB distances to the others. Ties choose the first candidate in file order. The return value includes the representative palette index, the number agreeing on structure, and the median whitespace. **Match whitespace** compares the current artwork scale and five alternatives against the inspected reference, always using the current content. The selected scale minimizes absolute whitespace error. It does not optimize every other property.

| Field | Meaning and bounds |
| --- | --- |
| `version` | Integer 1 |
| `palette` | Six-digit hex values for paper, ink, accent and secondary |
| `layout` | One of six structures, left/center/right alignment, short-edge margin 3–12%, gap 1–7% |
| `type` | Sans, serif, mono or humanist category, weight 400/700, title scale 0.6–1.4, leading 0.88–1.3 |
| `art` | One of twelve original motifs, density 8–90, scale 0.5–1.4, rotation −180° to 180° |

[The JSON Schema](visual-dna.schema.json) lists exact names, types and defaults. The runtime validator rejects stray fields, unknown font names, non-finite numbers and unsupported color syntax. Draft DNA never contains supplied words or page dimensions.

## Composition and checks

A brief contains `kicker`, `edition`, `title`, `summary` and exactly three `facts` containing `label` and `value`. Only the title must contain text. Empty fact slots are allowed. Maximum UTF-16 lengths are 80, 80, 200, 640, 48 and 120 respectively. Invalid input produces an error. The text adapter trims outer whitespace, normalizes CR/LF, and maps tabs to spaces.

The solver chooses a structure, reserves the header and footer and places text and artwork in disjoint boxes. Tall pages stack major regions. The mobile format converts the three footer columns to rows. Individual lines have deterministic advance estimates. A bounded search fits the largest allowed type size into each region. Long unspaced tokens break at grapheme boundaries when `Intl.Segmenter` is available, falling back to code points. SVG `textLength` pins each line to its reserved advance. Output typefaces use local fallback stacks. Individual glyph shapes, widths and shaping can vary between fonts, scripts, renderers and Unicode versions.

If the minimum size cannot fit, a vertical flow preserves words and may increase height. The report exposes the resulting dimensions through the model, the reflow flag, missing non-whitespace text, bounds violations, inter-region collisions and effective ink. Artwork is clipped to its designated box so zoomed or rotated motifs cannot cover text. Dense designs may intentionally crop at an artwork boundary.

The renderer computes the sRGB relative-luminance contrast ratio between ink and paper. It moves ink toward black or white when needed to reach at least 4.5:1. The draft recipe remains editable at the original value. The check applies to generated text on its solid background. Decorative marks and arbitrary reference pixels are outside the check. A passing ratio alone does not establish accessibility.

## Interchange

| Output | Representation |
| --- | --- |
| SVG | Individual text lines with field IDs and new vector geometry |
| HTML | Standalone, fluid SVG plus a semantic article for assistive technology |
| JSX | React function component, no runtime reference to the bench |
| PNG | 2× canvas render. Very large pages may exceed raster limits |
| PPTX | One page, editable text boxes and a single PNG artwork layer. Fonts can substitute and lines can shift |
| DNA JSON | Only the versioned recipe |
| Analysis JSON | Measured record, inferences, warnings and draft suggestion for one reference |

The convenience API works from the open bench’s browser console.

```js
const V = window.VisualDNA
const source = await V.readSVG(V.referenceSVG(0))
const recipe = source.report.dna
const matched = await V.fitCoverage(recipe, V.briefs.workshop, 'portrait',
  source.report.measured.whitespace)
const page = V.compose(matched.dna, V.briefs.workshop, 'portrait')
const svg = V.toSVG(page)
```

The Node entry point exports schema validation, `analyzePixels`, `combine`, composition, SVG/HTML/JSX output and the authored fixtures. Browser decoding, clipboard, canvas, ZIP slide import and raster export live in the browser adapters. Pass validated DNA and content to `compose` and use the model it returns for serialization.
