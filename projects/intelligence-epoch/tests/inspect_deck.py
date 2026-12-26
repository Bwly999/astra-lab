"""Offline smoke test for an in-game PPTX, using only Python's standard library."""
import io
import posixpath
from pathlib import Path
import sys
import xml.etree.ElementTree as xml
from zipfile import ZipFile


def checked(raw):
    package = ZipFile(io.BytesIO(raw))
    assert package.testzip() is None
    assert len(package.namelist()) == len(set(package.namelist()))
    for item in package.namelist():
        assert not item.startswith("/") and ".." not in item.split("/")
        if item.endswith((".xml", ".rels")):
            root = xml.fromstring(package.read(item))
            if not item.endswith(".rels"):
                continue
            folder = posixpath.dirname(posixpath.dirname(item))
            for rel in root:
                assert rel.get("TargetMode") != "External"
                link = posixpath.normpath(posixpath.join(folder, rel.get("Target")))
                assert link in package.namelist(), (item, link)
    return package


def inspect(raw):
    deck = checked(raw)
    slides = [k for k in deck.namelist() if k.startswith("ppt/slides/slide") and k.endswith(".xml")]
    assert len(slides) == 3
    assert deck.read("ppt/media/workshop.png").startswith(b"\x89PNG")
    chart = xml.fromstring(deck.read("ppt/charts/chart1.xml"))
    values = [n.text for n in chart.findall(".//{*}numCache/{*}pt/{*}v")]
    assert values == ["45", "68", "92"]
    book = checked(deck.read("ppt/embeddings/Visits.xlsx"))
    sheet = xml.fromstring(book.read("xl/worksheets/sheet1.xml"))
    assert values == [n.text for n in sheet.findall(".//{*}c/{*}v")]
    assert [n.text for n in chart.findall(".//{*}f")] == ["Visits!$A$2:$A$4", "Visits!$B$2:$B$4"]
    print("PASS: three slides, original workshop PNG, native chart, embedded workbook")


if __name__ == "__main__":
    inspect(Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else sys.stdin.buffer.read())
