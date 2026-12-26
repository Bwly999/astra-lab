'use strict';
// Usage: node scripts/render.js --style grove --brief research --type svg > poster.svg
const { parseArgs } = require('node:util');
const fs = require('node:fs');
const V = require('..');
function load(file) {
  if (fs.statSync(file).size > 65536) throw Error('JSON input must be under 64 KB.');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function main() {
  const { values } = parseArgs({
    options: {
      style: { type: 'string' },
      dna: { type: 'string' },
      brief: { type: 'string' },
      content: { type: 'string' },
      format: { type: 'string', default: 'landscape' },
      type: { type: 'string', default: 'svg' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(
      'node scripts/render.js [--style ID | --dna FILE] [--brief ID | --content FILE] [--format SIZE] [--type TYPE]'
    );
    console.log('Styles   ' + V.samples.map((s) => s.id).join(', '));
    console.log('Briefs   ' + Object.keys(V.briefs).join(', '));
    console.log('Sizes    ' + Object.keys(V.formats).join(', '));
    console.log('Types    svg, html, jsx, json, report');
    return;
  }
  if ((values.style && values.dna) || (values.brief && values.content))
    throw Error('Choose a built-in name or an input file for each option.');
  const style = V.samples.find((s) => s.id === (values.style ?? 'signal'));
  const dna = values.dna ? load(values.dna) : style?.dna;
  if (!dna) throw Error('Unknown style. Run with --help for a list.');
  const key = values.brief ?? 'exhibition';
  const content = values.content ? load(values.content) : Object.hasOwn(V.briefs, key) ? V.briefs[key] : null;
  if (!content) throw Error('Unknown brief. Run with --help for a list.');
  const model = V.compose(dna, content, values.format);
  if (!model.report.ok) throw Error('The output did not pass its layout checks.');
  const print = {
    svg: V.toSVG,
    html: V.toHTML,
    jsx: V.toJSX,
    json: (m) => JSON.stringify(m.dna, null, 2),
    report: (m) => JSON.stringify({ width: m.width, height: m.height, ...m.report }, null, 2),
  };
  if (!Object.hasOwn(print, values.type)) throw Error('Unknown export type. Run with --help for a list.');
  if (model.report.reflowed) console.error('Content reflowed. Output is ' + model.width + ' × ' + model.height + '.');
  if (model.report.inkAdjusted) console.error('Effective text color adjusted to ' + model.report.ink + '.');
  process.stdout.write(print[values.type](model));
}
try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
