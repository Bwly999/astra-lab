"""Test the copy and actual ink. Counting markup alone accepts empty motifs."""

import re
from datetime import datetime, timedelta

from PIL import ImageChops

from .common import contrast, ink, text


def _impressions(page, count):
    marks = page.locator("#plate [data-impression]")
    if marks.count() != count or not page.evaluate("""() => {
      const s=document.querySelector('svg#plate');
      if(!s || !s.viewBox.baseVal.width || !s.viewBox.baseVal.height ||
         s.querySelector('[data-impression] [data-impression]'))return false;
      const b=s.getBoundingClientRect();
      return [b.width,b.height].every(d=>d>=220 && d<=760)
        && b.left>=-1 && b.right<=innerWidth+1;
    }"""):
        return False
    base = ink(page, "#plate")
    if base is None:
        return False
    for i in range(count):
        item = marks.nth(i)
        original = item.evaluate("""e => {
          const old=e.getAttribute("style");
          e.style.setProperty("opacity","0","important");
          return old;
        }""")
        try:
            changed = ink(page, "#plate")
        finally:
            item.evaluate(
                "(e,old)=>old===null?e.removeAttribute('style'):e.setAttribute('style',old)", original
            )
        if changed is None or changed.size != base.size:
            return False
        r, g, b = ImageChops.difference(base, changed).split()
        mask = ImageChops.lighter(ImageChops.lighter(r, g), b)
        if sum(mask.histogram()[24:]) < base.width * base.height * 0.0025:
            return False
    return True


def check(page, fixture, t):
    fields = ["h1", "#venue", "#date", "#hours", "#admission", "#edition"]
    fields += [f"#bill > li:nth-child({i + 1})" for i in range(len(fixture["lineup"]))]
    metrics = page.evaluate(
        """fields => {
      const elements=fields.map(q=>document.querySelector(q));
      if(elements.some(e=>!e))return [false,false];
      const sizes=elements.map(e=>parseFloat(getComputedStyle(e).fontSize));
      const boxes=elements.map(e=>e.getBoundingClientRect());
      const unclipped=e=>{
        const r=new Range();
        r.selectNodeContents(e);
        const glyphs=r.getBoundingClientRect();
        if(glyphs.left < -1 || glyphs.right > innerWidth+1)return false;
        for(let a=e;a&&a!==document.body;a=a.parentElement){
          const b=a.getBoundingClientRect(), s=getComputedStyle(a);
          if(s.overflowX!=='visible' && (glyphs.left<b.left-2||glyphs.right>b.right+2))return false;
          if(s.overflowY!=='visible' && (glyphs.top<b.top-2||glyphs.bottom>b.bottom+2))return false;
        }
        return true;
      };
      const sane=boxes.every((b,i)=>b.width>0 && b.height>0 && b.left>=-1 && b.right<=innerWidth+1
        && unclipped(elements[i])
        && boxes.slice(i+1).every(z=>Math.min(b.right,z.right)-Math.max(b.left,z.left)<2
        || Math.min(b.bottom,z.bottom)-Math.max(b.top,z.top)<2));
      return [sizes[0]>=44 && sizes[0]>=1.8*Math.max(...sizes.slice(1))
              && Math.min(...sizes.slice(1))>=14, sane];
    }""",
        fields,
    )
    values = {sel: text(page, sel) for sel in fields}
    t.test("hierarchy", metrics[0])
    t.test("composition", metrics[1] and all(values.values()))
    t.test(
        "copy",
        values["h1"] == fixture["title"]
        and values["#venue"] == fixture["venue"]
        and values["#admission"] == fixture["admission"]
        and values["#edition"] == f"Edition {fixture['edition']:02d}",
    )
    start = datetime.fromisoformat(fixture["date"] + "T" + fixture["doors"])
    end = start + timedelta(minutes=fixture["minutes"])
    month = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()[start.month - 1]
    date = f"{start.day} {month} {start.year}"
    span = f"{start:%H:%M} – {end:%H:%M}" + (" (+1 day)" if end.date() != start.date() else "")
    t.test("schedule", values["#date"] == date and values["#hours"] == span)
    t.test(
        "bill",
        page.locator("ul#bill > li").count() == len(fixture["lineup"])
        and [values[q] for q in fields[6:]] == fixture["lineup"],
    )
    label = page.evaluate("""() => document.querySelector('svg#plate[role="img"]')
                                ?.getAttribute('aria-label')?.trim() || ''""")
    t.test("plate_name", len(label) >= 20 and re.search(rf"\b{fixture['edition']}\b", label) is not None)
    t.test("contrast", all(contrast(page, q) >= 4.5 for q in fields))
    t.test("impressions", _impressions(page, fixture["edition"]))
