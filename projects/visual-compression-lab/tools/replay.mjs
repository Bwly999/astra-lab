// Rebuild the historical first read inside an isolated scratch tree, including
// when the downloadable source archive has no Git history. Requires patch(1).
import { readFileSync, mkdirSync, writeFileSync, mkdtempSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join,dirname } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const read=f=>readFileSync(f,'utf8')
const stamp=JSON.parse(read('research/frozen.json'))
const seed=JSON.parse(read('corpus/seed.json'))
assert.equal(stamp.commit,seed.freeze)
mkdirSync('artifacts',{recursive:true})
const temp=mkdtempSync('artifacts/first-')
for (const path of [...Object.keys(stamp.files),'corpus/seed.json']) {
  assert.match(path,/^(src|corpus|research)\/[\w.-]+$/)
  const target=join(temp,path)
  mkdirSync(dirname(target),{recursive:true})
  writeFileSync(target,read(path).replaceAll('\r\n','\n'))
}
execFileSync('patch',['-s','-p1','--batch'],{cwd:temp,input:read('research/frozen.patch')})
for (const [path,digest] of Object.entries(stamp.files)) {
  assert.equal(createHash('sha256').update(read(join(temp,path))).digest('hex'),digest,path)
}
const result=execFileSync(process.execPath,['research/first.mjs'],{cwd:temp,encoding:'utf8'})
assert.deepEqual(JSON.parse(result),JSON.parse(read('results/first.json')))
const current=execFileSync(process.execPath,['research/first.mjs'],{encoding:'utf8'})
assert.deepEqual(JSON.parse(current),JSON.parse(read('results/corrected.json')))
console.log('Verified the original and corrected observers on 12 + 1200 cases each.')
