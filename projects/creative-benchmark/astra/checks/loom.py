"""Read the stitch buffer, the displayed cloth and real controller transitions."""

import base64
import binascii
from collections import Counter

from PIL import Image, ImageChops, ImageStat

from .common import box, contrast, ink, text


_READ = """n => {
  const canvas = document.querySelector('canvas#repeat');
  if (!canvas || canvas.width !== n*3 || canvas.height !== n*2) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const data = ctx.getImageData(0,0,n*3,n*2).data;
  let bytes = '';
  for (let i=0;i<data.length;i+=4096) {
    bytes += String.fromCharCode(...data.subarray(i,i+4096));
  }
  return btoa(bytes);
}"""


def _read(page, n):
    value = page.evaluate(_READ, n)
    if not isinstance(value, str) or len(value) != 32 * n * n:
        return None
    try:
        raw = base64.b64decode(value, validate=True)
    except (ValueError, binascii.Error):
        return None
    return Image.frombytes("RGBA", (3 * n, 2 * n), raw) if len(raw) == 24 * n * n else None


def _display(page, image):
    art = box(page, "#repeat")
    if image is None or not art or not (image.width <= art["width"] <= 1100):
        return False
    if abs(art["width"] / art["height"] / 1.5 - 1) > 0.01:
        return False
    if not page.evaluate(
        "getComputedStyle(document.querySelector('#repeat')).imageRendering === 'pixelated'"
    ):
        return False
    shot = ink(page, "#repeat")
    if shot is None:
        return False

    def small(im):
        return im.convert("RGB").resize((84, 56), Image.Resampling.BILINEAR)

    residual = ImageChops.difference(small(image), small(shot))
    return sum(ImageStat.Stat(residual).mean) / 3 <= 16


def _tile(im):
    side = im.width // 3
    return im.crop((0, 0, side, side))


def _copies(im):
    tile = _tile(im)
    n = tile.width
    return all(im.crop((x, y, x + n, y + n)) == tile for x in range(0, 3 * n, n) for y in (0, n))


def _palette(im, palette):
    tile = _tile(im)
    expected = {tuple(bytes.fromhex(c[1:])) + (255,) for c in palette}
    counts = tile.getcolors(maxcolors=4)
    return (
        counts is not None
        and im.getcolors(maxcolors=4) is not None
        and {c for _, c in counts} == expected
        and all(count >= 0.04 * tile.width**2 for count, _ in counts)
    )


def _seams(im):
    tile = _tile(im)
    n = tile.width
    rows = [[tile.getpixel((x, y)) for x in range(n)] for y in range(n)]
    for rows_in_axis in (rows, list(zip(*rows))):
        if any(max(Counter(line).values()) > 0.92 * n for line in (rows_in_axis[0], rows_in_axis[-1])):
            return False
        interior = sum(a != b for row in rows_in_axis for a, b in zip(row, row[1:]))
        seam = sum(row[0] != row[-1] for row in rows_in_axis) / n
        if seam > min(0.35, 2 * interior / (n * (n - 1)) + 0.06):
            return False
    return True


def _difference(a, b):
    if a is None or b is None:
        return 0.0
    diff = ImageChops.difference(_tile(a).convert("RGB"), _tile(b).convert("RGB"))
    return 1 - sum(n for n, c in diff.getcolors(diff.width**2) if c == (0, 0, 0)) / diff.width**2


def _seed(page, value):
    return text(page, 'output#seed[aria-live="polite"]') == str(value) and contrast(page, "#seed") >= 4.5


def _settle(page):
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")


def _press(page, name, selector, keyboard):
    """Use native inputs. Do not synthesize a DOM click for unreachable controls."""
    button = page.get_by_role("button", name=name, exact=True)
    if (
        button.count() != 1
        or not button.is_enabled()
        or not button.evaluate(" (e, sel) => e.matches(sel)", "button#" + selector)
    ):
        return False
    if keyboard:
        for _ in range(12):
            page.keyboard.press("Tab")
            if page.evaluate("document.activeElement.id") == selector:
                page.keyboard.press("Space")
                _settle(page)
                return True
        return False
    button.click()
    _settle(page)
    return True


def check(page, fixture, t):
    n, seed = fixture["side"], fixture["seed"]
    initial = _read(page, n)
    display = _display(page, initial)
    status = text(page, "h1") == fixture["name"] and _seed(page, seed)
    status &= page.evaluate(
        """name => {
      const c=document.querySelector('canvas#repeat[role=img]');
      return !!c && !c.closest('[aria-hidden=true],[inert]') &&
         !c.hasAttribute('aria-labelledby') && (c.getAttribute('aria-label') || '').includes(name);
    }""",
        fixture["name"],
    )

    next_key = _press(page, "Next pattern", "next", True)
    variation = _read(page, n)
    incremented = text(page, "#seed") == str(seed + 1)
    status &= _seed(page, seed + 1)
    t.capture("next")
    changed = _difference(initial, variation)
    t.test("advance", next_key and incremented and changed >= 0.12, f"{changed:.1%} of stitches changed")
    t.test("surface", display and _display(page, variation))
    both = [initial, variation]
    t.test("copies", all(im is not None and _copies(im) for im in both))
    t.test("palette", all(im is not None and _palette(im, fixture["palette"]) for im in both))
    t.test("seams", all(im is not None and _seams(im) for im in both))

    reset_key = _press(page, "Reset seed", "reset", True)
    restored = _read(page, n)
    original_seed = text(page, "#seed") == str(seed)
    t.test("keys", next_key and reset_key and incremented and original_seed)
    t.test(
        "restore",
        reset_key
        and original_seed
        and initial is not None
        and variation is not None
        and variation != initial
        and restored == initial,
    )
    status &= _seed(page, seed)

    clicked = _press(page, "Next pattern", "next", False)
    replay = _read(page, n)
    status &= _seed(page, seed + 1)
    clicked &= _press(page, "Next pattern", "next", False)
    second = _read(page, n)
    status &= _seed(page, seed + 2)
    clicked &= _press(page, "Reset seed", "reset", False)
    status &= _seed(page, seed)
    pointer_reset = _read(page, n)
    page.evaluate("f => window.render(f)", dict(fixture, seed=seed + 1))
    _settle(page)
    t.test(
        "replay",
        clicked
        and variation is not None
        and variation == replay == _read(page, n)
        and _difference(replay, second) >= 0.12
        and pointer_reset == initial,
    )
    t.test("status", status and _seed(page, seed + 1))
