import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { deflateRawSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
await mkdir('build', { recursive: true })
const read = (f) => readFile(f, 'utf8')
const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
  charset: 'utf8',
  minify: true,
  legalComments: 'none',
  plugins: [
    {
      name: 'embedded-model',
      setup(ctx) {
        ctx.onLoad({ filter: /\.glb$/ }, async (args) => ({
          loader: 'binary',
          contents: deflateRawSync(await readFile(args.path), { level: 9 }),
        }))
      },
    },
  ],
})
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
let css = await read('src/style.css')
for (const m of css.matchAll(/@ASSET\(([\w.-]+)\)/g)) {
  css = css.replace(m[0], (await readFile('assets/' + m[1])).toString('base64'))
}
const credits = (
  await Promise.all(
    ['LICENSE', 'node_modules/three/LICENSE', 'node_modules/fflate/LICENSE', 'assets/FONTS.txt'].map(
      (f) => read(f),
    ),
  )
).join('\n\n')
const html = (await read('src/index.html'))
  .replace('/*STYLES*/', () => css)
  .replace('/*BUNDLE*/', () => js)
  .replace('<!--LICENSES-->', () => '<!--\n' + credits.replace(/--/g, '–') + '\n-->')
await writeFile('Spellforge.html', html)
console.log('Spellforge.html', Buffer.byteLength(html), 'bytes')
