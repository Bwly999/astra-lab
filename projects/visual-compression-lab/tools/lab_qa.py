"""Exercise the same standalone file and browser downloads used by readers."""
import os
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright, expect
from pptx import Presentation


ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "artifacts" / "web"
OUT.mkdir(exist_ok=True, parents=True)


def save(tab, button):
    with tab.expect_download(timeout=10000) as info:
        button.click()
    download = info.value
    path = OUT / download.suggested_filename
    download.save_as(path)
    return path


def screenshot(tab, name):
    tab.screenshot(path=OUT / (name+".png"), full_page=True, animations="disabled")


def run(pw):
    browser = pw.chromium.launch(executable_path=os.getenv("FOLD_CHROMIUM"))
    context = browser.new_context(viewport={"width": 1440, "height": 960}, accept_downloads=True)
    page = context.new_page()
    page.set_default_timeout(4500)
    errors, network = [], []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("request", lambda r: network.append(r.url) if r.url.startswith(("http:", "https:")) else None)
    page.goto((ROOT / "lab.html").as_uri())
    get = page.locator
    expect(get("#id")).to_have_text("D01")
    expect(get("#art svg")).to_be_visible()
    screenshot(page, "desktop")
    source = get("#code").input_value()
    get("#art text").last.click()
    assert get("#code").evaluate("e=>e.selectionStart<e.selectionEnd")
    get("#trace").click()
    expect(get("#content")).to_contain_text("regions")
    get("#close").click()
    get("#boxes").click()
    assert get("#overlay rect").count() > 0
    get("#boxes").click()
    get('[data-mode="tags"]').click()
    assert "<page " in get("#code").input_value()
    get('[data-mode="fold"]').click()
    assert get("#code").input_value() == source
    get('[data-mode="data"]').click()
    get('#cells input[aria-label="a 1 2"]').fill("22")
    expect(get("#art")).to_contain_text("18 min")
    screenshot(page, "data")
    get('[data-mode="fold"]').click()
    assert '"Old Quay" 22' in get("#code").input_value()
    get("#reset").click()
    get("#apply").click()
    expect(get("#art")).to_contain_text("22 min")
    get("#apply").click()
    expect(get("#art")).to_contain_text("14 min")
    get("#theme").select_option("dusk")
    assert "page dusk" in get("#code").input_value()
    get("#against").select_option("repeat")
    get("#compare").click()
    assert get("#content pre").count() == 2
    get("#close").click()
    get("#code").fill("page broken")
    expect(get("#health")).to_have_class("error")
    expect(get("#download")).to_be_disabled()
    get("#code").fill('page press Test "<script>markup</script>" Source\n  note Copy "Hello, reader"')
    expect(get("#art")).to_contain_text("<script>markup</script>")
    assert get("#art script").count() == 0
    get("#reset").click()
    deck = save(page, get("#download"))
    assert len(Presentation(deck).slides) == 1
    get("#exportMore").click()
    for fmt in ("SVG", "HTML", ".fold", "<Tags>", "Scene JSON", "31 页 PPTX"):
        target = save(page, get("#content").get_by_role("button", name=fmt, exact=True))
        assert target.stat().st_size
        if fmt == "31 页 PPTX":
            assert target.read_bytes() == (ROOT / "examples/gallery.pptx").read_bytes()
        if fmt == "HTML":
            other = page.context.new_page()
            other.goto(target.as_uri())
            expect(other.locator("svg")).to_be_visible()
            assert other.locator("script").count() == 0
            other.close()
    get("#close").click()
    get("#browse").click()
    expect(get(".gallery .thumb")).to_have_count(31)
    get(".actions input").fill("H06")
    get(".gallery .thumb").first.click()
    expect(get("#id")).to_have_text("H06")
    get("#apply").click()
    assert "route=roof" in get("#code").input_value()
    get("#next").click()
    get("#prev").click()
    assert "route=roof" in get("#code").input_value()
    get("#lang").click()
    expect(get("#studyTab")).to_have_text("Benchmark")
    get("#bookTab").click()
    expect(get("#pageNo")).to_contain_text("01")
    expect(get("#sheets .thumb")).to_have_count(10)
    screenshot(page, "brief")
    full = save(page, get("#bookExport"))
    assert full.read_bytes() == (ROOT / "examples/research.pptx").read_bytes()
    raw = save(page, get("#bookSource"))
    assert raw.read_bytes() == (ROOT / "examples/research.book").read_bytes()
    get("#extract").click()
    expect(get("#content")).to_contain_text("2,205 tok")
    get("#content").get_by_role("button", name="Token search", exact=False).click()
    expect(get("#content")).to_contain_text("2,174 tok")
    inferred = save(page, get("#content").get_by_role("button", name="Save .book", exact=True))
    assert "def c0" in inferred.read_text()
    subprocess.run(["node", "bin/fold.mjs", str(inferred), "-o", str(OUT / "from-browser.pptx"),
                    "--strict"], cwd=ROOT, check=True)
    assert len(Presentation(OUT / "from-browser.pptx").slides) == 10
    get("#close").click()
    count = get("#sheet [data-i]").count()
    book = get("#manuscript").input_value()
    get("#manuscript").fill(book.replace("repeat 6", "repeat 4"))
    expect(get("#bookExport")).to_be_enabled()
    get("#sheets button").first.click()
    expect(get("#sheet [data-i]")).to_have_count(count - 4)
    get("#bookPrev").click()
    expect(get("#pageNo")).to_contain_text("10 / 10")
    assert get("#sheet polygon").count() == 8
    get("#extract").click()
    assert "Precomputed" not in get("#content").inner_text()
    get("#close").click()
    get("#sheet text").last.click()
    assert get("#manuscript").evaluate("e=>e.selectionStart<e.selectionEnd")
    get("#bookShared").click()
    assert get("#manuscript").evaluate("e=>e.selectionStart===0")
    get("#manuscript").fill("bad deck")
    expect(get("#bookStatus")).to_have_class("error")
    expect(get("#bookExport")).to_be_disabled()
    get("#bookReset").click()
    get("#bookNext").click()
    one = save(page, get("#bookPage"))
    assert "plot bar @q" in one.read_text()
    edited = save(page, get("#bookExport"))
    assert edited.read_bytes() == (ROOT / "examples/research.pptx").read_bytes()
    page.set_viewport_size({"width": 360, "height": 820})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    screenshot(page, "brief-mobile")
    page.set_viewport_size({"width": 1440, "height": 960})
    get("#studyTab").click()
    expect(get("#factor")).to_have_text("5.98×")
    screenshot(page, "study")
    get("#cost").select_option("coldTotal")
    expect(get("#factor")).to_have_text("1.78×")
    for kind in ("repeat", "tags", "bound", "tuples", "objects", "templateBound"):
        get("#baseline").select_option(kind)
        get("#scores tr").nth(1).locator("button").last.click()
        expect(get("#content svg")).to_have_count(2)
        get("#close").click()
    get("#baseline").select_option("template")
    expect(get("#support")).to_contain_text("7 / 12")
    get("#baseline").select_option("vega-lite")
    get("#scores tr").nth(1).locator("button").last.click()
    expect(get("#content img")).to_be_visible()
    assert get("#content img").evaluate("img=>img.complete && img.naturalWidth>0")
    get("#close").click()
    get("#baseline").select_option("antv")
    expect(get("#support")).to_contain_text("5 / 12")
    get("#scores tr").nth(1).locator("button").last.click()
    expect(get("#content")).to_contain_text("sourcePairs")
    get("#close").click()
    get("#split").select_option("R")
    get("#baseline").select_option("literal")
    get("#scores tr").last.locator("button").last.click()
    expect(get("#content svg")).to_have_count(2)
    get("#close").click()
    get("#measure").select_option("bytes")
    get("#cost").select_option("shared")
    assert get("#scores tr").count() == 4
    get("#studioTab").click()
    get("#lang").click()
    get("#against").select_option("tuples")
    for w in (1160, 880, 768, 390, 360):
        page.set_viewport_size({"width": w, "height": 850})
        if w in (880, 390):
            screenshot(page, "width-"+str(w))
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), w
    get("#browse").click()
    get(".gallery .thumb").first.click()
    get("#zoom").click()
    expect(get("#content svg")).to_be_visible()
    get("#close").click()
    assert not errors, errors
    assert not network, network
    print("Passed offline editing, navigation, data binding, comparison, manuscript, component extraction, 12 downloads, mobile and benchmark checks.")
    browser.close()


with sync_playwright() as api:
    run(api)
