"""Validate the exported deck and the text that LibreOffice actually renders."""
from __future__ import annotations

import hashlib
import json
import re
import unicodedata
import zipfile
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from xml.etree import ElementTree as ET

import pymupdf
from openpyxl import load_workbook
from PIL import Image
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE_TYPE

DOCS = Path(__file__).resolve().parent
CASE = json.loads((DOCS / "case.json").read_text(encoding="utf-8"))
NS = {
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "c": "http://schemas.openxmlformats.org/drawingml/2006/chart",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}


def check(ok, detail):
    if not ok:
        raise ValueError(detail)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def normalized(text):
    text = unicodedata.normalize("NFKC", text)
    return re.sub(r"\s+", "", text).replace("−", "-").replace("–", "-").lower()


def facts(text):
    body = normalized(text)
    required = [CASE["unit"], "待复测", "暂不合并", "合成"]
    for row in CASE["rows"]:
        before, after, display = row["before"], row["after"], row["display"]
        change = 100 * (Decimal(after) / Decimal(before) - 1)
        check(change.quantize(Decimal(".1")) == Decimal(normalized(display)[:-1]), row)
        required.extend([row["name"], before, after, display])
    missing = [term for term in required if normalized(term) not in body]
    check(not missing, f"缺少关键信息 {missing}")
    for wrong in ("+77.7%", "-40%", "无需复测", "可以合并", "建议合并", "立即合并"):
        check(wrong not in body, f"发现冲突结论 {wrong}")
    return required


def all_shapes(shapes):
    for shape in shapes:
        if shape.shape_type == MSO_SHAPE_TYPE.GROUP:
            yield from all_shapes(shape.shapes)
        else:
            yield shape


def chart_grid(shape):
    chart = shape.chart
    rows = [[None, *[series.name for series in chart.series]]]
    for i, category in enumerate(chart.plots[0].categories):
        rows.append([category.label, *(series.values[i] for series in chart.series)])
    return rows


def chart_check(shape):
    """Follow externalData into the embedded workbook and compare cache, cells and case."""
    chart = shape.chart
    xml = ET.fromstring(chart.part.blob)
    external = xml.find("c:externalData", NS)
    check(external is not None, "图表未链接内嵌工作簿")
    rel = chart.part.rels[external.get("{" + NS["r"] + "}id")]
    check(not rel.is_external, "存在外链数据")
    book = load_workbook(BytesIO(rel.target_part.blob), read_only=True, data_only=True)
    cells = list(book.active.values)
    book.close()
    rows = chart_grid(shape)
    for i, row in enumerate(rows):
        for j, cell in enumerate(row):
            if cell is not None:
                check(cells[i][j] == cell, f"图表缓存与工作簿不一致 {row} / {cells[i]}")
    return {"cache": rows, "workbook": str(rel.target_part.partname), "cells": cells}


def chart_rows_match(report):
    for r in CASE["rows"]:
        expected = [float(r["before"]), float(r["after"])]
        def relevant(row):
            return r["name"] in normalized(str(row[0])) and list(row[1:]) == expected
        check(any(relevant(row) for chart in report
                  for grid in (chart["cache"], list(zip(*chart["cache"])))
                  for row in grid[1:]), f"图表未准确展示 {r}")


def inspect_deck(path, media):
    presentation = Presentation(path)
    checks, charts, words, pictures, tables = [], [], [], [], []
    with zipfile.ZipFile(path) as archive:
        check(archive.testzip() is None, "PPTX ZIP CRC 校验失败")
        for i, slide in enumerate(presentation.slides, 1):
            xml = ET.fromstring(archive.read(str(slide.part.partname).lstrip("/")))
            text = "\n".join(el.text or "" for el in xml.findall(".//p:sp/p:txBody//a:t", NS))
            words.append(text)
            shapes = list(all_shapes(slide.shapes))
            charts.extend(chart_check(s) for s in shapes if s.has_chart)
            for s in shapes:
                if s.has_table:
                    tables.append([[c.text for c in row.cells] for row in s.table.rows])
                if s.shape_type == MSO_SHAPE_TYPE.PICTURE:
                    data = s.image.blob
                    with Image.open(BytesIO(data)) as im:
                        im.verify()
                        check(im.format in ("PNG", "JPEG"), im.format)
                        pictures.append({"page": i, "pixels": im.size, "format": im.format,
                                         "bytes": len(data), "sha256": digest(data),
                                         "compressed_over_raw": round(len(data)/(im.width * im.height * len(im.getbands())), 4),
                                         "ppi": round(min(im.width * 914400 / s.width,
                                                          im.height * 914400 / s.height))})
            checks.append({"page": i, "text_boxes": sum(s.has_text_frame and bool(s.text) for s in shapes),
                           "geometry": sum(s.shape_type == MSO_SHAPE_TYPE.AUTO_SHAPE and not s.text for s in shapes),
                           "tables": len(xml.findall(".//p:graphicFrame//a:tbl", NS)),
                           "freeforms": sum(s.shape_type == MSO_SHAPE_TYPE.FREEFORM for s in shapes),
                           "chart_frames": len(xml.findall(".//p:graphicFrame//c:chart", NS)),
                           "pictures": len(xml.findall(".//p:pic", NS))})
    for kind in ("text_boxes", "geometry", "chart_frames", "pictures"):
        check(sum(p[kind] for p in checks), f"缺少 OOXML 元素 {kind}")
    actual = [pic["sha256"] for pic in pictures]
    for pic in pictures:
        check(pic["compressed_over_raw"] < 1, "图片大于原始像素缓冲区")
        check(pic["ppi"] >= 120, "图片像素密度偏低")
    for source in media:
        check(digest(source.read_bytes()) in actual, f"图片未原样嵌入 {source.name}")
    chart_rows_match(charts)
    reference = [[r["name"], r["before"] + " ms", r["after"] + " ms", r["display"]] for r in CASE["rows"]]
    check(any(t[1:] == reference for t in tables), "原生表格与基准不一致")
    return {"pages": checks, "native_text_terms": facts("\n".join(words)), "charts": charts, "tables": tables,
            "pictures": pictures, "sha256": digest(path.read_bytes()), "bytes": path.stat().st_size}


def edit_roundtrip(path):
    """Make three edits on an in-memory copy, then reopen and check them."""
    from pptx.chart.data import CategoryChartData
    deck = Presentation(path)
    shapes = [s for slide in deck.slides for s in all_shapes(slide.shapes)]
    txt = next(i for i, s in enumerate(shapes) if s.has_text_frame and s.text)
    rect = next(i for i, s in enumerate(shapes)
                if s.shape_type == MSO_SHAPE_TYPE.AUTO_SHAPE and not s.text)
    ch = next(i for i, s in enumerate(shapes) if s.has_chart)
    tbl = next(i for i, s in enumerate(shapes) if s.has_table)
    shapes[tbl].table.cell(1, 1).text = "编辑测试"
    shapes[txt].text += "·编辑测试"
    shapes[rect].fill.solid()
    shapes[rect].fill.fore_color.rgb = RGBColor.from_string("FA09F5")
    grid = chart_grid(shapes[ch])
    grid[1][1] = 9.87
    replacement = CategoryChartData()
    replacement.categories = [r[0] for r in grid[1:]]
    for k, label in enumerate(grid[0][1:], 1):
        replacement.add_series(label, [r[k] for r in grid[1:]])
    shapes[ch].chart.replace_data(replacement)
    mem = BytesIO()
    deck.save(mem)
    mem.seek(0)
    changed = Presentation(mem)
    shapes = [s for slide in changed.slides for s in all_shapes(slide.shapes)]
    check(shapes[tbl].table.cell(1, 1).text == "编辑测试", "表格回读失败")
    check(shapes[txt].text.endswith("·编辑测试"), "文本回读失败")
    check(str(shapes[rect].fill.fore_color.rgb) == "FA09F5", "形状颜色回读失败")
    check(chart_check(shapes[ch])["cells"][1][1] == 9.87, "图表回读失败")
    return ["python-pptx 文本", "形状填充色", "原生表格单元格", "图表缓存、内嵌 XLSX 数值"]


def preview(deck, pdf, target):
    """Use the compiler's fresh export. No second Office/Blender render."""
    target.mkdir(parents=True, exist_ok=True)
    pages, text = [], []
    with pymupdf.open(pdf) as doc:
        check(len(doc) == len(Presentation(deck).slides), "PDF 页数异常")
        for page in doc:
            text.append(page.get_text())
            check("\ufffd" not in text[-1], "发现缺字")
            outside = [w[4] for w in page.get_text("words")
                       if not (page.rect + (-1, -1, 1, 1)).contains(pymupdf.Rect(w[:4]))]
            check(not outside, f"第 {page.number+1} 页有文字超出页面 {outside}")
            name = f"{page.number + 1:02}.png"
            with Image.open(target / name) as im:
                im.verify()
                check(im.format == "PNG" and im.size == (1600, 900), "页面截图格式或尺寸错误")
                pages.append({"file": name, "pixels": list(im.size),
                              "out_of_bounds": outside, "text": text[-1].strip()})
    terms = facts("\n".join(text))
    check(any(all(normalized(t) in normalized(p) for t in terms if t != "合成")
              for p in text), "没有一页同时展示全部对比信息和结论")
    return {"rendered_terms": terms, "pages": pages}
