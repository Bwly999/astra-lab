"""Drive real editor replacements and derive the expected reconciled view."""

import json
import re
from collections import defaultdict


from .common import box, text


def _integer(value, maximum):
    return type(value) in (int, float) and 0 <= value <= maximum and int(value) == value


def reconcile(records):
    """Resolve each group by revision and original position, ignoring invalid rows."""
    groups = defaultdict(list)
    for index, record in enumerate(records):
        if not isinstance(record, dict):
            continue
        code, name, rev, count = (record.get(key) for key in ("code", "name", "rev", "count"))
        if not isinstance(code, str) or not re.fullmatch(r"[a-zA-Z]{2}-[0-9]{2}", code.strip()):
            continue
        if not isinstance(name, str) or not name.strip() or not _integer(rev, 99):
            continue
        if isinstance(count, str) and re.fullmatch(r"[0-9]{1,4}", count.strip()):
            count = int(count.strip())
        if _integer(count, 9999):
            groups[code.strip().upper()].append((int(rev), index, " ".join(name.split()), int(count)))
    lots = []
    for code, group in groups.items():
        rev, _, name, count = max(group)
        lots.append((code, name, rev, count))
    valid = sum(map(len, groups.values()))
    return lots, len(records) - valid, valid - len(lots)


def _view(lots, query, order):
    key = " ".join(query.lower().split())
    filtered = [row for row in lots if key in row[0].lower() or key in row[1].lower()]
    return sorted(filtered, key=lambda row: (order * row[3], row[0]))


_READ = r"""
() => {
  function shown(e){
    return !!(e && e.getBoundingClientRect().width && e.getBoundingClientRect().height &&
      e.checkVisibility({checkOpacity:true, checkVisibilityCSS:true}));
  }
  const label = e=>shown(e) ? (e.innerText??e.textContent).replace(/\s+/g,' ').trim().slice(0,200) : '';
  const select = selector => document.querySelector(selector);
  const headings = [...document.querySelectorAll('#ledger thead th')].filter(shown).slice(0,5);
  const rows=[...document.querySelectorAll('#ledger tbody tr')].filter(shown).slice(0,64);
  return {
    rows:rows.map(row=>[row.dataset.code??'', ...[...row.querySelectorAll('td')].slice(0,5)
                         .map(cell=>[cell.dataset.key??'',label(cell)])]),
    headers:headings.map(h=>[h.scope,label(h).toLowerCase(),h.getAttribute('aria-sort')]),
    counts:['#visible','#stock','#invalid','#replaced'].map(s=>label(select(s))),
    empty:label(select('#empty')),
    status:label(select('#status')).toLowerCase(),
    needle:select('#filter')?.value?.slice(0,200),
    live:!!select('#status[role="status"],#status[aria-live="polite"]'),
    markup:!!select('#ledger [data-seed-sentinel]'),
    branch:label(select('#branch'))
  };
}
"""


def _controls(page):
    controls = [
        ("textarea#source", "JSON"),
        ("input#filter", "Filter"),
        ("button#import", "Import"),
        ("button#restore", "Restore"),
        ("#ledger th button#sort", "Count"),
    ]
    for selector, word in controls:
        target = box(page, selector)
        locator = page.locator(selector)
        if not target or min(target["width"], target["height"]) < 32 or locator.count() != 1:
            return False
        if not locator.evaluate("e=>!e.disabled && e.tabIndex>=0"):
            return False
        if "button" in selector:
            role = page.get_by_role("button", name=re.compile(word, re.I))
        else:
            role = page.get_by_label(re.compile(word, re.I))
            if not locator.evaluate(
                """(e,word)=>!e.readOnly && [...e.labels].some(l=>l.offsetHeight &&
                   l.innerText.toLowerCase().includes(word))""",
                word.lower(),
            ):
                return False
        if locator.and_(role).count() != 1:
            return False
    return page.locator("#filter").evaluate("e=>['search','text'].includes(e.type)")


def _headers(headers, order):
    if len(headers) != 4:
        return False
    for i, (scope, value, direction) in enumerate(headers):
        if scope != "col" or ("code", "variety", "rev", "count")[i] not in value:
            return False
        if i == (3 if order else 0):
            if direction != ("descending" if order < 0 else "ascending"):
                return False
        elif direction not in (None, "none"):
            return False
    return True


def _source(page):
    return page.evaluate("()=>document.querySelector('textarea#source')?.value.slice(0,32768) ?? ''")


def _original(page, records):
    try:
        parsed = json.loads(_source(page))
    except (ValueError, RecursionError):
        return False
    return json.dumps(parsed, sort_keys=True) == json.dumps(records, sort_keys=True)


def _act(page, selector, value=None, keyboard=False):
    control = page.locator(selector)
    if control.count() != 1:
        return False
    if value is not None:
        control.fill(value)
    elif keyboard:
        control.press("Enter")
    else:
        control.click()
    return True


def check(page, fixture, t):
    original = fixture["records"]
    data = reconcile(original)
    query, order = "", 0
    failed = {}

    def expect(slug, condition, detail):
        if not condition:
            failed.setdefault(slug, detail)

    def observe(event, slug):
        snapshot = page.evaluate(_READ)
        lots, invalid, replaced = data
        rows = _view(lots, query, order)
        expected_rows = [
            [code, ["code", code], ["name", name], ["rev", str(rev)], ["count", str(count)]]
            for code, name, rev, count in rows
        ]
        visible = [str(len(rows)), str(sum(row[3] for row in rows))]
        stage = f"After {event} with {len(rows)} visible lots"
        expect(
            slug,
            snapshot["rows"] == expected_rows
            and snapshot["needle"] == query
            and bool(snapshot["empty"]) == (not rows),
            stage,
        )
        expect("audit", snapshot["counts"][2:] == [str(invalid), str(replaced)], stage)
        expect("stock", snapshot["counts"][:2] == visible, stage)
        expect("semantics", _headers(snapshot["headers"], order), stage)
        expect("messages", snapshot["live"] and re.match(r"^" + event + r"\b", snapshot["status"]), stage)
        literals = {name for _, name, _, _ in rows if "<" in name or "&" in name}
        rendered = {cell[1] for row in snapshot["rows"] for cell in row[1:] if cell[0] == "name"}
        expect("literal", not snapshot["markup"] and literals <= rendered, stage)

    def sort_by_count(keyboard):
        nonlocal order
        order = -1 if order == 1 else 1
        expect("sorting", _act(page, "button#sort", keyboard=keyboard), "Sort activation")
        observe("sorted", "sorting")

    def replace(rows):
        nonlocal data, order, query
        data, order, query = reconcile(rows), 0, ""
        imported = _act(page, "textarea#source", json.dumps(rows)) and _act(page, "button#import")
        expect("replacement", imported, "Could not submit valid JSON")
        observe("imported", "replacement")

    t.test("controls", _controls(page))
    table = page.get_by_role("table", name=re.compile(r"\S")).and_(page.locator("#ledger"))
    expect("semantics", table.count() == 1, "Missing named table")
    expect("reconcile", text(page, "#branch") == fixture["branch"], "Branch label")
    expect("replacement", _original(page, original), "Initial source array")
    observe("ready", "reconcile")
    sort_by_count(False)
    sort_by_count(True)
    two_words = next(row[1] for row in data[0] if " " in row[1])
    # Keep a proper subset with a nontrivial sort order during error recovery.
    subset = next(
        c
        for c in "abcdefghijklmnopqrstuvwxyz0123456789"
        if 1 < len(_view(data[0], c, order)) < len(data[0])
        and _view(data[0], c, order) != _view(data[0], c, 0)
    )
    for query in (
        "  " + two_words.upper().replace(" ", "   ") + " ",
        "[",
        "absent lot",
        "",
        data[0][0][0].lower(),
        subset,
    ):
        search = "input#filter:is([type=search],[type=text],:not([type]))"
        expect("filtering", _act(page, search, query), "Could not search")
        observe("filtered", "filtering")

    for broken in ('[{"code":"AB-01"', '{"records":[]}'):
        submitted = _act(page, "textarea#source", broken) and _act(page, "button#import")
        expect("recovery", submitted and _source(page) == broken, "Source lost after invalid JSON")
        observe("error", "recovery")
    t.capture("import-error")

    # Reverse duplicate ties, add numeric boundaries, then attempt to displace
    # a valid record with a malformed one of the same revision.
    alternative = list(reversed(original)) + [
        {
            "code": " zw-90 ",
            "name": "<mark data-seed-sentinel>New</mark> &amp; old",
            "count": "9999",
            "rev": 99,
        },
        {"code": "ZW-90", "name": "Out of range", "count": "10000", "rev": 99},
        {"code": "PR-00", "name": " River  \t branch ", "count": "0000", "rev": 0},
        {"code": "DB-55", "name": "Dusk", "count": 0, "rev": 98},
    ]
    replace(alternative)
    observe("imported", "reconcile")
    sort_by_count(True)
    replace([None, 7, {"code": "PO-00", "name": "Leaf", "rev": False, "count": 2}])
    replace([])
    data = reconcile(original)
    expect(
        "replacement",
        _act(page, "button#restore") and _original(page, original),
        "Original source was not restored",
    )
    observe("restored", "replacement")
    for slug in (
        "reconcile",
        "audit",
        "stock",
        "filtering",
        "sorting",
        "recovery",
        "replacement",
        "literal",
        "semantics",
        "messages",
    ):
        t.test(slug, slug not in failed, failed.get(slug, ""))
