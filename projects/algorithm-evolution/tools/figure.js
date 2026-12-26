#!/usr/bin/env node
'use strict';
// Compact, standalone README figure. Only Y placement is editorial. The node
// set, edges, generation columns, leader curve and table are read from the run.
const fs = require('node:fs');
const path = require('node:path');
const lab = require('../src/lab');
const report = require('../demo/reference.json');
const winner = lab.champion(report);
const node = id => report.evolution.log[id - 1];
const ancestors = new Set();
function visit(id) {
  if (ancestors.has(id)) return;
  ancestors.add(id);
  node(id).parents.forEach(visit);
}
visit(winner.id);
const lanes = { 19: 237, 10: 167, 35: 133, 46: 244, 66: 175, 64: 222, 85: 200,
  87: 261, 111: 137, 147: 220, 187: 167, 209: 187, 257: 235, 271: 181, 298: 211, 349: 163 };
const ids = [...ancestors].sort((a, b) => a - b);
if (ids.join() !== Object.keys(lanes).join()) throw new Error('Update chart layout for the new study');
const x = g => 49 + g * 39.7;
const xy = id => [x(node(id).generation), lanes[id]];
const idText = id => 'E' + String(id).padStart(4, '0');
const pct = n => n.toFixed(4) + '%';
const edges = [], nodes = [], grid = [], rows = [];
for (const id of ids) {
  const c = node(id);
  const [u, v] = xy(id);
  for (const prior of c.parents) {
    const [a, b] = xy(prior);
    const mid = (a + u) / 2;
    edges.push(`<path d="M${a} ${b} C${mid} ${b} ${mid} ${v} ${u} ${v}"/>`);
  }
  const mark = c.kind === 'crossover' ? '<path d="M0 -7 7 0 0 7 -7 0Z"/>' :
    `<circle r="5.4" fill="${c.parents.length ? '#d1f885' : '#102e30'}" stroke="#d1f885" stroke-width="2"/>`;
  const text = id === winner.id ?
    `<rect x="15" y="-15" width="177" height="30" rx="6" fill="#d1f885"/><text x="25" y="5" class="chosen">${idText(id)} · validation pick</text>` :
    `<text text-anchor="middle" y="${[64, 46, 87, 147, 257, 298].includes(id) ? 23 : -12}" class="id">${String(id).padStart(3, '0')}</text>`;
  nodes.push(`<g transform="translate(${u} ${v})">${mark}${text}</g>`);
}
const rounds = report.evolution.rounds, high = rounds[0].best, low = rounds.at(-1).best;
const trend = rounds.map((r, i) => {
  grid.push(`<path d="M${x(i)} 110V285M${x(i)} 353V414" class="grid"/>
    <text x="${x(i)}" y="436" text-anchor="middle" class="axis">${i === 0 ? 'G0' : i}</text>`);
  return [Number(x(i).toFixed(2)), Number((357 + (high - r.best) * 50 / (high - low)).toFixed(2))];
});
const results = report.test.summary.against;
const methods = [['tuned', 'Tuned ATC'], ['winner', 'Evolved'], ['sweep', 'ATC + sweeps'], ['random', 'Random search']];
methods.forEach(([key, name], i) => rows.push(
  `<g transform="translate(890 ${171 + 44 * i})" fill="${key === 'winner' ? '#d1f885' : '#f0fcfa'}">
  <text font-size="17">${name}</text>
  <text x="262" text-anchor="end" class="score">${pct(results[key].otherMean)}</text></g>`));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1190 470" role="img" aria-labelledby="title desc">
<title id="title">Algorithm Evolution • ${idText(winner.id)} lineage and test results</title>
<desc id="desc">Actual ancestry of the validation winner. It beats the single-pass comparator and trails both matched controls.</desc>
<style>
text{font-family:Arial,Helvetica,sans-serif} .grid{stroke:#3c6262;stroke-dasharray:2 6;opacity:.55}
.axis,.id,.score{font-family:monospace}.axis{fill:#a4c4c1;font-size:12px}
.id{fill:#ecfff1;font-size:12px;paint-order:stroke;stroke:#102e30;stroke-width:5px}
.score{font-size:16px}.chosen{fill:#113527;font-size:14px;font-weight:600}
.caption{font-size:13px;letter-spacing:1.5px;fill:#a6c6c1}.label{font-size:15px;fill:#b3ceca}
</style>
<rect width="1190" height="470" rx="18" fill="#102e30"/>
<path stroke="#375757" d="M852 36V434M36 302H818M890 124H1152M890 338H1152"/>
<text class="caption" x="37" y="42">ALGORITHM EVOLUTION  /  AE-1</text>
<text x="36" y="80" font-size="28" font-weight="bold" fill="#f3fff9">Ancestry of ${idText(winner.id)}</text>
<g transform="translate(460 71)" class="label">
<circle r="5" stroke="#d1f885" stroke-width="2" fill="none"/><text x="14" y="5">Root</text>
<circle cx="96" r="5" fill="#d1f885"/><text x="110" y="5">Mutation</text>
<path d="M227 -7 234 0 227 7 220 0Z" fill="#d1f885"/><text x="242" y="5">Crossover</text></g>
${grid.join('\n')}
<g fill="none" stroke="#a7d879" stroke-width="2.1">${edges.join('\n')}</g>
<g fill="#d1f885">${nodes.join('\n')}</g>
<text class="label" x="37" y="334">Best training delay by generation</text>
<text class="label" x="810" y="334" text-anchor="end">${pct(high)} → ${pct(low)}</text>
<polyline points="${trend.map(p => p.join(',')).join(' ')}" stroke="#7bd2bf" stroke-width="2.5" fill="none"/>
${trend.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="3.6" fill="#7bd2bf"/>`).join('\n')}
<text class="caption" x="890" y="42">112 TEST QUEUES</text>
<text x="890" y="80" font-size="24" font-weight="bold" fill="#effbf7">Mean delay ↓</text>
<text x="890" y="106" class="label">Job-weighted, normalized per queue</text>
${rows.join('\n')}
<text class="label" x="890" y="374">Evolved vs tuned ATC</text>
<text x="890" y="411" fill="#f3fff9" font-size="21">${results.tuned.wins} wins · ${results.tuned.ties} ties · ${results.tuned.losses} losses</text>
</svg>
`;
const file = path.join(__dirname, '..', 'docs', 'lineage.svg');
if (process.argv.includes('--check')) {
  if (fs.readFileSync(file, 'utf8') !== svg) throw new Error('README figure is stale.');
} else fs.writeFileSync(file, svg);
