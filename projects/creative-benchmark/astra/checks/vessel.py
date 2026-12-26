"""Independent checks on a ring mesh, its SVG projection and its painted silhouette."""

import math
from collections import Counter

from PIL import Image, ImageChops, ImageDraw, ImageFilter

from .common import box, contrast, ink, text


def _model(page, fixture):
    n, m = fixture["sides"], len(fixture["sections"])
    return page.evaluate(
        """([v,f]) => {
      const read=(a,length,point)=>{
        if(!Array.isArray(a) || a.length!==length) return null;
        const copy=[];
        for(let i=0;i<length;i++){
          const row=a[i];
          if(!Array.isArray(row) || row.length!==3) return null;
          const triple=[row[0],row[1],row[2]];
          if(!triple.every(x=>point ? Number.isFinite(x) && Math.abs(x)<=1000 :
            Number.isInteger(x) && x>=0 && x<v)) return null;
          copy.push(triple);
        }
        return copy;
      };
      return {vertices:read(window.mesh?.vertices,v,true), faces:read(window.mesh?.faces,f,false)};
    }""",
        [n * m + 2, 2 * n * m],
    )


def _profile(vertices, fixture):
    if not vertices:
        return False
    n = fixture["sides"]
    pitch = math.tau / n
    previous = None
    for ring, (height, radius) in enumerate(fixture["sections"]):
        angles = []
        for x, y, z in vertices[ring * n : (ring + 1) * n]:
            if abs(z - height) > 0.01 or abs(math.hypot(x, y) - radius) > radius * 0.08 + 1e-8:
                return False
            angles.append(math.atan2(y, x))
        if previous is not None and abs(math.remainder(angles[0] - previous, math.tau)) > pitch / 2 + 1e-8:
            return False
        previous = angles[0]
        if any(
            abs(math.remainder(a - angles[0] - i * pitch, math.tau)) > math.radians(0.1)
            for i, a in enumerate(angles)
        ):
            return False
    height = fixture["sections"][-1][0]
    return all(math.dist(v, (0, 0, h)) <= 0.01 for v, h in zip(vertices[-2:], (0, height)))


def _cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def _volume(vertices, faces):
    """Sum oriented tetrahedra with the world origin as their fourth point."""
    return (
        math.fsum(
            sum(x * y for x, y in zip(vertices[a], _cross(vertices[b], vertices[c]))) for a, b, c in faces
        )
        / 6
    )


def _closed(vertices, faces, fixture):
    if not vertices or not faces:
        return False
    n, levels = fixture["sides"], len(fixture["sections"])
    bottom = n * levels
    triangles = {frozenset(f) for f in faces}
    if len(triangles) != 2 * bottom or _volume(vertices, faces) <= 0:
        return False
    edges = Counter()
    for a, b, c in faces:
        ab = [x - y for x, y in zip(vertices[b], vertices[a])]
        ac = [x - y for x, y in zip(vertices[c], vertices[a])]
        if math.hypot(*_cross(ab, ac)) <= 2e-6:
            return False
        edges.update(((a, b), (b, c), (c, a)))
    if any(count != 1 or edges[b, a] != 1 for (a, b), count in edges.items()):
        return False

    def has(a, b, c):
        return frozenset((a, b, c)) in triangles

    # The prescribed cap fans and all ring cells account for every face.
    # This stronger condition also rules out disconnected closed components.
    for i in range(n):
        j = (i + 1) % n
        if not has(bottom, i, j) or not has(bottom + 1, bottom - n + i, bottom - n + j):
            return False
        for base in range(0, bottom - n, n):
            a, b = base + i, base + j
            c, d = a + n, b + n
            if not ((has(a, b, d) and has(a, d, c)) or (has(a, b, c) and has(b, d, c))):
                return False
    return True


def _project(vertices, height, yaw):
    a, e = math.radians(yaw), math.radians(20)
    for x, y, z in vertices:
        d = x * math.cos(a) + y * math.sin(a)
        yield (y * math.cos(a) - x * math.sin(a), d * math.sin(e) - (z - height / 2) * math.cos(e))


_PROJECTION = r"""count => {
  const svg=document.querySelector('svg#model');
  if(!svg) return null;
  const v=svg.viewBox.baseVal, r=svg.getBoundingClientRect();
  if(v.x!==-110 || v.y!==-110 || v.width!==220 || v.height!==220) return null;
  const nodes=svg.querySelectorAll('polygon'), points=Array(count).fill(null);
  if(nodes.length!==count || r.width===0 || r.height===0) return null;
  for(const p of nodes){
    const i=Number(p.dataset.face), m=p.getScreenCTM(), style=getComputedStyle(p);
    if(String(i)!==p.dataset.face || !Number.isInteger(i) || i<0 || i>=count ||
       points[i] || p.points.length!==3 || !m || style.fill==='none' ||
       Number(style.fillOpacity)<0.95) return null;
    for(let el=p;el!==svg;el=el.parentElement){
      const s=getComputedStyle(el);
      if(s.display==='none'||s.visibility!=='visible'||Number(s.opacity)<0.95)return null;
    }
    points[i]=Array.from(p.points,q=>{
      const pt=q.matrixTransform(m);
      return [(pt.x-r.x)*220/r.width-110,(pt.y-r.y)*220/r.height-110];
    });
  }
  return points;
}"""


def _changed(a, b, threshold):
    channels = ImageChops.difference(a, b).split()
    maximum = ImageChops.lighter(ImageChops.lighter(channels[0], channels[1]), channels[2])
    return maximum.point(lambda level: 255 if level >= threshold else 0)


def _silhouette(image, projected, faces):
    mask = Image.new("L", image.size)
    draw = ImageDraw.Draw(mask)
    for face in faces:
        draw.polygon([(projected[i][0] + 110, projected[i][1] + 110) for i in face], fill=255)
    inside = mask.filter(ImageFilter.MinFilter(5))
    outside = ImageChops.invert(mask.filter(ImageFilter.MaxFilter(5)))
    corners = [image.getpixel((x, y)) for x in (3, 216) for y in (3, 216)]
    paper = Counter(corners).most_common(1)[0][0]
    seen = _changed(image, Image.new("RGB", image.size, paper), 20)

    def coverage(region):
        return ImageChops.multiply(seen, region).histogram()[255] / max(1, region.histogram()[255])

    return coverage(inside) >= 0.88 and coverage(outside) <= 0.06


def _view(page, fixture, model, yaw):
    art = box(page, "svg#model")
    if not art or not (225 <= art["width"] <= 900) or abs(art["height"] - art["width"]) > 1:
        return None, False, False
    image = ink(page, "svg#model")
    if image is None:
        return None, False, False
    image = image.resize((220, 220), Image.Resampling.BILINEAR)
    faces, vertices = model["faces"], model["vertices"]
    if not faces or not vertices:
        return image, False, False
    expected = list(_project(vertices, fixture["sections"][-1][0], yaw))
    actual = page.evaluate(_PROJECTION, len(faces))
    correct = bool(actual) and all(
        abs(x - y) <= 0.2
        for triangle, points in zip(faces, actual)
        for i, point in zip(triangle, points)
        for x, y in zip(expected[i], point)
    )
    return image, correct, _silhouette(image, expected, faces)


def _activate(page, name, keyboard):
    button = page.get_by_role("button", name=name, exact=True)
    selector = name.lower()
    if (
        button.count() != 1
        or not button.is_enabled()
        or not button.evaluate("(el,id)=>el.matches('button#'+id)", selector)
    ):
        return False
    if keyboard:
        for _ in range(12):
            page.keyboard.press("Tab")
            if page.evaluate("document.activeElement.id") == selector:
                page.keyboard.press("Enter")
                break
        else:
            return False
    else:
        button.click()
    page.evaluate("() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
    return True


def _description(page):
    return contrast(page, "#volume") >= 4.5 and contrast(page, 'output#yaw[aria-live="polite"]') >= 4.5


def check(page, fixture, t):
    a, step = fixture["yaw"], fixture["step"]
    turn = (a + step) % 360
    model = _model(page, fixture)
    v, f = model["vertices"], model["faces"]
    t.test("profile", _profile(v, fixture))
    t.test("closed", _closed(v, f, fixture))
    ml = math.floor(_volume(v, f) / 1000 + 0.5) if v and f else None
    measured = ml is not None and ml > 0 and text(page, "#volume") == f"{ml} mL"
    description = text(page, "h1") == fixture["name"] and _description(page)
    description &= page.evaluate(
        """name=>{
       const s=document.querySelector('svg#model[role=img]');
       return !!s && !s.closest('[aria-hidden=true],[inert]') && !s.hasAttribute('aria-labelledby') &&
         (s.getAttribute('aria-label') || '').includes(name);
    }""",
        fixture["name"],
    )
    initial_angle = text(page, "#yaw") == f"{a}°"
    original, points, solid = _view(page, fixture, model, a)

    rotate = _activate(page, "Rotate", True)
    t.capture("turned")
    changed = text(page, "#yaw") == f"{turn}°"
    stable = model == _model(page, fixture)
    measured &= text(page, "#volume") == f"{ml} mL"
    description &= _description(page)
    rotated, new_points, new_solid = _view(page, fixture, model, turn)
    t.test("projection", points and new_points)
    t.test("silhouette", solid and new_solid)

    home = _activate(page, "Home", True)
    reset = text(page, "#yaw") == f"{a}°"
    t.test("keys", rotate and changed and home and reset)
    stable &= model == _model(page, fixture)
    returned, _, _ = _view(page, fixture, model, a)
    t.test("measure", measured and text(page, "#volume") == f"{ml} mL")
    t.test("description", description and _description(page))
    t.test(
        "repaint",
        stable
        and bool(v and f)
        and None not in (original, rotated, returned)
        and _changed(original, rotated, 12).histogram()[255] >= 0.015 * 220**2
        and _changed(original, returned, 12).histogram()[255] <= 0.02 * 220**2,
    )
    pointer = _activate(page, "Rotate", False) and text(page, "#yaw") == f"{turn}°"
    pointer &= _activate(page, "Rotate", False) and text(page, "#yaw") == f"{(turn + step) % 360}°"
    pointer &= _activate(page, "Home", False) and text(page, "#yaw") == f"{a}°"
    t.test("orbit", initial_angle and rotate and changed and home and reset and pointer)
