'use strict';
// A second synthetic suite. These plates share no renderer functions with the
// library, and vary aspect, proportion, placement and decoration by family.
const paletteRows = [
  ['#FFF6FB', '#381A35', '#DF2E71', '#B972B3'],
  ['#24231E', '#FCFAE6', '#FFE94A', '#AB7026'],
  ['#E3EEFF', '#101F51', '#174CE7', '#55ABCB'],
  ['#EFF8DC', '#204129', '#28784A', '#9FAA41'],
];
const dimensions = [
  [1024, 640],
  [992, 744],
  [840, 840],
  [1080, 607],
];
const structures = ['split', 'stack', 'center', 'columns', 'modular', 'rail'];
function build(structure, i) {
  const [paper, ink, accent, secondary] = paletteRows[i];
  const [w, h] = dimensions[i];
  const frame = Math.min(w, h);
  const margin = [4, 6.5, 9, 8][i],
    m = (frame * margin) / 100;
  const step = w - 2 * m,
    left = m,
    right = w - m;
  const family = ['sans', 'serif', 'mono', 'humanist'][i];
  const type = ['Arial', 'Georgia', 'Courier New', 'Verdana'][i];
  const nodes = [];
  const rect = (x, y, width, height, fill) =>
    nodes.push(
      '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" fill="' + fill + '"/>'
    );
  const text = (x, y, size, word, anchor = 'start', font = 'Arial') =>
    nodes.push(
      '<text x="' +
        x +
        '" y="' +
        y +
        '" font-size="' +
        size +
        '" text-anchor="' +
        anchor +
        '" font-weight="700" fill="' +
        ink +
        '" font-family="' +
        font +
        '">' +
        word +
        '</text>'
    );
  const group = (x, y, width, height) => {
    if (i === 0) {
      rect(x, y, width * 0.76, height, accent);
      rect(x + width * 0.8, y, width * 0.2, height, secondary);
    } else if (i === 1) {
      for (let n = 0; n < 7; n++)
        rect(x + width * n * 0.058, y + height * n * 0.072, width * 0.65, height * 0.54, n % 2 ? secondary : accent);
    } else if (i === 2) {
      nodes.push(
        '<ellipse cx="' +
          (x + width / 2) +
          '" cy="' +
          (y + height / 2) +
          '" rx="' +
          width / 2 +
          '" ry="' +
          height / 2 +
          '" fill="' +
          accent +
          '"/>'
      );
      rect(x + width * 0.45, y, width * 0.12, height, secondary);
    } else {
      for (let n = 0; n < 6; n++)
        rect(x, y + (n * height) / 6, width * (0.65 + 0.035 * n), height / 7, n % 3 ? accent : secondary);
    }
  };
  rect(0, 0, w, h, paper);
  text(left, m + frame * 0.021, frame * 0.027, 'SERIES ' + (i + 1));
  text(right, m + frame * 0.021, frame * 0.024, 'VIEWPOINT', 'end');
  rect(left, h - m - frame * 0.018, step, frame * 0.018, ink);
  const size = frame * 0.12;
  if (structure === 'split') {
    text(left, 0.43 * h, size, 'Line', 'start', type);
    text(left, 0.56 * h, size, 'work', 'start', type);
    text(left, 0.68 * h, 0.027 * frame, 'Two dimensions');
    group(0.52 * w, h * 0.18, right - 0.52 * w, 0.62 * h);
  } else if (structure === 'stack') {
    group(left, 0.19 * h, step, 0.29 * h);
    text(left, 0.7 * h, size, 'Formats', 'start', type);
    text(left, 0.79 * h, frame * 0.023, 'STUDIES IN LENGTH AND WIDTH');
  } else if (structure === 'center') {
    group(0.32 * w, 0.19 * h, 0.36 * w, 0.33 * h);
    text(w * 0.5, 0.7 * h, size, 'Mirror', 'middle', type);
    text(w * 0.5, 0.77 * h, frame * 0.026, 'Visual symmetry', 'middle');
  } else if (structure === 'columns') {
    text(left, 0.48 * h, size * 0.7, 'Axe', 'start', type);
    group(0.38 * w, h * 0.25, 0.24 * w, h * 0.45);
    text(0.72 * w, 0.42 * h, frame * 0.035, 'Angle');
    text(0.72 * w, 0.49 * h, frame * 0.025, 'Volume');
    text(0.72 * w, 0.56 * h, frame * 0.025, 'Light');
  } else if (structure === 'modular') {
    text(left, 0.31 * h, size, 'Details', 'start', type);
    const count = 3 + i;
    for (let n = 0; n < count; n++) group(left + (n * step) / count, h * 0.43, (step * 0.87) / count, h * 0.31);
  } else {
    group(left, h * 0.16, step * 0.29, h * 0.63);
    text(0.47 * w, 0.43 * h, size, 'Axis', 'start', type);
    text(0.47 * w, 0.53 * h, frame * 0.026, 'Arrangement and scale');
    text(0.47 * w, 0.6 * h, frame * 0.026, 'No. 28');
  }
  return {
    name: structure + '-' + (i + 1),
    svg:
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w +
      '" height="' +
      h +
      '" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '">' +
      nodes.join('') +
      '</svg>',
    expected: { structure, family, margin, palette: { paper, ink, accent, secondary } },
  };
}
module.exports = structures.flatMap((s) => dimensions.map((_, i) => build(s, i)));
