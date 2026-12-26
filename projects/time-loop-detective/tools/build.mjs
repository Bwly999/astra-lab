import fs from 'node:fs'
import {build} from 'esbuild'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const press=process.argv.includes('--press')
const film=press||process.argv.includes('--film')
const read=p=>fs.readFileSync(p,'utf8')
const binary=fs.readFileSync('assets/hall.glb.gz').toString('base64')
const packed=await build({entryPoints:[film?'tools/film.js':'src/main.js'],bundle:true,write:false,format:'iife',target:'es2020',minify:true,legalComments:'none',charset:'utf8'})
const js=packed.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const doc=read('src/frame.html')
  .replace('/*theme*/',()=>read('src/theme.css')+read('src/panels.css')+read('src/study.css')+'\n')
  .replace('FONT_PAYLOAD',()=>fs.readFileSync('assets/harbour.woff').toString('base64'))
  .replace('<!--NOTICE-->',()=>('<!--\n'+read('LICENSE')+read('vendor/three-LICENSE.txt')+read('vendor/fflate-LICENSE.txt')+read('vendor/OFL.txt')+'\n-->'))
  .replace('<!--BINARY-->',()=>'<script id="hall-glb" type="application/octet-stream">'+binary+'</script>')
  .replace('<!--CODE-->',()=>'<script>'+js+'</script>')
fs.mkdirSync('dist',{recursive:true})
if(film){
  fs.mkdirSync('build',{recursive:true})
  fs.writeFileSync(press?'build/press.html':'build/stage.html',doc)
  console.log('Prepared the 3D film stage.')
  process.exit(0)
}
fs.writeFileSync('index.html',doc)
fs.writeFileSync('dist/Before-the-Bell.html',doc)
console.log('Standalone file:',(Buffer.byteLength(doc)/1048576).toFixed(2),'MiB')
