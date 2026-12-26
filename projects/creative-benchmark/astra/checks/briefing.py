"""Test the changing decision, three actual slides and the quantitative evidence."""

from PIL import ImageChops

from .common import contrast, ink, text, visible


def decision(f):
    options, budget = f["options"], f["budget"]
    eligible = [x for x in options if x["stepFree"] and x["cost"] <= budget]
    if not eligible:
        gap = min(x["cost"] for x in options if x["stepFree"]) - budget
        return None, ["Rework the options", "0 places", f"{gap} cr short"]
    selected = min(eligible, key=lambda x: (-x["sessions"] * x["seats"], x["cost"], x["id"]))
    return selected, [
        selected["name"],
        f"{selected['sessions'] * selected['seats']} places",
        f"{budget - selected['cost']} cr left",
    ]


def _status(page, index):
    return page.evaluate(
        """n=>{
      const slides=[...document.querySelectorAll('section[data-slide]')];
      const show=e=>!!e&&e.checkVisibility({opacityProperty:true,visibilityProperty:true});
      const active=slides.filter(show);
      const current=active[0], h2=current?.querySelector('h2');
      const prev=document.querySelector('button#prev'),next=document.querySelector('button#next');
      const state=slides.length===3 && active.length===1 && +current.dataset.slide===n &&
        show(prev)&&show(next)&&prev.disabled===(n===1)&&next.disabled===(n===3);
      const fit=e=>{
        if(!e)return false;
        const r=e.getBoundingClientRect();
        return r.width>0 && r.height>0 && r.top>=-1 && r.left>=-1 && r.right<=innerWidth+1 &&
        r.bottom<=innerHeight+1 && e.scrollHeight<=e.clientHeight+2 && e.scrollWidth<=e.clientWidth+2;
      };
      const b=current?.getBoundingClientRect();
      const format=fit(current)&&fit(prev)&&fit(next)&&
        (innerWidth<800 || (b.width>=840 && Math.abs(b.width/b.height*9/16-1)<=.03));
      const oriented=show(h2)&&parseFloat(getComputedStyle(h2).fontSize)>=24 &&
        slides.every(e=>show(e)||e.hidden||e.inert||getComputedStyle(e).display==='none'||e.getAttribute('aria-hidden')==='true');
      return {state,format,oriented};
    }""",
        index,
    )


def _evidence(page, f, winner):
    expected = []
    for opt in f["options"]:
        verdict = (
            "Choose"
            if opt == winner
            else "Stairs"
            if not opt["stepFree"]
            else "Over cap"
            if opt["cost"] > f["budget"]
            else "Eligible"
        )
        expected.append(
            [
                opt["id"],
                opt["name"],
                f"{opt['cost']} cr",
                str(opt["seats"] * opt["sessions"]),
                "Yes" if opt["stepFree"] else "No",
                verdict,
            ]
        )
    rows = page.evaluate("""()=>{
      const tab=document.querySelector('section[data-slide="2"] table#bids');
      const th=tab?.querySelectorAll('thead th');
      if(th?.length!==5||[...th].some(e=>!e.innerText.trim()))return [];
      return [...tab.querySelectorAll('tbody tr')].map(e=>{
        const rect=k=>e.cells[2]?.querySelector(k)?.getBoundingClientRect();
        const m=rect('[data-meter]'),b=rect('[data-meter] [data-fill]');
        const cells=[...e.cells];
        return {data:[e.dataset.site,...cells.map(c=>c.innerText.trim())],
         size:cells.every(c=>c.checkVisibility({opacityProperty:true,visibilityProperty:true})
              &&parseFloat(getComputedStyle(c).fontSize)>=12)&&!!cells[0]?.matches('th[scope=row]'),
         meter:m&&b?[m.width,m.height,b.width,b.height,b.x-m.x]:null};
      });
    }""")
    if len(rows) != len(expected):
        return False, False, False
    correct = [r["data"] for r in rows] == expected
    maximum = max(int(x[3]) for x in expected)
    paint = True
    for i, (row, target) in enumerate(zip(rows, expected)):
        if not row["meter"]:
            return False, False, False
        w, h, fill, height, offset = row["meter"]
        correct &= abs(fill - w * int(target[3]) / maximum) <= 2 and abs(offset) <= 2
        if w < 36 or min(height, h) < 5 or fill <= 0:
            paint = False
            continue
        q = f"table#bids tbody tr:nth-child({i + 1}) [data-meter]"
        before = ink(page, q)
        css = page.add_style_tag(content=q + " [data-fill]{opacity:0!important}")
        try:
            after = ink(page, q)
        finally:
            css.evaluate("e=>e.remove()")
        if before is None or after is None or before.size != after.size:
            paint = False
            continue
        r, g, b = ImageChops.difference(before, after).split()
        changed = ImageChops.lighter(ImageChops.lighter(r, g), b)
        paint &= sum(changed.histogram()[24:]) >= 0.25 * fill * height
    return correct, paint, all(row["size"] for row in rows)


def check(page, fixture, t):
    chosen, decision_fields = decision(fixture)
    slides = []
    headings = []
    oriented = []
    for i in range(1, 4):
        if i > 1:
            if visible(page, "#next") and page.locator("#next").first.is_enabled():
                page.locator("#next").first.click()
            t.capture("comparison" if i == 2 else "action")
        slides.append(_status(page, i))
        prefix = f'section[data-slide="{i}"] '
        headings.append(text(page, prefix + "h2"))
        oriented.append(
            text(page, '#position[aria-live="polite"]') == f"{i} / 3"
            and slides[-1]["oriented"]
            and contrast(page, prefix + "h2") >= 4.5
        )
        if i == 1:
            t.test(
                "decision",
                text(page, "h1") == fixture["title"]
                and [text(page, prefix + k) for k in ("#winner", "#reach", "#margin")] == decision_fields,
            )
        elif i == 2:
            correct, paint, table = _evidence(page, fixture, chosen)
            t.test("evidence", correct)
            t.test("meters", paint)
            oriented.append(table)
        else:
            choice = chosen or fixture["fallback"]
            t.test(
                "handoff",
                all(text(page, prefix + "#" + k) == choice[k] for k in ("risk", "response", "owner"))
                and text(page, prefix + "#by") == fixture["by"],
            )
    t.test("format", all(s["format"] for s in slides))
    t.test("orientation", all(oriented) and all(headings) and len(set(headings)) == 3)
    pointer = all(s["state"] for s in slides)
    if visible(page, "#prev") and page.locator("#prev").first.is_enabled():
        page.locator("#prev").first.click()
    pointer &= _status(page, 2)["state"]
    t.test("navigation", pointer)
    keyboard = all(
        page.get_by_role("button", name=label, exact=True).count() == 1 for label in ("Previous", "Next")
    )
    focused = set()
    for _ in range(12):
        page.keyboard.press("Tab")
        active = page.evaluate("""()=>{
           const e=document.activeElement, s=getComputedStyle(e);
           return e.matches('button#next,button#prev') && e.matches(':focus-visible') &&
             ((s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=1)||s.boxShadow!=='none') ? e.id : '';
        }""")
        if active:
            focused.add(active)
        if len(focused) == 2:
            break
    keyboard &= len(focused) == 2
    for key, slide in (("Left", 1), ("Left", 1), ("Right", 2), ("Right", 3), ("Right", 3)):
        page.keyboard.press("Arrow" + key)
        keyboard &= _status(page, slide)["state"]
    t.test("keyboard", keyboard)
