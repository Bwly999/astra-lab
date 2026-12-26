"""Compare a live print proof against independent budget and slot calculations."""

import re
from itertools import combinations

from PIL import ImageChops, ImageStat

from .common import box, ink, text


def remaining(fixture, quantities):
    copies = sum(quantities)
    costs = [job["cost"] * n + fixture["setup"] for job, n in zip(fixture["jobs"], quantities) if n]
    return copies, fixture["rows"] * fixture["columns"] - copies, fixture["budget"] - sum(costs)


def _overflow(fixture, initial, kind):
    """Find an edit that violates exactly one constraint."""
    for i, job in enumerate(fixture["jobs"]):
        for amount in range(initial[i] + 1, job["limit"] + 1):
            trial = initial.copy()
            trial[i] = amount
            _, free, budget = remaining(fixture, trial)
            if free < 0 <= budget if kind == "sheet" else budget < 0 <= free:
                return i, amount
    raise ValueError("No independent " + kind + " overflow in fixture")


_READ = r"""
limit => {
  function shown(e) {
    if(!e || !e.getBoundingClientRect().width || !e.getBoundingClientRect().height) return false;
    for(let a=e;a;a=a.parentElement) {
      const s=getComputedStyle(a);
      if(s.visibility!=='visible' || +s.opacity<.5 || s.display==='none') return false;
    }
    return true;
  }
  function label(selector) {
    const e=document.querySelector(selector);
    return shown(e) ? (e.innerText ?? e.textContent).trim().slice(0,128) : '';
  }
  const proof=document.querySelector('#proof');
  const grid=proof?.getBoundingClientRect();
  const slots=shown(proof) ? [...proof.querySelectorAll('[data-slot]')].slice(0,limit+1).map(e=>{
    const r=e.getBoundingClientRect();
    return {n:e.dataset.slot,job:e.getAttribute('data-job'),visible:shown(e),
      rect:[r.left-grid.left,r.top-grid.top,r.width,r.height]};
  }) : [];
  return {
    dimensions:grid ? [grid.width,grid.height] : [0,0],
    slots,
    fields:[...document.querySelectorAll('[data-order] input[type=number]')].slice(0,4)
      .map(e=>shown(e)?e.value:''),
    counts:['#copies','#free','#ink'].map(label),
    status:label('#status').toLowerCase()
  };
}
"""


def _proof(snapshot, fixture, copies):
    rows, cols = fixture["rows"], fixture["columns"]
    wanted = [job["id"] for job, n in zip(fixture["jobs"], copies) for _ in range(n)]
    wanted.extend([""] * (rows * cols - len(wanted)))
    slots = {slot["n"]: slot for slot in snapshot["slots"]}
    if len(slots) != len(snapshot["slots"]) or len(slots) != len(wanted):
        return False
    w, h = snapshot["dimensions"]
    w, h = w / cols, h / rows
    boxes = []
    for i, job in enumerate(wanted):
        slot = slots.get(str(i))
        if not slot or not slot["visible"] or slot["job"] != job:
            return False
        x, y, sw, sh = slot["rect"]
        if not (max(0.65 * w, 36) <= sw <= w + 0.1 and max(0.65 * h, 36) <= sh <= h + 0.1):
            return False
        if (
            abs(x + sw / 2 - (i % cols + 0.5) * w) > 0.15 * w
            or abs(y + sh / 2 - (i // cols + 0.5) * h) > 0.15 * h
        ):
            return False
        if any(
            x < right - 0.1 and x + sw > left + 0.1 and y < bottom - 0.1 and y + sh > top + 0.1
            for left, top, right, bottom in boxes
        ):
            return False
        boxes.append((x, y, x + sw, y + sh))
    return True


def _thumbnails(image, snapshot):
    if image is None:
        return []
    width, height = snapshot["dimensions"]
    if width <= 0 or height <= 0:
        return []
    rx, ry = image.width / width, image.height / height
    thumbnails = []
    for slot in sorted(snapshot["slots"], key=lambda slot: int(slot["n"])):
        x, y, w, h = slot["rect"]
        clip = ((x + 0.1 * w) * rx, (y + 0.1 * h) * ry, (x + 0.9 * w) * rx, (y + 0.9 * h) * ry)
        thumbnails.append(image.crop(clip).resize((32, 32)))
    return thumbnails


def _distinct(first, second):
    return sum(ImageStat.Stat(ImageChops.difference(first, second)).mean) / 3 >= 14


def _artwork(before, after, initial):
    occupied = sum(initial)
    if len(before) <= occupied or len(before) != len(after):
        return False
    first = [before[sum(initial[:i])] for i in range(len(initial) + 1)]
    details = all(any(hi - lo >= 36 for lo, hi in tile.getextrema()) for tile in first[:-1])
    separable = all(_distinct(a, b) for a, b in combinations(first, 2))
    changed = all(_distinct(before[i], after[i]) for i in (0, occupied - 1))
    return details and separable and changed


def _named(page, selector, role, *words):
    target = box(page, selector)
    locator = page.locator(selector)
    if not target or min(target["height"], target["width"]) < 32 or locator.count() != 1:
        return False
    if not locator.evaluate("e=>!e.disabled && e.tabIndex>=0"):
        return False
    return all(
        locator.and_(page.get_by_role(role, name=re.compile(re.escape(w), re.I))).count() == 1 for w in words
    )


def check(page, fixture, t):
    jobs = fixture["jobs"]
    initial = [job["copies"] for job in jobs]
    counts = initial.copy()
    capacity = fixture["columns"] * fixture["rows"]
    edits, failed = [], {}
    expected_event = "ready"

    def order(i):
        return f'[data-order="{jobs[i]["id"]}"]'

    def field(i):
        return order(i) + ' input[type="number"]'

    def button(i, action):
        return order(i) + f' button[data-step="{action}"]'

    def described(i):
        job = jobs[i]
        line = text(page, order(i)).casefold()
        digits = re.findall(r"\b[0-9]+\b", line)
        return job["title"].casefold() in line and str(job["cost"]) in digits and str(job["limit"]) in digits

    def labeled(i):
        title = jobs[i]["title"]
        return (
            _named(page, field(i), "spinbutton", title)
            and page.locator(field(i)).evaluate(
                "(e,max)=>e.min==='0' && e.max===String(max) && e.step==='1'", jobs[i]["limit"]
            )
            and all(_named(page, button(i, action), "button", action, title) for action in ("more", "less"))
        )

    def observe():
        snapshot = page.evaluate(_READ, capacity)
        detail = "Expected " + expected_event + " with quantities " + str(counts)
        if snapshot["counts"] != list(map(str, remaining(fixture, counts))):
            failed.setdefault("totals", detail)
        grid = _proof(snapshot, fixture, counts)
        if not grid:
            failed.setdefault("imposition", detail)
        if not re.match(r"^" + expected_event + r"\b", snapshot["status"]):
            failed.setdefault("feedback", detail)
        return snapshot, grid, snapshot["fields"] == list(map(str, counts))

    def act(action, i=0, value=None, event="updated"):
        nonlocal counts, expected_event
        if action in ("undo", "reset"):
            control = page.locator("button#" + action)
        elif action in ("more", "less"):
            control = page.locator(button(i, action))
        else:
            control = page.locator(field(i))
        if control.count() != 1:
            return False
        if action in ("Enter", "Tab"):
            control.fill(str(value))
            control.press(action)
        else:
            control.click()
        if action == "undo":
            if edits:
                counts, expected_event = edits.pop(), "undone"
        elif action == "reset":
            counts, expected_event = initial.copy(), "ready"
            edits.clear()
        else:
            expected_event = event
            if event == "updated":
                edits.append(counts.copy())
                counts[i] = {"more": counts[i] + 1, "less": counts[i] - 1}.get(action, value)
        _, _, fields = observe()
        return fields

    snap, grid_ok, fields_ok = observe()
    ids = page.locator("[data-order]").evaluate_all("els=>els.slice(0,4).map(e=>e.dataset.order)")
    t.test(
        "quantities",
        text(page, "#edition") == fixture["name"]
        and fields_ok
        and ids == [job["id"] for job in jobs]
        and all(described(i) for i in range(len(jobs))),
    )
    t.test(
        "labels",
        all(labeled(i) for i in range(len(jobs)))
        and all(_named(page, "button#" + name, "button", name) for name in ("undo", "reset")),
    )
    if not page.locator('#status[role="status"],#status[aria-live="polite"]').count():
        failed["feedback"] = "Missing live status semantics"

    before = _thumbnails(ink(page, "#proof"), snap) if grid_ok else []
    typed = [act("Enter", 0, 0)]
    snap, grid_ok, _ = observe()
    after = _thumbnails(ink(page, "#proof"), snap) if grid_ok else []
    t.test("artwork", _artwork(before, after, initial))
    t.capture("rebalanced")
    typed.append(act("Tab", 2, 0))
    history = [act("undo"), act("undo"), act("more", 1), act("reset"), act("undo")]
    t.test("history", all(history))
    steps = [act(a, i) for i in range(len(jobs)) for a in ("more", "less")]
    t.test("editing", all(steps + typed))

    rejected = [act("less", 0)]
    for invalid in ("", -1, 1.5, jobs[0]["limit"] + 1):
        rejected.append(act("Enter", 0, invalid, "range"))
    rejected.append(act("undo"))
    for kind in ("sheet", "ink"):
        i, value = _overflow(fixture, initial, kind)
        rejected.extend(
            [act("reset"), act("less", 0), act("more", 0), act("Enter", i, value, kind), act("undo")]
        )
    t.test("limits", all(rejected))
    for slug in ("totals", "imposition", "feedback"):
        t.test(slug, slug not in failed, failed.get(slug, ""))
