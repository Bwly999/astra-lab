"""Exercise the local files with Chromium offline, including the real Arena iframe."""
import os
import json
import shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
from check_deck import DOCS, check, digest, facts
from preference import winner


def exercise(out, deck, pages):
    results = []
    with sync_playwright() as pw:
        binary = os.environ.get("CHROMIUM") or os.environ.get("ARENA_CHROME")
        if not binary and not Path(pw.chromium.executable_path).is_file():
            binary = shutil.which("chromium") or shutil.which("google-chrome")
        browser = pw.chromium.launch(executable_path=binary, headless=True)
        try:
            for file, width, height in (("index.html", 1280, 880), ("Astra-Lab.html", 390, 844),
                                        ("Astra-Lab.html", 320, 740)):
                mobile = width < 600
                context = browser.new_context(viewport=dict(width=width, height=height), offline=True,
                                              is_mobile=mobile, has_touch=mobile, accept_downloads=True,
                                              reduced_motion="reduce")
                page = context.new_page()
                page.set_default_timeout(12000)
                errors, network = [], []
                page.on("pageerror", lambda err: errors.append(str(err)))
                page.on("request", lambda req: network.append(req.url) if req.url.startswith(("http:", "https:")) else None)
                page.goto((out / file).resolve().as_uri())
                facts(page.locator(".lead").inner_text())
                check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "发现页面横向溢出")
                images = page.evaluate("""async()=>Promise.all([...document.images].filter(img=>img.hasAttribute("src")).map(async img=>{
                    await img.decode();return [img.naturalWidth,img.naturalHeight]}))""")
                check(len(images) >= pages + 1 and all(w * h > 0 for w, h in images), images)
                check(page.locator(".reel figure").count() == pages, "预览页数不符")
                if width in (1280, 390):
                    page.screenshot(path=str(out / f"portal-{width}.png"))
                    with page.expect_download() as download:
                        page.locator('.lead a[download]').click()
                    check(digest(download.value.path().read_bytes()) == digest(deck.read_bytes()), "下载的 PPTX 不匹配")
                    if file == "index.html":
                        with page.expect_download() as pdf:
                            page.locator('.details a[download]').click()
                        check(digest(pdf.value.path().read_bytes()) == digest(deck.with_suffix(".pdf").read_bytes()),
                              "下载的 PDF 不匹配")
                page.locator('nav a[href="#pages"]').click()
                for i in range(1, pages):
                    page.locator("#next").click()
                    check(page.locator(".count").inner_text().startswith(f"{i + 1:02} /"), "下一页按钮无效")
                check(page.locator("#next").is_disabled(), "末页按钮状态异常")
                page.locator("#prev").click()
                check(page.locator(".count").inner_text().startswith(f"{pages - 1:02} /"), "上一页按钮无效")
                page.locator("#enlarge").click()
                check(page.locator("#zoom").is_visible(), "未打开原图")
                page.locator("#fit").click()
                check(page.locator("#zoom img").bounding_box()["width"] <= width + 1, "适宽失败")
                page.locator("#exit").click()
                page.locator(".battle [data-arena]").click()
                frame = page.locator("iframe").element_handle().content_frame()
                frame.locator("main svg.slide").first.wait_for(state="visible")
                check(frame.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "竞技场横向溢出")
                frame.locator('button[data-view="gallery"]').click()
                frame.wait_for_function("document.querySelectorAll('main svg.slide').length >= 20")
                texts = frame.locator("main svg.slide").evaluate_all(
                    "els=>els.map(s=>[...s.querySelectorAll('text')].map(t=>t.textContent).join(' '))")
                check(len(texts) == 20, "竞技场方案数量异常")
                for txt in texts:
                    facts(txt.replace("模拟案例", "合成数据"))
                frame.locator('button[data-view="vote"]').click()
                frame.wait_for_function("document.querySelectorAll('main svg.slide').length === 2")
                if width == 390:
                    page.screenshot(path=str(out / "arena-390.png"))
                frame.locator('button[data-vote="a"]').click()
                with page.expect_download() as result:
                    frame.locator("#export").click()
                export = json.loads(result.value.path().read_text(encoding="utf-8"))
                manifest = json.loads((DOCS.parent / "arena/manifest.json").read_text(encoding="utf-8"))
                keys = [item["layout"] + "-" + item["styleId"] for item in manifest["designs"]]
                check(len(export["objective"]) == 20 and all(q["pass"] for q in export["objective"]),
                      "竞技场存在未通过可读性检查的方案")
                elected = winner(export, manifest, keys)
                check(elected == export["history"][0]["a"], "回读的偏好与测试投票不符")
                frame.locator('[data-do="undo"]').click()
                check(frame.locator(".counter strong").inner_text() == '0', "撤销失败")
                page.locator("#close").click()
                check(not page.locator("#player").is_visible(), "未退出竞技场")
                page.locator("nav [data-arena]").click()
                check(page.locator("#player").is_visible(), "未能重新打开竞技场")
                frame.locator('button[data-vote="a"]').click()
                with page.expect_download() as result:
                    frame.locator("#export").click()
                export = json.loads(result.value.path().read_text(encoding="utf-8"))
                manifest = json.loads((DOCS.parent / "arena/manifest.json").read_text(encoding="utf-8"))
                keys = [item["layout"] + "-" + item["styleId"] for item in manifest["designs"]]
                check(len(export["objective"]) == 20 and all(q["pass"] for q in export["objective"]),
                      "竞技场存在未通过可读性检查的方案")
                elected = winner(export, manifest, keys)
                check(elected == export["history"][0]["a"], "回读的偏好与测试投票不符")
                frame.locator('[data-do="undo"]').click()
                check(frame.locator(".counter strong").inner_text() == '0', "撤销失败")
                page.locator("#close").click()
                check(not network and not errors, f"意外网络请求 {network} / 浏览器错误 {errors}")
                results.append({"entry": file, "viewport": [width, height], "chromium": browser.version,
                                "images": images, "slides": pages, "arena_pages_checked": len(texts),
                                "download_checked": width != 320, "vote_export_and_undo": True,
                                "arena_min_contrast": min(q["minContrast"] for q in export["objective"]),
                                "arena_min_px": min(q["minFont"] for q in export["objective"]), "errors": errors, "network": network})
                context.close()
        finally:
            browser.close()
    return results
