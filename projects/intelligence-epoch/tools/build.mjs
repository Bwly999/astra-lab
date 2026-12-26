// A deliberately small, deterministic assembler for a local, single-file release.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8').replaceAll('\r\n', '\n');
const files = [
  'eras',
  'catalog',
  'engine',
  'compare',
  'circuit',
  'storage',
  'questions',
  'pixel',
  'sky',
  'kite',
  'installations',
  'room',
  'icons',
  'observations',
  'demos',
  'presentation',
  'souvenirs',
  'format',
  'postcard',
  'traces',
  'panels',
  'dialogs',
  'app',
];
const code = files
  .map(k => {
    const source = read('src/' + k + '.js')
      .replace(/^import\s+\{[^}]*\}\s+from\s+['"][^'"]+['"];[ \t]*$/gm, '')
      .replace(/^export /gm, '');
    if (/<\/script/i.test(source)) throw Error('Unexpected script terminator in ' + k);
    return '\n// ---------- ' + k + '.js ----------\n' + source;
  })
  .join('\n');
const script = "\n(()=>{\n'use strict';\n" + code + '\n})();\n';
new Script(script);
const page = read('src/page.html')
  .replace('<!doctype html>', () => '<!doctype html>\n<!--\n' + read('LICENSE').trim() + '\n-->')
  .replace('/* STYLE */', () => read('src/style.css'))
  .replace('/* CODE */', () => script);
const output = fileURLToPath(new URL('index.html', root));
writeFileSync(output, page);
console.log('Built', output, Buffer.byteLength(page), 'bytes');
