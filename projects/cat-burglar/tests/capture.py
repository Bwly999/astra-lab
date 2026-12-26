"""Capture actual UI and gameplay using only ordinary player actions."""

from browser import Device, launch, parser, sync_playwright, ROOT, LEVELS


def gallery(browser, args, w, h, touch):
    d = Device(browser, args, w, h, touch, storage=True)
    try:
        d.snap("cover")
        d.button("rooms")
        d.snap("rooms")
        d.button("level-0")
        d.frames(368)
        d.snap("sunroom")
        if not touch:
            mouse = d.page.mouse
            mouse.move(*d.toy_pos(0, 1))
            mouse.down()
            mouse.move(*d.pos(*LEVELS[0]["boxes"][0], 0.5), steps=10)
            d.frames(170)
            d.snap("aim")
            mouse.up()
            d.frames(1750)
            d.snap("dunk")
            d.key("r")
        d.button("call", "act")
        d.frames(595)
        d.snap("warning")
        d.frames(493)
        d.button("pose", "act")
        d.frames(647)
        d.snap("innocent")
        d.key("r")
        d.frames(271)
        d.toy(0, 3)
        d.frames(985)
        d.snap("leap")
        d.frames(326)
        d.snap("pillow")
        d.button("pause")
        d.button("rooms")
        d.button("level-1")
        d.box(1)
        d.frames(1784)
        d.snap("hide")
        d.button("pause")
        d.button("rooms")
        d.button("level-4")
        d.toy(4, 1)
        d.frames(1596)
        d.snap("pair")
        d.button("pause")
        d.button("rooms")
        d.button("level-5")
        d.frames(193)
        d.snap("attic")
    finally:
        d.close()


def run(args):
    if not args.shots:
        args.shots = ROOT / "build" / "screenshots"
    with sync_playwright() as pw:
        b = launch(pw, args.engine)
        print(args.engine, b.version, "->", args.shots, flush=True)
        gallery(b, args, 1600, 900, False)
        gallery(b, args, 390, 844, True)
        b.close()


if __name__ == "__main__":
    run(parser().parse_args())
