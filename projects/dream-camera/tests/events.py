"""Compare the final build's sound calls to the cue log used by audio.py.

This is an instrumented rehearsal. The movie uses replay.py without hooks.
"""
from collections import Counter
import hashlib
import json
from playwright.sync_api import sync_playwright
from browser import ROOT, GAME, browser_type, page_setup

take = json.loads((ROOT/'tests/take.json').read_text())
trace = """d => {
  const a = testLab, dt=1/d.fps;
  for(let i=0;i<d.moves.length;i++){
    const [letters,dx,dy,command] = d.moves[i];
    if(command==='start'){
      a.startPlaying();
      a.traceStart(i);
    }
    a.traceSet(i);
    a.input.lookX += dx*.0041;
    a.input.lookY += dy*.0041;
    a.keys.clear();
    for (const letter of letters) a.keys.add(letter==='U'?'Space':letter==='Z'?'ShiftLeft':'Key'+letter);
    if (command==='E') a.requestedShot();
    a.preflight(dt,false);
  }
  return { calls:a.traceEvents(), result:a.paths() };
}"""
with sync_playwright() as q:
    browser = browser_type(q)
    page = page_setup(browser, 480, 270, debug=True)
    report = page.evaluate(trace, dict(fps=take['fps'], moves=take['moves']))
    browser.close()

events = report['calls']
assert report['result']['finished'] and report['result']['roll'] == 0
assert len(take['moves']) == take['count'] == 1800
assert len(events) == len(take['events'])
errs = []
for expected, actual in zip(take['events'], events):
    if expected[1] == 'foot':
        assert expected[:-1] == actual[:-1]
        errs.append(abs(expected[-1]-actual[-1]))
    else:
        assert expected == actual, (expected, actual)
assert max(errs) < 1e-9
print(json.dumps(dict(
    sha256=hashlib.sha256(GAME.read_bytes()).hexdigest(),
    count=len(events), kinds=Counter(m[1] for m in events),
    important=[e for e in events if e[1] not in ('foot','region')],
    maxFootstepGainError=max(errs), matched=True), indent=2))
