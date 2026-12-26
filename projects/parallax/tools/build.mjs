// No npm install. Inline code, the Blender meshes and the audio into one file.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const path=p=>fileURLToPath(new URL('../'+p,import.meta.url));
const read=p=>readFileSync(path(p),'utf8');
const modules=['logic','levels','passport','copy','mesh','instruments','architecture','renderer','sea','stage','picking','overlay','audio','app'];
const body=modules.map(name=>read('src/'+name+'.js')).join('\n');
const game='(()=>{\n"use strict";\nconst FORMS='+read('art/models.json').trim()+';\nconst SCORE="'+readFileSync(path('art/tide.mp3')).toString('base64')+'";\n'+body+'\n})();';
new Function(game); // Validate before writing anything.
if(/<\/script/i.test(game))throw Error('Unexpected script terminator');
const html=read('src/index.in.html').replace('/*__STYLE__*/',()=>read('src/style.css')).replace('/*__GAME__*/',()=>game);
writeFileSync(path('index.html'),html);
console.log('index.html',Buffer.byteLength(html),'bytes, single file');
