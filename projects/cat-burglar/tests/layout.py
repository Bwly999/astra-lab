"""Check touch targets, scrolling panels and the playfield after resizing."""

from browser import Device, launch, parser, sync_playwright, LEVELS, ROUTES, MEDALS

PHONES = [
    (320, 568),
    (360, 640),
    (375, 667),
    (390, 844),
    (393, 852),
    (412, 915),
    (428, 926),
    (360, 740),
    (375, 812),
    (540, 720),
    (540, 775),
    (600, 800),
    (768, 1024),
    (820, 1180),
    (900, 900),
    (1024, 768),
    (480, 320),
    (568, 320),
    (640, 360),
    (667, 375),
    (844, 390),
    (915, 412),
]
DESKTOP = [(800, 600), (960, 830), (1024, 768), (1280, 720), (1440, 900), (1920, 1080), (2560, 1080)]
CHECK = """selectors => {
  const list=selectors.flatMap(s=>[...document.querySelectorAll(s)])
  const visible=list.filter(el=>el.getClientRects().length)
  const rects=visible.map(el=>el.getBoundingClientRect())
  const errors=[]
  const label=el=>el.id||el.dataset.do||el.className
  for (let i=0; i<rects.length; ++i) {
    const a=rects[i],el=visible[i]
    if (a.left<-.5 || a.top<-.5 || a.right>innerWidth+.5 || a.bottom>innerHeight+.5)
      errors.push([label(el),'out of bounds',a.left,a.top,a.width,a.height])
    if (el.tagName==='BUTTON' && (a.width<31 || a.height<31))
      errors.push([label(el),'small tap area',a.width,a.height])
    for (let j=i+1; j<rects.length; ++j) {
      const b=rects[j]
      // The controls have circular hit regions. Transparent corners of their
      // border boxes may overlap without covering either button.
      if (el.matches('.gamekey') && visible[j].matches('.gamekey')) {
        const d=Math.hypot(a.left+a.width/2-b.left-b.width/2, a.top+a.height/2-b.top-b.height/2)
        if (d < (a.width+b.width)/2) errors.push([label(el), label(visible[j]), 'circles intersect'])
        continue
      }
      const w=Math.min(a.right,b.right)-Math.max(a.left,b.left)
      const h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)
      if (w>2 && h>2) errors.push([label(el),label(visible[j]),'overlap',w,h])
    }
  }
  return errors
}"""
PANEL = """() => {
  const p=document.querySelector('#panel'), b=p.getBoundingClientRect()
  const errors=[]
  if (p.scrollWidth>p.clientWidth+1 || b.left<0 || b.top<0 || b.right>innerWidth || b.bottom>innerHeight)
    errors.push(['panel bounds',p.className,p.scrollWidth,p.clientWidth,b.toJSON()])
  for (const el of p.querySelectorAll('button')) {
    const r=el.getBoundingClientRect()
    if (r.left < b.left-1 || r.right > b.right+1)
      errors.push(['button bounds',el.dataset.do,r.left,r.right])
  }
  if (p.classList.contains('result') || p.classList.contains('shop') || p.classList.contains('pause')) {
    if(p.scrollHeight > p.clientHeight+1) errors.push([p.className + ' overflows', p.scrollHeight-p.clientHeight])
    for (const action of p.querySelectorAll('button')) {
      const box=action.getBoundingClientRect()
      if (box.bottom>b.bottom+1) errors.push([p.className+ ' needs scrolling',action.dataset.do,box.bottom,b.bottom])
    }
  }
  return errors
}"""


def sweep(browser, args, touch, views):
    d = Device(browser, args, *views[0], touch)
    issues = []

    def check(stage, fn, *args):
        for problem in d.page.evaluate(fn, *args):
            issues.append((d.width, d.height, stage, problem))
            print(issues[-1], flush=True)

    def resize(w, h):
        d.width, d.height = w, h
        d.page.set_viewport_size({"width": w, "height": h})
        d.frames(0)

    for w, h in views:
        resize(w, h)
        check("home", CHECK, ["#home button", "#logo"])
        d.snap("home")
    for action in ["rooms", "help", "shop"]:
        d.button(action)
        for w, h in views:
            resize(w, h)
            check(action, PANEL)
            if w in (320, 390, 568, 844, 900, 1440):
                d.snap(action)
        d.button("close")
    d.button("free")
    d.button("roam-4")
    for w, h in views:
        resize(w, h)
        check(
            "free",
            CHECK,
            [
                ".mission",
                ".score",
                ".time-card",
                '[data-do="pause"]',
                "#attention",
                "#stick-pad",
                ".gamekey",
                ".refill",
                "#helper",
            ],
        )
        d.snap("free")
        # Check the projected centers of all toys and bins against the
        # shared controls, including the two rounds in the final room.
        rect = d.page.locator("#field").bounding_box()
        centers = []
        for level in LEVELS:
            for wave in level["waves"]:
                for kind, x, y in wave:
                    z = next(
                        t[4]
                        for t in level["tables"]
                        if abs(t[0] - x) < t[2] / 2 and abs(t[1] - y) < t[3] / 2
                    )
                    centers.append([level["id"], kind, *d.pos(x, y, z + 0.339, rect)])
            for x, y in level["boxes"]:
                centers.append([level["id"], "box", *d.pos(x, y, 0.5, rect)])
        for p in d.page.evaluate(
            "list=>list.filter(([id,k,x,y])=>document.elementFromPoint(x,y)?.id!=='field')", centers
        ):
            issues.append((w, h, "covered target", p))
            print(issues[-1], flush=True)
    d.button("pause")
    for w, h in views:
        resize(w, h)
        check("pause", PANEL)
    d.button("home")
    d.button("start")
    for w, h in views:
        resize(w, h)
        d.snap("play")
        check(
            "play",
            CHECK,
            [
                ".mission",
                ".score",
                ".time-card",
                '[data-do="pause"]',
                "#attention",
                "#stick-pad",
                ".gamekey",
                "#helper",
            ],
        )
    last = 0
    for at, action in ROUTES[0]:
        d.frames((at - last) * 1000)
        if type(action) is int:
            d.toy(0, action)
        last = at
    d.frames(2500)
    assert d.text("#panel-title") == "捣蛋成功！"
    for w, h in views:
        resize(w, h)
        check("result", PANEL)
        if w in (320, 390, 480, 568, 844, 900, 1440):
            d.snap("result")
    d.button("home")
    d.button("rooms")
    for w, h in views:
        resize(w, h)
        check("records", PANEL)
        if w in (320, 390, 480, 568, 844, 900, 1440):
            d.snap("records")
    # A perfect delivery adds lines of text and a badge. Check that the
    # actions remain reachable even on the shortest landscape displays.
    if not touch:
        resize(1440, 900)
        d.button("level-0")
        last = 0
        for at, action in MEDALS[0]:
            d.frames((at - last) * 1000)
            if isinstance(action, list):
                d.deliver(0, *action, 0)
            else:
                d.button(action, "act")
            last = at
        d.frames(2600)
        assert "新金箱" in d.text(".gold-stamp")
        for w, h in PHONES + DESKTOP:
            resize(w, h)
            check("gold result", PANEL)
            if w in (320, 390, 480, 568, 844, 900, 1440):
                d.snap("gold")
        d.button("home")
        d.button("rooms")
        for w, h in PHONES + DESKTOP:
            resize(w, h)
            check("medal shelf", PANEL)
            if w in (320, 390, 480, 568, 844, 900, 1440):
                d.snap("shelf")
    d.close()
    print("touch" if touch else "desktop", len(views), "viewports,", len(issues), "issues", flush=True)
    return issues


def run(args):
    with sync_playwright() as pw:
        b = launch(pw, args.engine)
        print(args.engine, b.version, flush=True)
        issues = sweep(b, args, True, PHONES) + sweep(b, args, False, DESKTOP)
        b.close()
        assert not issues, f"{len(issues)} layout problems"


if __name__ == "__main__":
    run(parser().parse_args())
