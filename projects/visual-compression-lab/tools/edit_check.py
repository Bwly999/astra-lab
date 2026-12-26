"""Reopen a real deck, edit text and a path, save it, and check the modified PDF."""
import argparse
import json
import shutil
import subprocess
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Pt
from PIL import Image

from office import flatten, package_checks


def items(deck, i):
    return list(flatten(deck.slides[i].shapes))


def native_copy(root):
    deck = Presentation("examples/gallery.pptx")
    before = [len(items(deck, i)) for i in range(len(deck.slides))]
    first, section = items(deck, 0), items(deck, 24)
    quay = next(s for s in first if s.text == "Old Quay")
    quay.text_frame.paragraphs[0].runs[0].text = "New Quay"
    polygon = next(s for s in section if s.name == "polygon 6")
    assert polygon._element.xpath(".//a:custGeom")
    old_color = str(polygon.fill.fore_color.rgb)
    old_left = polygon.left
    center = ((old_left + polygon.width / 2) / (12700 * 2 / 3),
              (polygon.top + polygon.height / 2) / (12700 * 2 / 3))
    polygon.left += Pt(4)
    polygon.fill.solid()
    polygon.fill.fore_color.rgb = RGBColor.from_string("DE6127")
    target = root / "edited.pptx"
    deck.save(target)
    package_checks(target)
    opened = Presentation(target)
    assert [len(items(opened, i)) for i in range(len(opened.slides))] == before
    first, section = items(opened, 0), items(opened, 24)
    edited = next(s for s in first if s.name == quay.name)
    assert edited.text == "New Quay"
    geometry = next(s for s in section if s.name == polygon.name)
    assert geometry.left == old_left + Pt(4)
    assert str(geometry.fill.fore_color.rgb) == "DE6127" != old_color
    assert geometry._element.xpath(".//a:custGeom")
    # The object edit does not rewrite related copy as a source change would.
    assert any("Old Quay" in " ".join(s.text.split()) for s in first)
    return target, center, {"pageCount": len(before), "nativeObjects": sum(before),
                    "textChange": ["Old Quay", edited.text],
                    "polygonFill": [old_color, str(geometry.fill.fore_color.rgb)],
                    "polygonShiftPt": 4, "narrativeUpdated": False}


def render(file, center):
    root = file.parent
    old_x, old_y = center
    program = shutil.which("soffice") or shutil.which("libreoffice")
    assert program, "LibreOffice required"
    profile = (root / "office-profile").as_uri()
    subprocess.run([program, "-env:UserInstallation="+profile, "--headless", "--convert-to",
                    "pdf", "--outdir", str(root), str(file)], check=True, timeout=120)
    pdf = file.with_suffix(".pdf")
    text = subprocess.check_output(["pdftotext", "-f", "1", "-l", "1", "-raw", str(pdf), "-"]).decode()
    text = " ".join(text.split())
    assert "New Quay" in text and "Old Quay" in text
    subprocess.run(["pdftoppm", "-f", "25", "-l", "25", "-singlefile", "-r", "108",
                    "-png", str(pdf), str(root / "section")], check=True)
    image = Image.open(root / "section.png").convert("RGB")
    # The baffle is the only edited polygon on H09. Sample its interior after
    # independent rendering. Allow a small color rounding error.
    x = (old_x + 6) / 1440 * image.width
    y = old_y / 810 * image.height
    color = image.getpixel((round(x), round(y)))
    assert max(abs(a-b) for a, b in zip(color, (222, 97, 39))) <= 3, color
    return {"newLabelVisible": True, "oldNarrativeVisible": True, "polygonInteriorRGB": color}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    root = Path("artifacts/native-edits").resolve()
    root.mkdir(parents=True, exist_ok=True)
    target, sample, record = native_copy(root)
    record["independentRender"] = render(target, sample)
    (args.out or root / "audit.json").write_text(json.dumps(record, indent=2)+"\n")
    print(record)
