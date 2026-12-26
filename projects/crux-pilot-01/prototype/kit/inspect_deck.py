"""Read the exported Office archive and independently rendered PDF. No taste score."""
from collections import defaultdict
from io import BytesIO
from itertools import groupby
import math
import re
import unicodedata
import numpy as np
import pymupdf
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from .spec import WIDTH, HEIGHT, norm, obligations, spans_match

DIGITS = re.compile(r"(?<![0-9])(?:[+−-]|[<>≤≥±])?(?:[$¥€£])?\d+(?:[.,:]\d+)*(?:[%‰])?")
PAGENUM = re.compile(r"(?:page\s*)?0?[1-3](?:\s*[/·]\s*0?[1-3])?", re.I)
SCALE = 2


def box(it):
    if it["kind"] == "line":
        a,b = sorted([it["x"],it["x2"]])
        c,d = sorted([it["y"],it["y2"]])
        return a,c,b,d
    if it["kind"] == "polygon":
        x,y = zip(*it["points"])
        return min(x),min(y),max(x),max(y)
    return it["x"],it["y"],it["x"]+it["w"],it["y"]+it["h"]


def outside(rect, bound, tolerance=0.6):
    return max(bound[0]-rect[0], bound[1]-rect[1], rect[2]-bound[2], rect[3]-bound[3]) > tolerance


def touching(a,b):
    dx = min(a[2],b[2])-max(a[0],b[0])
    dy = min(a[3],b[3])-max(a[1],b[1])
    return dx > 1.4 and dy > max(1.4, .18*min(a[3]-a[1],b[3]-b[1]))


def glyphs(page):
    """Group fallback fonts by draw operation and restore left-to-right visual order."""
    chars = []
    for _,blocks in groupby(page.get_texttrace(), key=lambda x:x["seqno"]):
        line = []
        for block in blocks:
            for c in block["chars"]:
                if line and abs(c[2][1]-line[0][2][1]) > 1.2:
                    chars.extend(sorted(line,key=lambda d:d[2][0]))
                    line = []
                if c[0] >= 0:
                    line.append(c)
        chars.extend(sorted(line,key=lambda d:d[2][0]))
    return [(ch,c[3],c[2][1]) for c in chars for ch in norm(chr(c[0]))]


def readback(page, expected):
    """Bounded recovery if Office substitutes or suppresses a run. No cross-page matching."""
    char = glyphs(page)
    flat = "".join(c[0] for c in char)
    flag = bytearray(len(flat))
    cursor = 0
    for text in expected:
        want = norm(text["text"])
        pos = flat.find(want,cursor)
        if pos < 0:
            pos = flat.find(want)
        while pos >= 0 and any(flag[pos:pos+len(want)]):
            pos = flat.find(want,pos+1)
        if pos < 0 or not want:
            yield []
            continue
        flag[pos:pos+len(want)] = b"\x01"*len(want)
        cursor = pos+len(want)
        yield char[pos:cursor]


def luminance(page):
    p = page.get_pixmap(matrix=pymupdf.Matrix(SCALE,SCALE), alpha=False, colorspace=pymupdf.csRGB)
    rgb = np.frombuffer(p.samples,dtype=np.uint8).reshape((p.height,p.width,3))
    channels = np.arange(256,dtype=np.float32)/255.
    table = np.where(channels <= .04045,channels/12.92,((channels+.055)/1.055)**2.4)
    return table[rgb[:,:,0]]*.2126 + table[rgb[:,:,1]]*.7152 + table[rgb[:,:,2]]*.0722 + .05


def contrast_map(page,blank):
    with_text,no_text = luminance(page),luminance(blank)
    return np.maximum(with_text,no_text)/np.minimum(with_text,no_text)


def peak(cmap,r):
    x,y = max(int(r[0]*SCALE),0),max(int(r[1]*SCALE),0)
    a,b = max(math.ceil(r[2]*SCALE),0),max(math.ceil(r[3]*SCALE),0)
    patch = cmap[y:b,x:a]
    return float(patch.max()) if patch.size else 1.


def line_boxes(chars):
    lines = []
    for ch,rect,baseline in chars:
        if not lines or abs(lines[-1][0]-baseline) > 1.25:
            lines.append([baseline,list(rect)])
        else:
            b = lines[-1][1]
            b[:] = [min(b[0],rect[0]),min(b[1],rect[1]),max(b[2],rect[2]),max(b[3],rect[3])]
    return [line[1] for line in lines]


def probe_edit(prs):
    for si,slide in enumerate(prs.slides):
        for j,shape in enumerate(slide.shapes):
            if shape.shape_type == MSO_SHAPE_TYPE.TEXT_BOX and shape.text:
                value = shape.text+" ·"
                shape.text = value
                blob = BytesIO()
                prs.save(blob)
                return Presentation(blob).slides[si].shapes[j].text == value
    return False


def inspect(case,scene,pptx,pdf,blank_pdf,out):
    facts,critical,links = obligations(case)
    known = set(DIGITS.findall(" ".join([*facts.values(),case["audience"],case["task"]])))
    spots = defaultdict(set)
    present, editable, rendered, visible = set(),set(),set(),set()
    badref,small,pale,overflow,cut,off,overlap,undrawn,obscured,extra = ([] for i in range(10))
    fonts, counts, values = [],[],[]
    prs = Presentation(pptx)
    board = (0,0,WIDTH,HEIGHT)
    with pymupdf.open(pdf) as doc, pymupdf.open(blank_pdf) as blank:
        if not len(doc)==len(blank)==len(scene["slides"])==len(prs.slides):
            raise ValueError("Page count mismatch")
        for j,(slide,page,mask,office) in enumerate(zip(scene["slides"],doc,blank,prs.slides),1):
            if abs(page.rect.width-WIDTH)>.5 or abs(page.rect.height-HEIGHT)>.5:
                raise ValueError("Changed canvas")
            png = page.get_pixmap(matrix=pymupdf.Matrix(1.5,1.5), alpha=False)
            if out:
                png.save(out/f"page-{j}.png")
            cmap = contrast_map(page,mask)
            objs = list(office.shapes)
            if len(objs) != len(slide["items"]):
                raise ValueError("Native shape count mismatch")
            tx = [(k,o) for k,o in enumerate(slide["items"]) if o["kind"]=="text"]
            counts.append(len(tx))
            lines = []
            if not tx:
                undrawn.append(f"{j}:no-text")
            for k,it in enumerate(slide["items"]):
                if outside(box(it),board):
                    off.append(f"{j}:{k}")
            stream = readback(page,[it for _,it in tx])
            for (k,it),chars in zip(tx,stream):
                ident = f"{j}:{k}"
                refs = it.get("refs",[])
                real = spans_match(it["text"],refs,facts)
                present.update(real)
                badref.extend([ident+":"+r for r in refs if r not in real])
                native = objs[k]
                ok = native.shape_type == MSO_SHAPE_TYPE.TEXT_BOX and norm(native.text)==norm(it["text"])
                if ok:
                    editable.update(real)
                if not PAGENUM.fullmatch(it["text"].strip()):
                    for n in DIGITS.findall(it["text"]):
                        if n not in known:
                            extra.append(ident+":"+n)
                fonts.append(it["size"])
                if it["size"]<11:
                    small.append(ident)
                if not chars:
                    undrawn.append(ident)
                    continue
                rendered.update(real)
                rects = line_boxes(chars)
                if any(outside(b,box(it),2.0) for b in rects):
                    overflow.append(ident)
                clipped = any(outside(b,board) for b in rects)
                if clipped:
                    cut.append(ident)
                for rect in rects:
                    for other,prev in lines:
                        if touching(prev,rect):
                            overlap.append([other,ident])
                    lines.append((ident,rect))
                per_char = [(ch,peak(cmap,r)) for ch,r,_ in chars]
                vals = [v for ch,v in per_char]
                values.append(float(np.median(vals)))
                readable = sum(v>=1.45 for v in vals) >= .90*len(vals)
                if any(v<1.45 and ch in "0123456789±+−-%→<>≤≥" for ch,v in per_char):
                    readable = False
                if not readable:
                    obscured.append(ident)
                if values[-1] < (2.4 if it["size"]>=18 else 3.0):
                    pale.append(ident)
                if ok and readable and not clipped and it["size"]>=9:
                    visible.update(real)
                    for ref in real:
                        spots[ref].add(j)
    split = [g for g in links if all(k in visible for k in g) and not set.intersection(*(spots[k] for k in g))]
    n = max(1,len(fonts))
    probe = probe_edit(prs)
    missing = set(facts)-visible
    lost = critical-visible
    reason = []
    if lost: reason.append("critical_missing")
    if len(missing) > .10*len(facts): reason.append("visible_loss_gt_10pct")
    if split: reason.append("broken_association")
    if not probe or not fonts: reason.append("edit_probe_failed")
    if cut: reason.append("text_clipped")
    if len({v for pair in overlap for v in pair}) > .05*n: reason.append("text_collisions_gt_5pct")
    if len(pale) > .10*n: reason.append("low_contrast_gt_10pct")
    if any(c==0 for c in counts): reason.append("empty_page")
    issues = dict(missing=sorted(missing), critical_missing=sorted(lost), split=split, unverified_refs=badref,
                  box_overflow=overflow, slide_clipped=cut, objects_outside=off, collisions=overlap,
                  under_11pt=small, low_contrast=pale, invisible=obscured, pdf_unmatched=undrawn,
                  check_extra_numbers=extra)
    return dict(status="ok", severe=bool(reason), reasons=reason, pages=len(counts), required=len(facts),
                in_scene=len(present), editable=len(editable), extracted=len(rendered), visible=len(visible),
                visible_rate=round(len(visible)/len(facts),5), edit_probe=probe, text_boxes=len(fonts),
                min_pt=min(fonts,default=None), p10_pt=round(float(np.percentile(fonts,10)),2) if fonts else None,
                median_glyph_peak_p10=round(float(np.percentile(values,10)),2) if values else None,
                issues=issues, issue_counts={k:len(v) for k,v in issues.items()})
