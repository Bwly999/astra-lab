'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { spawnSync } = require('node:child_process')
const { pathToFileURL } = require('node:url')
const api = require('./lib/layouts')
const {writePptx} = require('./lib/pptx')

const read = p => JSON.parse(fs.readFileSync(p, 'utf8'))
const save = (p, obj) => fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n')
const hash = p => createHash('sha256').update(fs.readFileSync(p)).digest('hex')
function run(command, args, cwd) {
  const ret = spawnSync(command, args, {encoding:'utf8', cwd, timeout:1000 * 120})
  if (ret.error) throw ret.error
  if (ret.status !== 0) throw Error(command + ' / ' + (ret.stderr || ret.stdout || ret.signal))
  return ret.stdout.trim()
}

async function compile(intent, options={}) {
  const out = path.resolve(options.out || 'dist')
  fs.mkdirSync(out, {recursive:true})
  const temp = fs.mkdtempSync(path.join(out, '.work-'))
  const file = relative => path.join(temp, relative)
  const office = process.env.SOFFICE || 'soffice'
  const python = process.env.PYTHON || 'python3'
  const profile = '-env:UserInstallation=' + pathToFileURL(file('profile')).href
  try {
    save(file('intent.json'), intent)
    let scene, audit
    const attempts = []
    for (const safety of [0.955,0.90,0.84]) {
      scene = api.layout(intent, {...options, safety})
      save(file('scene.json'), scene)
      await writePptx(scene, file('deck.pptx'))
      if (fs.existsSync(file('deck.pdf'))) fs.unlinkSync(file('deck.pdf'))
      run(office, [profile, '--headless', '--convert-to', 'pdf', '--outdir', temp, file('deck.pptx')], temp)
      if (!fs.existsSync(file('deck.pdf'))) throw Error('LibreOffice did not create deck.pdf')
      run(python, [path.join(__dirname, 'lib/audit.py'), temp], temp)
      audit = read(file('audit.json'))
      attempts.push({safety, issues:audit.issues})
      if (audit.issues.length === 0) break
    }
    if (audit.issues.length) throw Error('Rendered text checks failed: ' + JSON.stringify(audit.issues))
    audit.attempts = attempts
    audit.renderer = run(office, [profile, '--version'], temp)
    save(file('audit.json'), audit)
    const entries = ['deck.pptx','deck.pdf','contact.png','intent.json','scene.json','audit.json',
      ...audit.pages.map(p => p.preview)]
    const result = {
      version:1, status:'passed', theme:scene.theme, title:scene.meta.title, pageCount:scene.slides.length,
      pptx:'deck.pptx', pdf:'deck.pdf', contact:'contact.png', intent:'intent.json', scene:'scene.json', audit:'audit.json',
      slides:scene.slides.map((s,i)=>({number:s.index,type:s.type,title:s.title,preview:audit.pages[i].preview,
        asset:s.asset, facts:s.facts})),
      assets:scene.slides.flatMap(s=>s.nodes.filter(n=>n.kind==='image').map(n=>({
        page:s.index,slot:n.slot,file:n.file,sha256:n.sha256
      }))),
      files:entries.map(name=>({path:name,bytes:fs.statSync(file(name)).size,sha256:hash(file(name))})),
      native:audit.native, renderer:audit.renderer, powerPointTested:false
    }
    save(file('manifest.json'),result)
    // A failed compile never replaces the previous good result. Publish the manifest last.
    fs.mkdirSync(path.join(out, 'preview'),{recursive:true})
    for (const name of [...entries,'manifest.json']) fs.renameSync(file(name),path.join(out, name))
    return result
  } finally { fs.rmSync(temp,{recursive:true,force:true}) }
}

module.exports = {...api, writePptx, compile}
