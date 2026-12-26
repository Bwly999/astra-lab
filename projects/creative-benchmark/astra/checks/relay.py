"""Build an independent schedule and inspect the actual diagram in screen space."""

from itertools import combinations
from math import dist, hypot

from PIL import ImageChops

from .common import contrast, ink, text


def critical(fixture):
    """Enumerate complete paths in these small DAGs. Durations include both endpoints."""
    durations = {s["id"]: s["minutes"] for s in fixture["steps"]}
    successors = {s: [] for s in durations}
    sources = set(durations)
    for a, b in fixture["edges"]:
        successors[a].append(b)
        sources.discard(b)

    def walks(path):
        after = successors[path[-1]]
        if not after:
            yield (-sum(durations[n] for n in path), path)
        for n in after:
            yield from walks(path + (n,))

    negative, path = min(walk for start in sources for walk in walks((start,)))
    return -negative, path


def meets(point, box):
    x, y = point
    left, top, right, bottom = box
    return (
        left - 4 <= x <= right + 4
        and top - 4 <= y <= bottom + 4
        and min(abs(left - x), abs(right - x), abs(top - y), abs(bottom - y)) <= 4
    )


def intersects(start, end, box):
    """Parametric segment clipping against the card interior, with 1px tolerance."""
    first, last = 0, 1
    for a, b, low, high in zip(start, end, box[:2], box[2:]):
        if a == b:
            if not low + 1 < a < high - 1:
                return False
            continue
        u, v = sorted(((low + 1 - a) / (b - a), (high - 1 - a) / (b - a)))
        first, last = max(first, u), min(last, v)
        if first >= last:
            return False
    return True


def valid_edge(edge, boxes):
    a, b = edge["a"], edge["b"]
    p = edge["points"]
    if a not in boxes or b not in boxes or not 2 <= len(p) <= 12:
        return False
    if not meets(p[0], boxes[a]) or not meets(p[-1], boxes[b]):
        return False
    segments = list(zip(p, p[1:]))
    return sum(dist(v, w) for v, w in segments) >= 18 and not any(
        intersects(v, w, box) for key, box in boxes.items() if key not in (a, b) for v, w in segments
    )


def spaced(boxes, w, h):
    return (
        270 <= w <= 1200
        and 0 < h <= 1180
        and all(
            0 <= left < right <= w + 1 and 0 <= top < bottom <= h + 1 for left, top, right, bottom in boxes
        )
        and all(
            max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3]) >= 5.99 for a, b in combinations(boxes, 2)
        )
    )


_READ = r"""() => {
 const s=document.querySelector('svg#network');
 if(!s)return null;
 const viewport=s.getBoundingClientRect();
 function rect(e){
   const b=e?.getBoundingClientRect();
   return b ? [b.left-viewport.left,b.top-viewport.top,b.right-viewport.left,b.bottom-viewport.top] : null;
 }
 function visible(e){
   if(!e)return false;
   for(let n=e;n;n=n.parentElement){
     const css=getComputedStyle(n);
     if(css.display==='none'||css.visibility!=='visible'||+css.opacity<.5)return false;
   }
   return true;
 }
 function field(e,box){
   if(!visible(e)||!box)return null;
   const [l,t,r,b]=rect(e),size=parseFloat(getComputedStyle(e).fontSize)*Math.hypot(e.getScreenCTM().a,e.getScreenCTM().b);
   return {value:e.textContent.trim(),ok:l>=box[0]-1 && r<=box[2]+1 && t>=box[1]-1 && b<=box[3]+1 &&
     size>=11.99 && r>l && b>t && getComputedStyle(e).fill!=='none'};
 }
 const nodes=[...s.querySelectorAll('g[data-node]')].map(g=>{
   const card=g.querySelector('rect.box'),box=visible(card)?rect(card):null;
   return {id:g.dataset.node,box,label:field(g.querySelector('text.label'),box),time:field(g.querySelector('text.time'),box)};
 });
 const edges=[...s.querySelectorAll('polyline[data-from][data-to]')].map(e=>{
   const matrix=e.getScreenCTM(),css=getComputedStyle(e),ref=css.markerEnd.match(/#([^"')]+)/);
   const marker=ref && document.getElementById(ref[1]);
   const arrow=marker?.querySelector('path,polygon');
   const factor=css.vectorEffect==='non-scaling-stroke'?1:Math.hypot(matrix.a,matrix.b);
   const points=Array.from(e.points).slice(0,13).map(p=>{
     const q=p.matrixTransform(matrix);return [q.x-viewport.left,q.y-viewport.top];
   });
   return {a:e.dataset.from,b:e.dataset.to,points,stroke:parseFloat(css.strokeWidth)*factor,
     drawn:visible(e)&&css.stroke!=='none'&&css.strokeDasharray==='none'&&
      marker?.tagName==='marker'&&!!arrow&&getComputedStyle(arrow).fill!=='none'&&visible(arrow)};
 });
 return {nodes,edges,w:viewport.width,h:viewport.height,
    name:s.getAttribute('role')==='img'?s.getAttribute('aria-label')||'':''};
}"""


def drawn(page, edges):
    if not edges or not all(e.get("drawn") and e["stroke"] >= 1.49 for e in edges):
        return False
    before = ink(page, "#network")
    css = page.add_style_tag(content="#network polyline[data-from]{opacity:0!important}")
    try:
        after = ink(page, "#network")
    finally:
        css.evaluate("e=>e.remove()")
    if before is None or after is None or before.size != after.size:
        return False
    r, g, b = ImageChops.difference(before, after).split()
    difference = ImageChops.lighter(ImageChops.lighter(r, g), b)
    for edge in edges:
        checked = False
        for a, b in zip(edge["points"], edge["points"][1:]):
            if hypot(a[0] - b[0], a[1] - b[1]) < 4:
                continue
            for fraction in (0.25, 0.5, 0.75):
                x, y = [int(c + (d - c) * fraction) for c, d in zip(a, b)]
                if not 0 <= x < before.width or not 0 <= y < before.height:
                    return False
                if difference.crop((x - 2, y - 2, x + 3, y + 3)).getextrema()[1] < 20:
                    return False
                checked = True
        if not checked:
            return False
    return True


def check(page, fixture, t):
    total, path = critical(fixture)
    hot = set(zip(path, path[1:]))
    names = {s["id"]: s["label"] for s in fixture["steps"]}
    edges = sorted(tuple(e) for e in fixture["edges"])
    items = page.locator("ol#route > li")
    t.test(
        "critical",
        text(page, "#duration") == f"{total} min"
        and items.count() == len(path)
        and [text(page, f"#route > li:nth-child({i + 1})") for i in range(len(path))]
        == [names[k] for k in path],
    )
    data = page.evaluate(_READ)
    if not data:
        for key in ("topology", "layout", "wiring", "drawing", "emphasis", "type", "alternative"):
            t.test(key, False, "Missing diagram")
        return
    cards = data["nodes"]
    wires = data["edges"]
    actual = sorted((e["a"], e["b"]) for e in wires)
    nodes = {n["id"]: n for n in cards if n["box"] and n["label"] and n["time"]}
    boxes = {k: n["box"] for k, n in nodes.items()}
    complete = len(nodes) == len(names) == len(cards) and set(nodes) == set(names)
    t.test(
        "topology",
        complete
        and edges == actual
        and text(page, "h1") == fixture["title"]
        and all(
            nodes[s["id"]]["label"]["value"] == s["label"]
            and nodes[s["id"]]["time"]["value"] == f"{s['minutes']} min"
            for s in fixture["steps"]
        ),
    )
    t.test("layout", complete and spaced(list(boxes.values()), data["w"], data["h"]))
    t.test("wiring", actual == edges and all(valid_edge(e, boxes) for e in wires))
    t.test("drawing", len(wires) == len(edges) and drawn(page, wires))
    normal = [e["stroke"] for e in wires if (e["a"], e["b"]) not in hot]
    t.test(
        "emphasis",
        actual == edges
        and all(e["stroke"] >= 1.6 * max(normal, default=0) - 0.01 for e in wires if (e["a"], e["b"]) in hot),
    )
    t.test(
        "type",
        complete
        and all(n["label"]["ok"] and n["time"]["ok"] for n in cards)
        and min(contrast(page, k) for k in ("h1", "#duration")) >= 4.5,
    )
    trigger = "details#handoffs:not([open]) > summary"
    expected = sorted(names[a] + " → " + names[b] for a, b in edges)
    equivalent = False
    if text(page, trigger):
        page.locator(trigger).first.press("Enter")
        rows = page.locator("details#handoffs[open] li")
        equivalent = (
            rows.count() == len(edges)
            and all(row.is_visible() for row in rows.all())
            and sorted(v.strip() for v in rows.all_inner_texts()) == expected
        )
    t.test("alternative", equivalent and len(data["name"]) >= 20 and fixture["title"] in data["name"])
