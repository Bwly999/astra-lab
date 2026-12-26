#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const core = ['corpus', 'audit', 'policy', 'metrics', 'lab'].map(name => read('src/' + name + '.js'));
const ui = ['state', 'evolution', 'results', 'replay', 'ledger', 'workshop', 'ui'].map(name => read('web/' + name + '.js'));
const data = ['reference', 'timing', 'replication', 'stress'].map(name => {
  const json = JSON.stringify(JSON.parse(read('demo/' + name + '.json'))).replaceAll('<', '\\u003c');
  return `<script type="application/json" id="${name}">${json}</script>`;
});
const script = core.join('\n') + '\n(function () {\n"use strict";\n' + ui.join('\n') + '\n})();';
if (/<\/script\b/i.test(script)) throw new Error('Embedded source contains a script terminator');
const output = read('web/shell.html')
  .replace('<!-- CSS -->', () => '<style>\n' + read('web/style.css') + '</style>')
  .replace('<!-- DATA -->', () => data.join('\n'))
  .replace('<!-- SOURCE -->', () => '<script>\n' + script + '\n</script>');
if (process.argv.includes('--check')) {
  if (read('index.html') !== output) throw new Error('index.html is stale. Run node tools/bundle.js');
  console.log('Offline bundle matches source and evidence.');
} else {
  fs.writeFileSync(path.join(root, 'index.html'), output);
  console.log('Built index.html (' + Buffer.byteLength(output) + ' bytes, self-contained).');
}
