"""Optional cross-renderer and editability audit for tools/render.mjs output."""
from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import unicodedata
from pathlib import Path
from zipfile import ZipFile

import os
import numpy as np
from lxml import etree as ET
from PIL import Image
from playwright.sync_api import sync_playwright
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE


def normalize(s):
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", s))


def flatten(shapes):
    for shape in shapes:
        if shape.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from flatten(shape.shapes)
        else:
            yield shape


def package_checks(file):
    with ZipFile(file) as archive:
        assert archive.testzip() is None
        assert not any(n.startswith("ppt/media/") for n in archive.namelist())
        for entry in archive.namelist():
            doc = ET.fromstring(archive.read(entry))
            assert not doc.xpath('//*[@TargetMode="External"]')
            if entry.startswith("ppt/slides/slide"):
                ids = doc.xpath("//*[local-name()='cNvPr']/@id")
                assert len(ids) == len(set(ids))
                assert not doc.xpath("//*[local-name()='pic' or local-name()='graphicFrame']")


def native_check(slide, scene):
    shapes = list(flatten(slide.shapes))
    assert len(shapes) == len(scene["marks"])
    texts, geometry = 0, 0
    for index, (shape, mark) in enumerate(zip(shapes, scene["marks"])):
        assert shape._element.tag.endswith("}sp")
        if mark["type"] == "text":
            assert shape.has_text_frame and shape.text == mark["value"], (index, shape.text, mark)
            assert shape.shape_type == MSO_SHAPE_TYPE.TEXT_BOX
            texts += 1
        else:
            assert not shape.text
            geometry += 1
        if "xy" in mark:
            xs, ys = mark["xy"][::2], mark["xy"][1::2]
            expected = [min(xs), min(ys), max(xs)-min(xs), max(ys)-min(ys)]
        else:
            expected = [mark[k] for k in ("x", "y", "w", "h")]
        actual = [shape.left, shape.top, shape.width, shape.height]
        assert all(abs(a - b*12700*2/3) <= 1.1 for a, b in zip(actual, expected)), (index, actual, expected)
    return {"nativeText": texts, "nativeGeometry": geometry, "images": 0,
            "groups": len(slide._element.xpath(".//p:grpSp"))}


def browser_check(page, path, scene):
    page.goto(path.as_uri(), wait_until="load")
    page.evaluate("document.fonts.ready")
    boxes = page.locator("text").evaluate_all("""els=>els.map(e=>{
      const r=e.getBBox()
      return {i:+e.dataset.i,x:r.x,y:r.y,w:r.width,h:r.height}
    })""")
    overflows, outside, overlaps = [], [], []
    for k, b in enumerate(boxes):
        m = scene["marks"][b["i"]]
        assert m["type"] == "text"
        if b["w"] > m["w"]+1:
            overflows.append(b["i"])
        if (b["x"] < -1 or b["x"]+b["w"] > 1441 or
                b["y"] < -1 or b["y"]+b["h"] > 811):
            outside.append(b["i"])
        for a in boxes[:k]:
            dx = min(a["x"]+a["w"], b["x"]+b["w"]) - max(a["x"], b["x"])
            dy = min(a["y"]+a["h"], b["y"]+b["h"]) - max(a["y"], b["y"])
            if min(dx, dy) > 1:
                overlaps.append([a["i"], b["i"]])
    assert len(boxes) == sum(m["type"] == "text" for m in scene["marks"])
    shot = path.with_suffix(".browser.png")
    page.screenshot(path=shot)
    return {"widthOverflow": overflows, "outside": outside, "intersections": overlaps}, shot


def pdf_check(page, content, scene, image, office_image):
    # Search the raw PDF text stream, ignoring spacing and font ligatures.
    # Package checks separately account for duplicates, exact case and newlines.
    glyphs = normalize(content)
    missing = [i for i, m in enumerate(scene["marks"]) if m["type"] == "text"
               and normalize(m["value"]) not in glyphs]
    w, h = float(page.get("width")), float(page.get("height"))
    outside = []
    for word in page.xpath("./*[local-name()='word']"):
        a, b, c, d = [float(word.get(k)) for k in ("xMin", "yMin", "xMax", "yMax")]
        if a < -1 or b < -1 or c > w+1 or d > h+1:
            outside.append(word.text)
    office = np.asarray(Image.open(office_image).convert("RGB"))
    # An office program can round the slide up to the next pixel.
    browser = np.asarray(Image.open(image).convert("RGB"))
    assert browser.shape == (810, 1440, 3)
    assert abs(office.shape[0]-810) <= 1 and abs(office.shape[1]-1440) <= 1
    h, w = min(810, office.shape[0]), min(1440, office.shape[1])
    delta = np.abs(office[:h, :w].astype(np.int16)-browser[:h, :w].astype(np.int16))
    return {"missingRuns": missing, "outsideWords": outside,
            "rgbMAE255": round(float(delta.mean()), 4),
            "pixelsChanged32": round(float((delta.max(axis=2) > 32).mean()), 5)}


def audit(directory, export):
    files = sorted(directory.glob("[BDHR][0-9][0-9].json"))
    package = directory / "gallery.pptx"
    package_checks(package)
    deck = Presentation(package)
    assert len(files) == len(deck.slides) > 0
    office = shutil.which("soffice") or shutil.which("libreoffice")
    assert office, "Install LibreOffice for this optional audit"
    profile = (directory / "office-profile").as_uri()
    subprocess.run([office, "-env:UserInstallation="+profile, "--headless", "--convert-to",
                    "pdf", "--outdir", str(directory), str(package)], check=True, timeout=120)
    report = {}
    path = str(directory / "gallery.pdf")
    pdf = ET.fromstring(subprocess.check_output(["pdftotext", "-bbox", path, "-"])).xpath("//*[local-name()='page']")
    content = subprocess.check_output(["pdftotext", "-raw", path, "-"]).decode().split("\f")
    subprocess.run(["pdftoppm", "-r", "108", "-png", path, str(directory / "office")], check=True)
    images = sorted(directory.glob("office-*.png"))
    with sync_playwright() as pw:
        assert len(pdf) == len(files) == len(images)
        browser = pw.chromium.launch(executable_path=os.getenv("FOLD_CHROMIUM"))
        page = browser.new_page(viewport={"width": 1440, "height": 810}, device_scale_factor=1)
        for i, file in enumerate(files):
            scene = json.loads(file.read_text())
            native = native_check(deck.slides[i], scene)
            web, image = browser_check(page, file.with_suffix(".svg"), scene)
            renderer = pdf_check(pdf[i], content[i], scene, image, images[i])
            report[file.stem] = {"package": native, "browser": web, "office": renderer}
            print(file.stem, native["nativeText"], native["nativeGeometry"], web, renderer)
        browser.close()
    export.write_text(json.dumps(report, ensure_ascii=False, indent=2)+"\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    audit(args.directory.resolve(), args.out or args.directory / "audit.json")
