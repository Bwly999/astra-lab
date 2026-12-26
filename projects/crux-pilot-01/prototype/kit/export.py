"""Immutable scene/1 -> native Office shapes. Static data only, no linked content."""
from datetime import datetime
from io import BytesIO
from zipfile import ZipFile, ZIP_DEFLATED
from pathlib import Path
import subprocess
import tempfile
from pptx import Presentation
from pptx.util import Pt
from pptx.enum.shapes import MSO_SHAPE, MSO_CONNECTOR
from pptx.enum.text import MSO_ANCHOR, MSO_AUTO_SIZE, PP_ALIGN
from pptx.dml.color import RGBColor
from pptx.oxml.xmlchemy import OxmlElement
from .spec import WIDTH, HEIGHT, validate


def solid(fill, color):
    if color is None:
        fill.background()
    else:
        fill.solid()
        fill.fore_color.rgb = RGBColor.from_string(color.upper())


def add_text(slide, item):
    box = slide.shapes.add_textbox(*(Pt(item[k]) for k in ("x","y","w","h")))
    tf = box.text_frame
    tf.word_wrap = False
    tf.auto_size = MSO_AUTO_SIZE.NONE
    tf.vertical_anchor = MSO_ANCHOR.TOP
    tf.margin_left = tf.margin_top = tf.margin_right = tf.margin_bottom = 0
    for i, line in enumerate(item["text"].split("\n")):
        p = tf.add_paragraph() if i else tf.paragraphs[0]
        p.line_spacing = Pt(item["size"] * item.get("leading", 1.16))
        p.space_before = p.space_after = Pt(0)
        p.alignment = {"left":PP_ALIGN.LEFT,"center":PP_ALIGN.CENTER,"right":PP_ALIGN.RIGHT}[item.get("align","left")]
        r = p.add_run()
        r.text = line
        f = r.font
        f.size = Pt(item["size"])
        f.name = item.get("font","Lato")
        f.bold = item.get("bold",False)
        f.italic = item.get("italic",False)
        f.color.rgb = RGBColor.from_string(item.get("color","182937").upper())
        ea = OxmlElement("a:ea")
        ea.set("typeface", f.name if "CJK" in f.name else "Noto Sans CJK SC")
        r._r.get_or_add_rPr().append(ea)
    return box


def graphic(slide, item):
    k = item["kind"]
    if k == "line":
        obj = slide.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, *(Pt(item[z]) for z in ("x","y","x2","y2")))
    elif k == "polygon":
        points = [(round(x*100),round(y*100)) for x,y in item["points"]]
        path = slide.shapes.build_freeform(*points[0], scale=Pt(.01))
        path.add_line_segments(points[1:], close=True)
        obj = path.convert_to_shape()
    else:
        t = {"rect": MSO_SHAPE.RECTANGLE, "roundRect": MSO_SHAPE.ROUNDED_RECTANGLE, "ellipse":MSO_SHAPE.OVAL}[k]
        obj = slide.shapes.add_shape(t, *(Pt(item[z]) for z in ("x","y","w","h")))
    if k != "line":
        solid(obj.fill, item.get("fill"))
    solid(obj.line.fill, item.get("stroke"))
    if "stroke" in item:
        obj.line.width = Pt(item.get("weight",1))
    # Remove the theme effect reference, which otherwise inserts shape shadows on some systems.
    for el in obj._element.xpath("./p:style"):
        obj._element.remove(el)
    return obj


def write_pptx(scene, path, no_text=False):
    validate(scene)
    prs = Presentation()
    prs.slide_width, prs.slide_height = Pt(WIDTH), Pt(HEIGHT)
    prs.core_properties.author = "Brief"
    prs.core_properties.last_modified_by = "Brief"
    prs.core_properties.created = prs.core_properties.modified = datetime(2000,1,1)
    for page in scene["slides"]:
        slide = prs.slides.add_slide(prs.slide_layouts[6])
        slide.shapes.turbo_add_enabled = True
        solid(slide.background.fill, page["background"])
        for index, item in enumerate(page["items"]):
            if item["kind"] == "text":
                if no_text:
                    continue
                shape = add_text(slide,item)
            else:
                shape = graphic(slide,item)
            shape.name = "item-" + str(index)
    buf = BytesIO()
    prs.save(buf)
    with ZipFile(buf) as src, ZipFile(path,"w",compression=ZIP_DEFLATED, compresslevel=6) as dest:
        for name in sorted(src.namelist()):
            info = src.getinfo(name)
            info.date_time = (2000,1,1,0,0,0)
            dest.writestr(info, src.read(name))


def render(paths, output):
    """Batch convert native files, using an isolated, short-lived Office profile."""
    output = Path(output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    paths = [Path(p).resolve() for p in paths]
    with tempfile.TemporaryDirectory(prefix="brief-office-") as profile:
        call = ["soffice", "-env:UserInstallation="+Path(profile).as_uri(),
                "--headless", "--convert-to", "pdf", "--outdir", str(output), *map(str,paths)]
        result = subprocess.run(call, capture_output=True, text=True, timeout=30+5*len(paths))
        if result.returncode or any(not (output/(p.stem+".pdf")).is_file() for p in paths):
            raise RuntimeError("Office export failed: "+(result.stdout+" "+result.stderr)[-1300:])
