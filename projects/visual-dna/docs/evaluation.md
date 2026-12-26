# Evaluation

[Recorded JSON](benchmark.json) · [Benchmark code](../scripts/benchmark.js) · [Additional plates](../scripts/challenges.js) · [Browser checks](../tests/browser.js)

The recorded run used Chromium 158.0.8127.0. All inputs are synthetic. The 12 original library plates were used to develop the rules. The additional 24 plates were built with a separate generator and four aspect ratios. They use the same six categories. Neither set estimates performance on an independent population of real documents.

## Transfer to a new brief

Each SVG is analyzed directly and again as a flattened image with no text declarations. Each method composes the same new **Canopy drift** research brief on a 1200 × 750 page. The output is sampled again to measure whitespace and visual balance. The classifier sees geometry and colors, plus declarations where available. The expected labels are used for scoring only.

- **Fixed** uses one default split recipe for every reference.
- **Palette** changes only the four colors in the fixed recipe, using the SVG-derived roles.
- **Raster** applies the measured pixel features and geometry rules, with a default font category.
- **SVG** also uses explicit type and anchor declarations.
- **Matched** applies the optional artwork-scale search to SVG inference. It uses no ground truth label.

| Additional set, 24 references | Layout hits | Inset MAE | Color distance | Type hits | Whitespace MAE | Centroid distance |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixed | 4 | 1.88 | 145.90 | 6 | 8.29 | 15.63 |
| Palette | 4 | 1.88 | 0.00 | 6 | 8.30 | 15.88 |
| Raster | 22 | 0.30 | 0.00 | — | 4.47 | 9.76 |
| SVG | 24 | 0.05 | 0.00 | 24 | 4.56 | 5.57 |
| Matched | 24 | 0.05 | 0.00 | 24 | 2.44 | 4.89 |

| Development set, 12 references | Layout hits | Inset MAE | Color distance | Type hits | Whitespace MAE | Centroid distance |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Fixed | 2 | 0.60 | 157.63 | 4 | 12.48 | 12.56 |
| Palette | 2 | 0.60 | 21.29 | 4 | 12.36 | 12.58 |
| Raster | 12 | 0.05 | 32.11 | — | 3.31 | 6.13 |
| SVG | 12 | 0.10 | 21.29 | 12 | 2.40 | 4.62 |
| Matched | 12 | 0.10 | 21.29 | 12 | 0.72 | 4.96 |

Layout hits compare the selected recipe structure with the authored family. Type hits compare coarse generic categories, never font identities. Inset mean absolute error (MAE) is measured in percentage points of the short edge. Color distance is the mean Euclidean difference in 8-bit sRGB for paper, ink and primary accent. It is not a perceptual color metric. Whitespace MAE is in percentage points. Centroid distance is Euclidean distance between centers on a 0–100 scale for each axis. All methods used the same solver and passed the page checks on these briefs.

Two raster references, `stack-2` and `stack-3`, were classified as centered. Their heavy upper shapes and balanced mass can outweigh the horizontal separation once text anchors are gone. The synthetic plates have flat fills, so the very low color errors on the additional suite should be interpreted cautiously. Matching whitespace improved coverage but slightly increased centroid error on the development suite. Moving artwork closer to a target coverage does not guarantee matching balance.

## Text fitting and contrast

The stress run uses the 12 curated recipes, 6 formats, 4 editable example briefs and 1 verbose brief, for 360 cases. The fixed-box baseline retains the exhibition layout’s point sizes, line capacities and box widths, with word wrapping using browser font metrics. The adaptive solver may change font size or use a taller page. The fixed-box check counts a case once if any field exceeds its capacity. The solver audit checks its reserved geometry, inter-region collisions and non-whitespace text completeness. These are layout-model checks. The independent rendered-text check below covers the four ordinary briefs.

| Check | Recorded result |
| --- | ---: |
| Fixed boxes with at least one overset field | 165 / 360 |
| Adaptive layouts with overflow or region collision | 0 / 360 |
| Adaptive layouts missing text | 0 / 360 |
| Layouts requiring vertical reflow | 2 / 360 |
| Generated text below 4.5:1 | 0 / 360 |
| Separate trials with identical ink and paper corrected to at least 4.5:1 | 360 / 360 |

## Browser and interchange verification

The headless suite exercised the same `index.html` used by a person opening the project. It also built and opened the self-contained distribution in a separate folder and tested the loopback-only server.

- Chromium measured 3,615 SVG text runs with `getBBox()` on 288 preset × brief × format combinations. No run exceeded the page or overlapped an artwork box by more than the one-unit tolerance.
- Eight viewports from 320 × 640 through 1280 × 720 were checked for horizontal overflow, in addition to the desktop flow at 1440 × 940. A phone edit was exported as an SVG.
- Control checks cover compare, focus, guides, zoom, undo, redo, reset, all-field editing, invalid and corrected JSON, language switching, copy and downloads.
- Offline tests recorded zero HTTP requests. The application was tested with simple SVG, PNG, JPEG, WebP, multi-selection, invalid data, a synthetic compressed presentation and a reimported exported picture layer.
- The browser downloaded and checked SVG, HTML, JSX, PNG, PowerPoint and JSON. The checked-in tests parse JSX with Babel. The initial examples were also rendered separately with React and ReactDOMServer.
- axe-core ran the WCAG 2.0/2.1 A and AA rule tags on key views. Zero automated violations were recorded in the tested states. Manual screen-reader and full keyboard certification remain outside this check.
- An independent python-pptx read confirmed one original 16:10 slide, 12 editable text boxes, a 2400 × 1500 PNG and shape bounds. Desktop PowerPoint rendering, other browser engines and system-specific font substitutions have not been verified.

## Reproduce

Use Node 20 or newer. Install the development packages with `npm ci`. Install a Playwright Chromium shell with `npx playwright install chromium --only-shell` or point `VISUAL_DNA_CHROME` at an existing Chromium executable.

```sh
npm run check
npm run bench -- --write
npm run examples
```

The first command builds the portable HTML, runs the Node and browser suites, and checks aggregate benchmark properties. The second updates the JSON record. The third regenerates the original transfer example, analysis record and gallery. Pixel results can shift with the host’s font set, graphics library and browser. For the optional independent slide check, install `python-pptx` in your Python environment and run `python3 tests/verify_pptx.py` after the browser tests.
