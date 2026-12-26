"""Optional independent check after npm run test:browser. Requires python-pptx."""
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE

root = Path(__file__).resolve().parent.parent / ".work" / "tests"
output = root / "visual-dna.pptx"
with ZipFile(output) as deck:
    assert deck.testzip() is None
    for filename in deck.namelist():
        if filename.endswith((".xml", ".rels")):
            ElementTree.fromstring(deck.read(filename))

presentation = Presentation(output)
assert len(presentation.slides) == 1
assert abs(presentation.slide_width / presentation.slide_height - 1.6) < 0.001
slide = presentation.slides[0]
text = [s.text for s in slide.shapes if s.has_text_frame]
assert text == [
    "FIELDWORK STUDIO", "EXHIBITION  /  01", "Phase", "Shift",
    "An exhibition of sound, light and", "motion in contemporary art.",
    "DATES", "12–18 June 2027", "LOCATION", "Studio 04, Bristol",
    "ADMISSION", "Free entry",
]
pictures = [s for s in slide.shapes if s.shape_type == MSO_SHAPE_TYPE.PICTURE]
assert len(pictures) == 1 and pictures[0].image.size == (2400, 1500)
for shape in slide.shapes:
    assert shape.left >= 0 and shape.top >= 0
    assert shape.left + shape.width <= presentation.slide_width + 2
    assert shape.top + shape.height <= presentation.slide_height + 2
print("Independent reader verified 12 text boxes, one PNG and all shape bounds.")
