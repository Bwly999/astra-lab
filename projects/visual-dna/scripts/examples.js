'use strict';
// Render original demo artwork, without storing any browser or desktop captures.
const V = require('..');
const fs = require('node:fs');
const { launch, projectURL } = require('./browser');

function gallery(cards, columns, width, height, note) {
  const gap = 20,
    label = 38;
  const w = (width + gap) * columns + gap;
  const h = (height + gap + label) * Math.ceil(cards.length / columns) + gap;
  const body = cards
    .map(({ title, image }, index) => {
      const x = gap + (index % columns) * (width + gap);
      const y = gap + Math.floor(index / columns) * (height + gap + label);
      const inner = image.replace(
        /<svg [^>]+>/,
        '<svg x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" viewBox="0 0 1200 750">'
      );
      return (
        inner +
        '<text x="' +
        x +
        '" y="' +
        (y + height + 26) +
        '" fill="#20231f" font-size="17" font-family="Arial, sans-serif">' +
        V.xml(title) +
        '</text>'
      );
    })
    .join('\n');
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" width="' +
    w +
    '" height="' +
    h +
    '"><title>' +
    V.xml(note) +
    '</title>' +
    '<rect width="100%" height="100%" fill="#f2f3f0"/>\n' +
    body +
    '\n</svg>\n'
  );
}
async function examples() {
  const browser = await launch();
  try {
    const page = await browser.newPage({ offline: true });
    await page.goto(projectURL());
    const result = await page.evaluate(async () => {
      const v = window.VisualDNA;
      const { report } = await v.readSVG(v.referenceSVG(0));
      const match = await v.fitCoverage(report.dna, v.briefs.research, 'landscape', report.measured.whitespace);
      return { report, match };
    });
    fs.writeFileSync('docs/example-analysis.json', JSON.stringify(result, null, 2) + '\n');
    const sequence = [
      { title: '01   Original reference', image: V.referenceSVG(0) },
      { title: '02   New words, inferred DNA', image: V.toSVG(V.compose(result.match.dna, V.briefs.research)) },
      { title: '03   Same words, a new style', image: V.toSVG(V.compose(V.samples[1].dna, V.briefs.research)) },
    ];
    fs.writeFileSync(
      'docs/transfer.svg',
      gallery(sequence, 3, 480, 300, 'Original reference, new research brief, and style change')
    );
    const presets = V.samples.map((sample) => ({
      title: sample.name + '   /   ' + V.structures[sample.dna.layout.structure],
      image: V.toSVG(V.compose(sample.dna, V.briefs.exhibition)),
    }));
    fs.writeFileSync(
      'docs/gallery.svg',
      gallery(presets, 3, 416, 260, 'One exhibition brief in all twelve curated styles')
    );
  } finally {
    await browser.close();
  }
}
examples().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
