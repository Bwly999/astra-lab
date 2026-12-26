"""Sample the marks as printed, including CSS, overpainting and reduction."""

from collections import Counter
from itertools import combinations

from PIL import Image

from .common import box, contrast, ink, text


def _colors(image, size):
    data = image.resize((size, size), Image.Resampling.BOX).tobytes()
    return list(zip(data[::3], data[1::3], data[2::3]))


def _distance(a, b):
    return max(abs(x - y) for x, y in zip(a, b))


def _lum(rgb):
    def linear(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return sum(k * linear(c) for k, c in zip((0.2126, 0.7152, 0.0722), rgb))


def _proof(image):
    """Fit an ink-to-paper color line, then threshold a 24px reduction."""
    colors = _colors(image, 64)
    rim = [c for i, c in enumerate(colors) if i // 64 in (0, 63) or i % 64 in (0, 63)]
    paper = Counter(rim).most_common(1)[0][0]
    # Estimate solid ink at the 97th percentile to discount isolated specks.
    solid = sorted(colors, key=lambda p: _distance(p, paper))[int(0.97 * len(colors))]
    axis = [b - a for a, b in zip(paper, solid)]
    length2 = sum(x * x for x in axis) or 1

    def fraction(pixel):
        return sum((b - a) * d for a, b, d in zip(paper, pixel, axis)) / length2

    def on_line(pixel):
        t = min(1, max(0, fraction(pixel)))
        return all(abs(a + t * d - b) <= 16 for a, b, d in zip(paper, pixel, axis))

    mono = (
        _distance(solid, paper) > 5
        and sum(_distance(c, paper) > 12 for c in rim) <= 8
        and sum(map(on_line, colors)) >= 0.985 * len(colors)
    )
    mask = {i for i, c in enumerate(_colors(image, 24)) if fraction(c) >= 0.4}
    lo, hi = sorted((_lum(paper), _lum(solid)))
    return mono, paper, solid, mask, (hi + 0.05) / (lo + 0.05)


def _fit(mask):
    """Catch copies disguised by shifting or shrinking the ink on a fixed sheet."""
    if not mask:
        return set()
    image = Image.new("L", (24, 24))
    for i in mask:
        image.putpixel((i % 24, i // 24), 255)
    crop = image.crop(image.getbbox())
    scale = 24 / max(crop.size)
    width, height = [max(1, round(x * scale)) for x in crop.size]
    fitted = crop.resize((width, height), Image.Resampling.NEAREST)
    canvas = Image.new("L", (24, 24))
    canvas.paste(fitted, ((24 - width) // 2, (24 - height) // 2))
    return {i for i, v in enumerate(canvas.tobytes()) if v}


def _separate(a, b):
    return any(
        a[x] + a[w] <= b[x] + 0.5 or b[x] + b[w] <= a[x] + 0.5 for x, w in (("x", "width"), ("y", "height"))
    )


def _ordered(a, b):
    return a["y"] + a["height"] <= b["y"] + 0.5 or (
        abs(a["y"] - b["y"]) < min(a["height"], b["height"]) / 2 and a["x"] < b["x"]
    )


_DETAILS = r"""sel => {
  const figure = document.querySelector(sel);
  const svg = figure?.querySelector(':scope > svg');
  const cap = figure?.querySelector(':scope > figcaption');
  const v = svg?.viewBox?.baseVal;
  return {
    square: !!v && v.width > 0 && v.width === v.height,
    vector: !!svg?.querySelector('path,line,polyline,polygon,rect,circle,ellipse') &&
      !svg.querySelector(':not(path,g,line,polyline,polygon,rect,circle,ellipse,title,desc)'),
    unique: figure?.querySelectorAll('svg').length === 1,
    singleLabel: figure?.querySelectorAll('figcaption').length === 1,
    size: cap ? parseFloat(getComputedStyle(cap).fontSize) : 0,
    clipped: !cap || cap.scrollWidth > cap.clientWidth + 1 || cap.scrollHeight > cap.clientHeight + 1,
    name: svg?.getAttribute('role') === 'img' && !svg.closest('[aria-hidden=true],[inert]') &&
      !svg.hasAttribute('aria-labelledby') && svg.getAttribute('aria-label')
  };
}"""


def check(page, fixture, t):
    signs = fixture["signs"]
    keys = page.evaluate(
        """n => Array.from(document.querySelectorAll('figure[data-sign]'))
        .slice(0, n+1).map(e => e.dataset.sign)""",
        len(signs),
    )
    expected = [s["key"] for s in signs]
    complete = len(keys) == len(expected) and all(key in keys for key in expected)
    layout = keys == expected
    figures, proofs = [], []
    vector = naming = legible = complete
    labels = complete and text(page, "h1") == fixture["place"]
    for sign in signs:
        sel = f'figure[data-sign="{sign["key"]}"]'
        svg, caption = sel + " > svg", sel + " > figcaption"
        info = page.evaluate(_DETAILS, sel)
        figure, art, cap = box(page, sel), box(page, svg), box(page, caption)
        labels &= info["singleLabel"] and text(page, caption) == sign["label"]
        naming &= bool(art) and info.get("name") == sign["label"]
        legible &= info.get("size", 0) >= 14 and not info.get("clipped") and contrast(page, caption) >= 4.5
        if figure and art and cap:
            figures.append(figure)
            layout &= _separate(art, cap)
        else:
            layout = False
        # A missing caption does not invalidate the press or reduction proof.
        if not art:
            vector = False
            continue
        fits = 56 <= art["width"] <= 320 and abs(art["width"] - art["height"]) <= 1
        vector &= fits and all(info.get(k) for k in ("square", "vector", "unique"))
        if fits:
            pixels = ink(page, svg)
            if pixels is not None:
                proofs.append(_proof(pixels))

    pairs = list(combinations(figures, 2))
    t.test("layout", layout and all(_separate(a, b) and _ordered(a, b) for a, b in pairs))
    t.test("vector", vector)
    t.test("labels", labels)
    masks = [p[3] for p in proofs]
    worst = max(
        (
            len(a & b) / max(1, len(a | b))
            for group in (masks, [_fit(m) for m in masks])
            for a, b in combinations(group, 2)
        ),
        default=0,
    )
    measured = len(proofs) == len(signs)
    t.test(
        "reduction",
        measured and worst <= 0.8 and all(0.09 <= len(m) / 576 <= 0.65 for m in masks),
        f"{len(masks)} measured marks, maximum pair overlap {worst:.1%}",
    )
    t.test(
        "press",
        measured
        and all(p[0] for p in proofs)
        and all(_distance(a[i], b[i]) <= 15 for a, b in combinations(proofs, 2) for i in (1, 2)),
    )
    t.test("naming", naming)
    t.test("legibility", measured and legible and all(p[4] >= 3 for p in proofs))
