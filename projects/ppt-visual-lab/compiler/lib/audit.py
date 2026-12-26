"""Validate the package against Scene IR, then inspect the LibreOffice PDF and render PNGs."""
from __future__ import annotations

import collections
import hashlib
from io import BytesIO
import json
from pathlib import Path
import posixpath
import re
import sys
import unicodedata
from xml.etree import ElementTree as ET
from zipfile import ZipFile

import pymupdf as pdf
from PIL import Image

NS = dict(p='http://schemas.openxmlformats.org/presentationml/2006/main',
          a='http://schemas.openxmlformats.org/drawingml/2006/main',
          c='http://schemas.openxmlformats.org/drawingml/2006/chart',
          r='http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          x='http://schemas.openxmlformats.org/spreadsheetml/2006/main')


def check(condition, message):
    if not condition:
        raise ValueError(message)


def normalized(text):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', text)).replace('−', '-')


def read_xml(z, part):
    return ET.fromstring(z.read(part))


def follow(z, part, link, attr='id'):
    base, filename = posixpath.split(part)
    rels = read_xml(z, posixpath.join(base, '_rels', filename + '.rels'))
    ref = link.get('{' + NS['r'] + '}' + attr)
    rel = next(r for r in rels if r.get('Id') == ref)
    check(rel.get('TargetMode') != 'External', 'External data link')
    return posixpath.normpath(posixpath.join(base, rel.get('Target'))).lstrip('/')


def workbook(data):
    with ZipFile(BytesIO(data)) as book:
        check(book.testzip() is None, 'Invalid workbook')
        strings = [''.join(s.itertext()) for s in read_xml(book, 'xl/sharedStrings.xml')]
        sheet = read_xml(book, 'xl/worksheets/sheet1.xml')
        def value(cell):
            v = cell.findtext('x:v', namespaces=NS)
            return strings[int(v)] if cell.get('t') == 's' else float(v)
        return [[value(cell) for cell in row.findall('x:c', NS)] for row in sheet.findall('.//x:row', NS)]


def verify_chart(z, slide, link, expected):
    path = follow(z, slide, link)
    chart = read_xml(z, path)
    series = chart.findall('.//c:ser', NS)
    check(len(series) == len(expected['series']), path + ': series count')
    for node, wanted in zip(series, expected['series']):
        cats = [pt.text for pt in node.findall('c:cat//c:pt/c:v', NS)]
        vals = [float(pt.text) for pt in node.findall('c:val//c:pt/c:v', NS)]
        check(cats == expected['labels'], path + ': category cache ' + str(cats))
        check(vals == wanted['values'], path + ': value cache ' + str(vals))
        check(node.findtext('c:tx//c:pt/c:v', namespaces=NS) == wanted['name'], 'Series name mismatch')
    book = follow(z, path, chart.find('c:externalData', NS))
    rows = workbook(z.read(book))
    expected_rows = [[label] + [s['values'][i] for s in expected['series']]
                     for i, label in enumerate(expected['labels'])]
    check(rows[1:] == expected_rows, book + ': data mismatch ' + str(rows))
    check(rows[0][1:] == [s['name'] for s in expected['series']], book + ': heading mismatch')
    return {'part': path, 'workbook': book, 'rows': rows}


def native_page(z, scene):
    slide = 'ppt/slides/slide%d.xml' % scene['index']
    root = read_xml(z, slide)
    nodes = scene['nodes']
    def of(kind):
        return [n for n in nodes if n['kind'] == kind]
    strings = [''.join(t.text or '' for t in shape.findall('p:txBody//a:t', NS))
               for shape in root.findall('.//p:sp', NS)]
    expected = [n['value'] for n in of('text')]
    check([s for s in strings if s] == expected, slide + ': text objects differ from Scene IR')
    counts = {
        'textBoxes': len(expected),
        'shapes': len(strings) - len(expected),
        'charts': len(root.findall('.//c:chart', NS)),
        'tables': len(root.findall('.//a:tbl', NS)),
        'pictures': len(root.findall('.//p:pic', NS)),
    }
    check(counts['shapes'] == sum(len(of(k)) for k in ('rect', 'ellipse', 'path')), slide + ': missing shapes')
    check(counts['charts'] == len(of('chart')) and counts['tables'] == len(of('table')) and
          counts['pictures'] == len(of('image')), slide + ': object count')
    charts = [verify_chart(z, slide, link, spec)
              for link, spec in zip(root.findall('.//c:chart', NS), of('chart'))]
    for node, image in zip(root.findall('.//p:pic//a:blip', NS), of('image')):
        raw = z.read(follow(z, slide, node, 'embed'))
        check(hashlib.sha256(raw).hexdigest() == image['sha256'], 'PNG changed')
        with Image.open(BytesIO(raw)) as im:
            im.verify()
    for table, spec in zip(root.findall('.//a:tbl', NS), of('table')):
        texts = [''.join(t.text or '' for t in cell.findall('.//a:t', NS))
                 for cell in table.findall('.//a:tc', NS)]
        values = [c['text'] for row in spec['cells'] for c in row]
        check(list(map(normalized, texts)) == list(map(normalized, values)), slide + ': cell text mismatch')
        expected.extend(values)
    return counts, expected, charts


def check_bars(page, scene):
    """Measure rendered bars, independently of worksheet/cache values and detached labels."""
    chart = next(n for n in scene['nodes'] if n['kind'] == 'chart')
    y0, x0 = chart['y'], chart['x']
    height = chart['h'] / len(chart['labels'])
    visual = []
    for shape in page.get_drawings():
        rect = shape['rect']
        if not shape.get('fill') or abs(rect.x0 - x0) > 1 or rect.y0 < y0 - 1 or rect.y1 > y0 + chart['h'] + 1:
            continue
        color = ''.join('%02X' % round(255 * v) for v in shape['fill'])
        if color not in chart['colors'] or rect.height > height * 0.5:
            continue
        group = int(((rect.y0 + rect.y1) * 0.5 - y0) // height)
        if not 0 <= group < len(chart['labels']):
            continue
        j = chart['colors'].index(color)
        value = chart['series'][j]['values'][group]
        target = chart['w'] * value / chart['max']
        check(abs(rect.width - target) < 1.5, f'Bar width mismatch for {group} / {j}')
        visual.append({'group': chart['labels'][group], 'series': chart['series'][j]['name'],
                       'value': value, 'widthPt': round(rect.width, 2), 'expectedPt': round(target, 2)})
    visible = sum(chart['w'] * v / chart['max'] > 1 for r in chart['series'] for v in r['values'])
    check(sum(chart['w'] * v['value'] / chart['max'] > 1 for v in visual) == visible, 'Missing or duplicated visible bars')
    return visual


def rendered(page, wanted, scene):
    issues = []
    number = page.number + 1
    text = normalized(page.get_text())
    if '\ufffd' in text:
        issues.append('missing glyphs')
    for phrase in wanted:
        if normalized(phrase) not in text:
            issues.append('missing rendered text: ' + phrase)
    for word in page.get_text('words'):
        if not (page.rect + (-1, -1, 1, 1)).contains(pdf.Rect(word[:4])):
            issues.append('outside: ' + word[4])
    # Also check the assignment of numerical results to each source group.
    if scene['type'] == 'Compare':
        facts = scene['facts']
        for row in facts['groups']:
            for key in [row['label'], row['rate'], facts['unit'], facts['verdict']]:
                if normalized(key) not in text:
                    issues.append('missing comparison: ' + key)
    return [{'page': number, 'message': problem} for problem in issues]


def audit(folder):
    scene = json.loads((folder / 'scene.json').read_text(encoding='utf-8'))
    previews = folder / 'preview'
    previews.mkdir(exist_ok=True)
    report = {'pages': [], 'issues': [], 'powerPointTested': False,
              'scope': 'OOXML against Scene IR, workbook cells, LibreOffice PDF text presence, page bounds and comparison bar geometry'}
    totals = collections.Counter()
    with ZipFile(folder / 'deck.pptx') as z, pdf.open(folder / 'deck.pdf') as doc:
        check(z.testzip() is None, 'Bad ZIP CRC')
        paths = [n for n in z.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml', n)]
        check(len(doc) == len(scene['slides']) == len(paths), 'Mismatched page count')
        cols = 1 if len(doc) == 1 else 2
        width = 680 if len(doc) < 24 else 384
        height = round(width * 9 / 16)
        gap = 14
        sheet = Image.new('RGB', (cols * (width + gap) + gap,
                                 ((len(doc) + cols - 1) // cols) * (height + gap) + gap), '#C9D2D4')
        for i, page in enumerate(doc):
            slide = scene['slides'][i]
            counts, wanted, charts = native_page(z, slide)
            totals.update(counts)
            issues = rendered(page, wanted, slide)
            report['issues'].extend(issues)
            name = 'preview/%02d.png' % (i + 1)
            page_data = {'page': i + 1, 'title': slide['title'], 'native': counts, 'charts': charts,
                         'checkedTextItems': len(wanted), 'preview': name, 'adjustments': slide['adjustments']}
            if slide['type'] == 'Compare':
                page_data['renderedBars'] = check_bars(page, slide)
            scale = 1600 / page.rect.width
            pix = page.get_pixmap(matrix=pdf.Matrix(scale, scale), alpha=False)
            image = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
            image = image.resize((1600, 900), Image.Resampling.LANCZOS)
            image.save(folder / name, optimize=False)
            sheet.paste(image.resize((width, height), Image.Resampling.LANCZOS),
                        (gap + (i % cols) * (width + gap), gap + (i // cols) * (height + gap)))
            report['pages'].append(page_data)
    sheet.save(folder / 'contact.png')
    report['native'] = dict(totals)
    report['passed'] = not report['issues']
    (folder / 'audit.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')


if __name__ == '__main__':
    audit(Path(sys.argv[1]))
