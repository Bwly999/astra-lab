"""Run a live six-room campaign, reacting to the visible HUD like a player.

No test clock or state access is used. The fixed-step routes test exact stars.
This slower check exercises real time, native input and the result transitions.
"""

from time import monotonic
from browser import Device, LEVELS, MEDALS, launch, parser, sync_playwright

ORDER = [
    [[1, 0, 2, 3]],
    [[1, 0, 2, 4, 3]],
    [[0, 1, 4, 2, 3]],
    [[4, 5, 3, 1, 0, 2]],
    [[1, 4, 5, 3, 2, 0]],
    [[3, 4, 2, 1, 0], [1, 0, 2, 3, 5, 4]],
]
SAFE = ("看书中", "走动中")


def read(d):
    return d.page.evaluate("""() => {
      const label=s=>document.querySelector(s)?.textContent.trim()
      return {
        count:label('#count'),phase:label('#phase'),left:parseFloat(label('#phase-time')),
        alert:label('#alert-value'),goal:label('#goal'),clock:label('#time'),
        pose:label('#pose b'),action:label('#swat b'),result:label('#panel-title'),
        stars:document.querySelectorAll('.criteria .pass').length
      }
    }""")


def wait_for(d, condition, limit=9):
    until = monotonic() + limit
    while monotonic() < until:
        h = read(d)
        if condition(h):
            return h
        if h["result"]:
            break
        d.frames(66)
    raise AssertionError(read(d))


def wait_for_safe(d):
    hud = read(d)
    if hud["result"]:
        raise AssertionError(hud)
    if hud["phase"] == "走动中" or hud["phase"] == "看书中" and hud["left"] >= 0.9:
        return
    if hud["pose"] == "装乖" and hud["action"] != "出来":
        d.button("pose", "act")
    wait_for(d, lambda h: h["phase"] in SAFE and (h["phase"] == "走动中" or h["left"] >= 0.9), 16)


def play(d):
    d.button("start")
    for i, waves in enumerate(ORDER):
        # Use the public input plan only to choose a bin. All timing decisions
        # still depend on the live HUD and actions are ordinary pointer drags.
        deliveries = iter(action for _, action in MEDALS[i] if isinstance(action, list))
        if i:
            d.button("next")
        d.frames(315)
        assert d.text("#room-title") == LEVELS[i]["name"]
        if i in [2, 3]:
            # Call the owner to this spot and look innocent while she checks it.
            d.button("call", "act")
            d.frames(195)
            d.button("pose", "act")
            wait_for(d, lambda h: h["phase"] in SAFE)
            if i == 2:
                assert "装乖" not in d.text("#goal")
        for wave, ids in enumerate(waves):
            for n, toy in enumerate(ids):
                # Cross the garden while its flower timer is running.
                if not (i == 4 and n == 1):
                    wait_for_safe(d)
                if d.args.deliveries:
                    item, box_index = next(deliveries)
                    assert item == toy
                    d.deliver(i, toy, box_index, wave)
                else:
                    d.toy(i, toy, wave)
                expected = f"{n + 1}/{len(ids)}"
                wait_for(d, lambda h: h["count"] == expected, 5)
            if i == 1 or i == 5 and wave == 0:
                wait_for_safe(d)
                assert d.text("#swat b") == "钻箱", read(d)
                d.button("swat", "act")
                if i == 5:
                    wait_for(d, lambda h: h["count"] == "0/6", 6)
        final = wait_for(d, lambda h: bool(h["result"]))
        d.frames(299)
        d.snap(f"live-{i + 1}")
        print(
            i + 1,
            LEVELS[i]["name"],
            final["result"],
            final["stars"],
            "stars",
            d.text(".result-stats .stat:nth-child(2) b")
            if final["result"] in ("捣蛋成功！", "全屋得手！")
            else final,
            flush=True,
        )
        assert final["result"] == ("全屋得手！" if i == 5 else "捣蛋成功！")
        if d.args.deliveries:
            assert d.page.locator(".gold-stamp").count() and "新金箱" in d.text(".gold-stamp"), d.text(
                "#panel"
            )
            print("   all", sum(map(len, waves)), "deliveries confirmed", flush=True)


def run(args):
    if args.deliveries and not args.desktop and args.engine != "chromium":
        raise SystemExit("Multi-point touch drags need Chromium. Use --desktop for WebKit mouse drags.")
    with sync_playwright() as pw:
        b = launch(pw, args.engine)
        w, h = (1440, 900) if args.desktop else (390, 844)
        print(args.engine, b.version, w, h, "native animation clock", flush=True)
        d = Device(b, args, w, h, not args.desktop, clock=False)
        try:
            play(d)
        except Exception:
            print("Readout", read(d), "browser errors", d.errors, flush=True)
            d.snap("live-fail")
            raise
        finally:
            d.close()
            b.close()


if __name__ == "__main__":
    cli = parser()
    cli.add_argument(
        "--desktop", action="store_true", help="Use mouse and desktop viewport instead of touch"
    )
    cli.add_argument(
        "--deliveries",
        action="store_true",
        help="Drag every toy to a bin in real time and verify all six medals",
    )
    run(cli.parse_args())
