"""An independent shortest-path solver and browser probes for Last ferry."""

import re
from collections import deque
from typing import NamedTuple

from PIL import ImageChops

from .common import box, ink, text

VECTORS = {"up": (0, -1), "right": (1, 0), "down": (0, 1), "left": (-1, 0)}


class State(NamedTuple):
    pos: tuple
    waiting: frozenset
    aboard: bool


def _tiles(rows, target):
    return frozenset((x, y) for y, row in enumerate(rows) for x, c in enumerate(row) if c == target)


def step(rows, state, direction):
    """Return the successor and event. A rejected action keeps its reason."""
    dx, dy = VECTORS[direction]
    pos = x, y = state.pos[0] + dx, state.pos[1] + dy
    if not (0 <= x < len(rows[0]) and 0 <= y < len(rows)):
        return state, "shore"
    if rows[y][x] == "#":
        return state, "reef"
    if pos in state.waiting:
        if state.aboard:
            return state, "full"
        return State(pos, state.waiting - {pos}, True), "aboard"
    if rows[y][x] == "D" and state.aboard:
        return State(pos, state.waiting, False), "delivered" if state.waiting else "complete"
    return state._replace(pos=pos), "sailing"


def route(rows, initial, target):
    """Plan from input data alone, including attempts that must be rejected."""
    queue = deque([(initial, [])])
    seen = {initial}
    while queue:
        state, path = queue.popleft()
        for direction in VECTORS:
            successor, event = step(rows, state, direction)
            if event == target:
                return path + [direction]
            if successor not in seen:
                queue.append((successor, path + [direction]))
                seen.add(successor)
    raise ValueError("Invalid ferry fixture, cannot reach " + target)


# One layout read per move. Compare rendered positions as well as DOM identities
# so that changing just the text counters cannot pass the routing checks.
_OBSERVE = r"""
([cols,rows]) => {
  const sea = document.querySelector('#sea')?.getBoundingClientRect();
  const width = sea?.width / cols, height = sea?.height / rows;
  function shown(e) {
    if (!e || !e.getBoundingClientRect().width || !e.getBoundingClientRect().height) return false;
    for (let a=e; a; a=a.parentElement) {
      const s=getComputedStyle(a);
      if (s.visibility!=='visible'||s.display==='none'||+s.opacity<.5) return false;
    }
    return true;
  }
  function label(sel) {
    const e=document.querySelector(sel);
    return shown(e) ? (e.innerText ?? e.textContent).trim().slice(0,128) : '';
  }
  function positions(selector,attr) {
    const markers=[...document.querySelectorAll(selector)].slice(0,cols*rows+1);
    return markers.map(e=>{
      if(!shown(e)||!(width>=32&&height>=32)) return '';
      const r=e.getBoundingClientRect();
      const u=(r.left+r.width/2-sea.left)/width-.5;
      const v=(r.top+r.height/2-sea.top)/height-.5;
      const x=Math.round(u),y=Math.round(v),key=x+','+y;
      if (attr&&key!==e.getAttribute(attr)) return '';
      if(Math.abs(x-u)>.18||Math.abs(y-v)>.18) return '';
      if(r.width<.3*width||r.height<.3*height||r.width>1.1*width||r.height>1.1*height) return '';
      return key;
    }).sort();
  }
  return {
    boat:positions('#boat'),dock:positions('#dock'),
    reefs:positions('[data-reef]','data-reef'),people:positions('[data-person]','data-person'),
    counts:['#moves','#aboard','#saved'].map(label),status:label('#status').toLowerCase()
  };
}
"""


def _keys(points):
    return sorted(f"{x},{y}" for x, y in points)


def _changed(before, after, pos, cols, rows):
    if before is None or after is None or before.size != after.size:
        return False
    x, y = pos
    w, h = before.width / cols, before.height / rows
    clip = (round(x * w), round(y * h), round((x + 1) * w), round((y + 1) * h))
    delta = ImageChops.difference(before.crop(clip), after.crop(clip))
    mask = ImageChops.lighter(
        ImageChops.lighter(delta.getchannel(0), delta.getchannel(1)), delta.getchannel(2)
    )
    return sum(mask.histogram()[36:]) >= 0.04 * mask.width * mask.height


def check(page, fixture, t):
    rows = fixture["rows"]
    size = len(rows[0]), len(rows)
    origin = State(next(iter(_tiles(rows, "S"))), _tiles(rows, "P"), False)
    state, event = origin, "ready"
    history = []
    failures = {}

    def selector(action):
        return f'button[data-action="{action}"]'

    def named(action):
        button = selector(action)
        target = box(page, button)
        accessible = page.get_by_role("button", name=re.compile(r"\b" + action + r"\b", re.I))
        return (
            target is not None
            and min(target["height"], target["width"]) >= 36
            and accessible.and_(page.locator(button)).count() == 1
            and page.locator(button).first.evaluate("b=>!b.disabled && b.tabIndex>=0")
        )

    def observe(event):
        result = page.evaluate(_OBSERVE, size)
        saved = len(origin.waiting) - len(state.waiting) - int(state.aboard)
        ledger = result["counts"] == [str(len(history)), str(int(state.aboard)), str(saved)]
        positions = result["boat"] == _keys([state.pos]) and result["people"] == _keys(state.waiting)
        announcement = bool(re.match(r"^" + event + r"\b", result["status"]))
        for slug, valid in (("ledger", ledger), ("positions", positions), ("announcements", announcement)):
            if not valid:
                failures.setdefault(slug, f"Expected {event} on turn {len(history)}")
        return ledger and positions, result

    def play(action, pointer=False):
        nonlocal state, event
        activated = True
        if action in VECTORS and not pointer:
            page.keyboard.press("Arrow" + action.capitalize())
        else:
            control = page.locator(selector(action))
            activated = control.count() == 1
            if activated:
                control.click()
        if action == "reset":
            state, event = origin, "ready"
            history.clear()
        elif action == "undo":
            if history:
                state, event = history.pop(), "undone"
        elif not state.waiting and not state.aboard:
            event = "complete"
        else:
            successor, event = step(rows, state, action)
            if successor != state:
                history.append(state)
                state = successor
            else:
                event = "blocked"
        ok, _ = observe(event)
        return activated and ok

    _, start = observe("ready")
    t.test(
        "chart",
        start["boat"] == _keys([origin.pos])
        and start["people"] == _keys(origin.waiting)
        and start["dock"] == _keys(_tiles(rows, "D"))
        and start["reefs"] == _keys(_tiles(rows, "#"))
        and text(page, "#chart") == fixture["name"],
    )
    t.test("controls", all(named(a) for a in [*VECTORS, "undo", "reset"]))
    live = page.locator('#status[role="status"], #status[aria-live="polite"]').count() == 1
    winning = route(rows, origin, "complete")
    before = ink(page, "#sea")
    pointer_ok = play(winning[0], pointer=True)
    after = ink(page, "#sea")
    t.test("paint", all(_changed(before, after, pt, *size) for pt in (origin.pos, state.pos)))
    actions = [play(a) for a in ("undo", winning[0], "undo")]
    t.test("steering", pointer_ok and all(actions))

    blocked = []
    for obstacle in ("shore", "reef", "full"):
        path = route(rows, origin, obstacle)
        attempts = [play(a) for a in [*path, "undo", "reset"]]
        if not all(attempts):
            blocked.append(obstacle)
    t.test("barriers", not blocked, ", ".join(blocked))

    trip = [play(a) for a in winning]
    t.capture("homecoming")
    # On this square at least one adjacent turn is legal on an unfinished route.
    escape = next(a for a in VECTORS if step(rows, state, a)[0] != state)
    recovery = [play(a) for a in (escape, "undo", winning[-1], "reset", "undo")]
    t.test("rescue", all(trip + recovery))
    if not live:
        failures["announcements"] = "Missing live status semantics"
    for slug in ("positions", "ledger", "announcements"):
        t.test(slug, slug not in failures, failures.get(slug, ""))
