"""Exhaustive guidance and ending checks on synthetic album states.
Only the decision logic is tested here. See routes.py for movement.
"""
import json
from playwright.sync_api import sync_playwright
from browser import browser_type, page_setup

CHECK = """() => {
  const a = testLab, {worlds, navigation:nav} = a;
  a.startPlaying();
  nav.silent();
  const result = {states:0, routesToNewSubject:0, routesAfterEnding:0,
                  maxHops:0, memorySets:0, endingVisibility:0, issues:[]};
  for (const mask of [...Array(32).keys(), 63]) {
    nav.fixture(mask);
    let enabled = worlds[5].memories.reduce((bits,m,i)=>bits+(m.enabled?1<<i:0),0);
    if (enabled !== (mask & 31)) result.issues.push({mask, enabled});
    else result.memorySets++;
    if (worlds[5].subject.visible !== ((mask & 31) === 31))
      result.issues.push({mask, error:'whale'});
    else result.endingVisibility++;
    for (let start = 0; start < 6; start++) {
      result.states++;
      const seen = new Set();
      let id = start;
      for (;;) {
        if (seen.has(id)) {result.issues.push({mask,start,id,error:'loop'});break;}
        seen.add(id);
        a.pose(id,...worlds[id].spawn);
        const door = nav.pathGoal();
        if (!door) {
          if (mask===63 && id===start) result.routesAfterEnding++;
          else if (!(mask & (1 << id)) && (id!==5 || mask===31))
            result.routesToNewSubject++;
          else result.issues.push({mask,start,id,error:'stalled'});
          result.maxHops=Math.max(result.maxHops, seen.size-1);
          break;
        }
        if (!door.enabled || !door.dest.enabled || door.w.id!==id) {
          result.issues.push({mask, start, id, error:'incorrect entrance'});
          break;
        }
        id = door.dest.w.id;
      }
    }
  }
  return result;
}"""

with sync_playwright() as q:
    b = browser_type(q)
    p = page_setup(b, 320, 180, debug=True)
    result = p.evaluate(CHECK)
    b.close()
print(json.dumps(result, indent=2))
assert not result['issues']
assert result['states'] == 198 and result['routesToNewSubject'] == 192
assert result['routesAfterEnding'] == 6
