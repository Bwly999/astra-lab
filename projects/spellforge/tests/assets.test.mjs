import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const text = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8')

test('the Blender source GLB is self-contained and vertex-painted', () => {
  const bytes = readFileSync(new URL('../assets/garden.glb', import.meta.url))
  assert.equal(bytes.subarray(0, 4).toString(), 'glTF')
  assert.equal(bytes.readUInt32LE(4), 2)
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  const len = bytes.readUInt32LE(12)
  const doc = JSON.parse(bytes.subarray(20, 20 + len))
  assert.equal(doc.buffers.length, 1)
  assert.equal(doc.buffers[0].uri, undefined)
  assert.equal(doc.images, undefined)
  assert.equal(doc.meshes.length, 10)
  assert.equal(doc.nodes.length, 10)
  let faces = 0
  for (const mesh of doc.meshes) {
    assert.equal(mesh.primitives.length, 1)
    const p = mesh.primitives[0],
      pos = doc.accessors[p.attributes.POSITION],
      col = doc.accessors[p.attributes.COLOR_0]
    assert.equal(pos.type, 'VEC3')
    assert.equal(pos.componentType, 5126)
    assert.equal(col.type, 'VEC4')
    assert.equal(col.componentType, 5123)
    assert.equal(col.count, pos.count)
    assert.ok(col.normalized)
    assert.ok(doc.accessors[p.indices].count % 3 === 0)
    faces += doc.accessors[p.indices].count / 3
  }
  assert.ok(faces < 40000 && faces > 30000, 'scene triangle budget')
  assert.ok(bytes.length <= 1800000)
})
test('single-file release contains no external assets or network permissions', () => {
  const html = text('Spellforge.html')
  assert.match(html, /meta http-equiv="Content-Security-Policy"/)
  assert.match(html, /connect-src 'none'/)
  assert.doesNotMatch(html, /<script\s+src=|<link\s+rel="stylesheet"|url\(['"]?https?:/i)
  assert.doesNotMatch(html, /unsafe-eval|@ASSET\(|\/\*BUNDLE\*\/|\/\*STYLES\*\//)
  assert.equal((html.match(/<script>/g) || []).length, 1)
  assert.equal((html.match(/<\/script>/g) || []).length, 1)
  for (const t of [
    'three.js authors',
    'Arjun Barrett',
    'SIL OPEN FONT LICENSE',
    'ForgeCloud',
    'ForgeEmber',
  ])
    assert.ok(html.includes(t))
  assert.ok(Buffer.byteLength(html) < 2000000, 'offline HTML stays under two decimal MB')
})
test('untrusted spells and letters are data only', () => {
  for (const file of ['spells', 'world', 'session', 'panels', 'maker', 'main', 'levels']) {
    const code = text('src/' + file + '.js')
    assert.doesNotMatch(
      code,
      /\beval\s*\(|new\s+Function\b|\.innerHTML\s*=|document\.write\b|import\s*\(/,
      file,
    )
  }
})
