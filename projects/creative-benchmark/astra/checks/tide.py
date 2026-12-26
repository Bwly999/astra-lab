"""Infer a linear map from the visible axis. Test projected values and painted ink."""

from PIL import ImageChops

from .common import contrast, ink, text

# SVG user coordinates are not screen coordinates. Project through the complete
# transformation matrix so responsive viewBoxes and transformed groups work.
_OBSERVE = r"""() => {
 const s=document.querySelector('svg#profile');
 if(!s)return null;
 const B=s.getBoundingClientRect();
 function read(e){
   if(!e)return null;
   let b=e.getBoundingClientRect();
   for(let p=e;p;p=p.parentElement){
     const c=getComputedStyle(p);
     if(c.visibility!=='visible'||c.display==='none'||+c.opacity<.5)return null;
   }
   if(e.tagName==='line'){
     const xy=i=>new DOMPoint(e['x'+i].baseVal.value,e['y'+i].baseVal.value)
       .matrixTransform(e.getScreenCTM());
     const a=xy(1),z=xy(2);
     return [a.x-B.left,a.y-B.top,z.x-B.left,z.y-B.top];
   }
   if(b.width<1||b.height<1||b.left<B.left-1||b.top<B.top-1||
      b.right>B.right+1||b.bottom>B.bottom+1)return null;
   return {x:b.left-B.left,w:b.width,y:b.top-B.top+b.height/2,h:b.height,
     text:e.textContent.trim(),size:parseFloat(getComputedStyle(e).fontSize)};
 }
 const q=k=>read(s.querySelector(k));
 const rows=[...s.querySelectorAll('g[data-pier]')].map(g=>({
    id:g.dataset.pier,name:read(g.querySelector('text.name')),value:read(g.querySelector('text.value')),
    bars:[...g.querySelectorAll('rect.bar')].map(read),ranges:[...g.querySelectorAll('line.range')].map(read)
 }));
 return {rows,scale:q('line#scale'),zero:q('line#zero'),min:q('text#min'),max:q('text#max'),
   label:s.getAttribute('role')==='img'?s.getAttribute('aria-label')||'':''};
}"""


def _difference(page, base, selectors):
    if base is None:
        return None
    style = page.add_style_tag(content=selectors + "{opacity:0 !important}")
    try:
        changed = ink(page, "#profile")
    finally:
        style.evaluate("e=>e.remove()")
    if changed is None or changed.size != base.size:
        return None
    r, g, b = ImageChops.difference(base, changed).split()
    return ImageChops.lighter(ImageChops.lighter(r, g), b)


def _marked(mask, x, y, xpad=2, ypad=2):
    if mask is None or not (0 <= x <= mask.width and 0 <= y <= mask.height):
        return False
    return (
        mask.crop((int(x) - xpad, int(y) - ypad, int(x) + xpad + 1, int(y) + ypad + 1)).getextrema()[1] >= 24
    )


def _spans(mask, left, right, y, pad):
    return all(_marked(mask, left + a * (right - left), y, ypad=pad) for a in (0.12, 0.37, 0.63, 0.88))


def _axis(d, limits, mask):
    if not d["scale"] or not d["zero"] or not d["min"] or not d["max"]:
        return False
    a, b, c, h = d["scale"]
    x, top, x2, bottom = d["zero"]
    lo, hi = limits
    z = a + (c - a) * -lo / (hi - lo)
    labels = all(
        d[k]["text"] == str(v) and abs(d[k]["x"] + d[k]["w"] / 2 - pos) <= 10
        for k, v, pos in (("min", lo, a), ("max", hi, c))
    )
    return (
        labels
        and c - a >= 139.99
        and abs(b - h) <= 2
        and abs(x - z) <= 2
        and abs(x2 - z) <= 2
        and all(
            row["name"] and min(top, bottom) - 2 <= row["name"]["y"] <= max(top, bottom) + 2
            for row in d["rows"]
        )
        and _spans(mask, a, c, b, 2)
        and sum(_marked(mask, x, top + (bottom - top) * f / 20) for f in range(1, 20)) >= 3
    )


def _marks(d, fixture, bars, ranges):
    if not d["scale"] or len(d["rows"]) != len(fixture["records"]):
        return False, False
    a, _, b, _ = d["scale"]
    lo, hi = fixture["axis"]

    def x(v):
        return a + (b - a) * (v - lo) / (hi - lo)

    geometry = b > a
    painted = True
    for rec, row in zip(fixture["records"], d["rows"]):
        v = rec["cm"]
        if not row["name"]:
            return False, False
        center = row["name"]["y"]
        if not v:
            geometry &= not row["bars"]
        elif len(row["bars"]) == 1 and row["bars"][0]:
            r = row["bars"][0]
            lx, rx = sorted([x(v), x(0)])
            geometry &= (
                abs(r["x"] - lx) <= 2
                and abs(r["x"] + r["w"] - rx) <= 2
                and 11.99 <= r["h"] <= 36.01
                and abs(r["y"] - center) <= 5
            )
            painted &= _spans(bars, r["x"], r["x"] + r["w"], r["y"], 5)
        else:
            geometry = painted = False
        if v is None:
            geometry &= not row["ranges"]
        elif len(row["ranges"]) == 1 and row["ranges"][0]:
            left, y, right, y2 = row["ranges"][0]
            geometry &= (
                abs(left - x(rec["low"])) <= 2
                and abs(right - x(rec["high"])) <= 2
                and abs(y - y2) <= 2
                and abs(y - center) <= 5
            )
            painted &= _spans(ranges, left, right, y, 2)
        else:
            geometry = painted = False
    return bool(geometry), bool(painted)


def signed(n):
    return "Missing" if n is None else ("+" if n > 0 else "") + str(n)


def check(page, fixture, t):
    records = fixture["records"]
    peak = max((r for r in records if r["cm"] is not None), key=lambda r: abs(r["cm"]))
    t.test("peak", text(page, "#peak") == f"{peak['name']} · {signed(peak['cm'])} cm")
    data = page.evaluate(_OBSERVE)
    if not data:
        for key in ("structure", "paint", "axis", "geometry", "values", "equivalent", "legibility"):
            t.test(key, False, "Missing chart")
        return
    rows = data["rows"]
    aligned = len(rows) == len(records) and all(
        r["name"] and r["value"] and abs(r["name"]["y"] - r["value"]["y"]) <= 5 and r["id"] == rec["id"]
        for r, rec in zip(rows, records)
    )
    t.test(
        "structure", aligned and all(b["name"]["y"] - a["name"]["y"] >= 31.99 for a, b in zip(rows, rows[1:]))
    )
    t.test(
        "values",
        aligned
        and text(page, "h1") == fixture["station"]
        and fixture["date"] in page.locator("body").inner_text()
        and all(
            row["name"]["text"] == rec["name"] and row["value"]["text"] == signed(rec["cm"])
            for row, rec in zip(rows, records)
        ),
    )
    t.test(
        "legibility",
        aligned
        and "cm" in page.locator("body").inner_text()
        and all(min(r["name"]["size"], r["value"]["size"]) >= 12 for r in rows)
        and min(contrast(page, k) for k in ("h1", "#peak")) >= 4.5,
    )
    expected = [
        [r["name"], signed(r["cm"]), "Missing" if r["cm"] is None else f"{r['low']} to {r['high']}"]
        for r in records
    ]
    alt = page.evaluate("""() => {
      const table=document.querySelector('table#values');
      if(!table?.caption?.textContent.includes('cm') || table.querySelectorAll('thead th').length!==3
         || !table.checkVisibility({opacityProperty:true,visibilityProperty:true})
         || table.closest('[aria-hidden=true],[inert]'))return null;
      return [...table.querySelectorAll('tbody tr')].map(tr=>tr.querySelector('th[scope=row]')?
        [...tr.cells].map(e=>e.innerText.trim()):[]);
    }""")
    t.test("equivalent", alt == expected and len(data["label"]) >= 18 and fixture["station"] in data["label"])
    base = ink(page, "#profile")
    axis = _difference(page, base, "#profile #scale,#profile #zero")
    t.test("axis", _axis(data, fixture["axis"], axis))
    geometry, painted = _marks(
        data,
        fixture,
        _difference(page, base, "#profile rect.bar"),
        _difference(page, base, "#profile line.range"),
    )
    t.test("geometry", geometry)
    t.test("paint", painted)
