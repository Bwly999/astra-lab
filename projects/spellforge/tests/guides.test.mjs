import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { INVITES, RECIPES } from '../src/levels.js'
import { LEXICON } from '../src/lexicon.js'
import { decode, Session } from '../src/session.js'
import { HZ, step } from '../src/world.js'

const guide = (name) => readFileSync(new URL('../docs/' + name + '.md', import.meta.url), 'utf8')

test('the bilingual reference lists the current spellbook and every recipe', () => {
  const doc = guide('SPELLS')
  for (const [, entries] of LEXICON) {
    for (const [zh, text, en] of entries) {
      assert.ok(doc.includes('`' + zh + '`') && doc.includes('`' + en + '`'), zh)
      assert.ok(doc.includes(text), text)
    }
  }
  for (const [, , incantation] of RECIPES) assert.ok(doc.includes(incantation))
})

test('all seven printed letters can be played and the tutorial solution works', () => {
  const codes = guide('LETTERS').match(/^SF1\.[\w-]+$/gm)
  assert.equal(codes.length, 7)
  const plays = codes.map((code) => {
    const p = new Session()
    p.loadLetter(code)
    assert.equal(p.share(), code)
    const end = (decode(code).events.at(-1)?.[0] || 0) + 3 * HZ
    while (p.s.tick < end) {
      step(p.s)
      p.runDue()
      p.s.events.length = 0
    }
    assert.equal(p.replay.length, 0)
    return p
  })
  const [show, storm, board, answer, ...gifts] = plays
  assert.equal(show.log.length, 7)
  assert.equal(storm.s.orbs.length, 12)
  assert.equal(board.s.won, false)
  assert.equal(board.s.strokes, 0)
  assert.equal(answer.s.won, true)
  assert.equal(answer.s.winningStrokes, 6)
  assert.equal(answer.share(true), board.share())
  for (const [i, invitation] of Object.values(INVITES).entries()) {
    assert.deepEqual(invitation.design, gifts[i].s.design)
    assert.equal(invitation.seed, gifts[i].s.seed)
    assert.equal(gifts[i].s.strokes, 0)
  }
})
