'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { xml } = require('..');
const root = path.resolve(__dirname, '..');
const asset = (file) => fs.readFileSync(path.join(root, file));
const read = (file) => asset(file).toString('utf8').replace(/\r\n/g, '\n');
const embed = (file, mime) => 'data:' + mime + ';base64,' + asset(file).toString('base64');

function portable() {
  const scripts = [];
  const html = read('index.html').replace(/\s*<script defer src="(src\/[a-z]+\.js)"><\/script>/g, (_, file) => {
    scripts.push(read(file));
    return '';
  });
  if (!scripts.length) throw Error('No application scripts discovered.');
  const code = scripts.join('\n');
  if (/<\/script/i.test(code)) throw Error('Inline closing script tag in a source module.');
  const css = read('src/studio.css').replace(
    /\.\.\/assets\/inter-latin\.woff2/g,
    embed('assets/inter-latin.woff2', 'font/woff2')
  );
  const license =
    '<details style="margin-top:1em"><summary>Open source licenses</summary><pre style="white-space:pre-wrap">' +
    xml(read('LICENSE') + '\n' + read('assets/OFL.txt')) +
    '</pre></details>';
  const hash = createHash('sha256').update(code).digest('base64');
  return html
    .replace("script-src 'self'", "script-src 'sha256-" + hash + "'")
    .replace(/assets\/mark\.svg/g, embed('assets/mark.svg', 'image/svg+xml'))
    .replace(/<link rel="stylesheet" href="src\/studio.css"\s*\/?>/, () => '<style>\n' + css + '</style>')
    .replace('</dialog>\n  <div id="toast"', () => license + '</dialog>\n  <div id="toast"')
    .replace('</body>', () => '<script>' + code + '</script>\n</body>');
}
if (require.main === module) {
  const destination = path.join(root, 'dist');
  fs.mkdirSync(destination, { recursive: true });
  fs.writeFileSync(path.join(destination, 'visual-dna.html'), portable());
  console.log('Built dist/visual-dna.html');
}
module.exports = { portable };
