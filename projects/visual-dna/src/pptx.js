/* Single-page OOXML export. Decorations share a PNG layer. Every text run is editable. */
(function (V) {
  'use strict';
  const base = 'http://schemas.openxmlformats.org/';
  const pns = base + 'presentationml/2006/main',
    ans = base + 'drawingml/2006/main';
  const rel = base + 'officeDocument/2006/relationships',
    pkg = base + 'package/2006/';
  const office = 'application/vnd.openxmlformats-officedocument.';
  const mime = office + 'presentationml.presentation';
  const xml = (s) => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s;
  const ns = ' xmlns:p="' + pns + '" xmlns:a="' + ans + '" xmlns:r="' + rel + '"';
  const relationships = (pairs) =>
    xml(
      '<Relationships xmlns="' +
        pkg +
        'relationships">' +
        pairs
          .map(
            ([type, target], i) =>
              '<Relationship Id="rId' + (i + 1) + '" Type="' + rel + '/' + type + '" Target="' + target + '"/>'
          )
          .join('') +
        '</Relationships>'
    );
  const solid = (color) => '<a:solidFill><a:srgbClr val="' + color.slice(1) + '"/></a:solidFill>';
  const scheme = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const font = '<a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/>';
  function theme(palette) {
    const colors = {
      dk1: palette.ink,
      lt1: palette.paper,
      dk2: '#333333',
      lt2: '#EEEEEE',
      accent1: palette.accent,
      accent2: palette.secondary,
      accent3: '#3B7090',
      accent4: '#116E65',
      accent5: '#B44940',
      accent6: '#CE7621',
      hlink: '#234F95',
      folHlink: '#606064',
    };
    return xml(
      '<a:theme xmlns:a="' +
        ans +
        '" name="Visual DNA"><a:themeElements><a:clrScheme name="Composition">' +
        Object.entries(colors)
          .map(([k, c]) => '<a:' + k + '><a:srgbClr val="' + c.slice(1) + '"/></a:' + k + '>')
          .join('') +
        '</a:clrScheme><a:fontScheme name="System"><a:majorFont>' +
        font +
        '</a:majorFont><a:minorFont>' +
        font +
        '</a:minorFont></a:fontScheme><a:fmtScheme name="Standard"><a:fillStyleLst>' +
        scheme.repeat(3) +
        '</a:fillStyleLst><a:lnStyleLst>' +
        [6350, 12700, 19050].map((w) => '<a:ln w="' + w + '">' + scheme + '</a:ln>').join('') +
        '</a:lnStyleLst><a:effectStyleLst>' +
        '<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3) +
        '</a:effectStyleLst><a:bgFillStyleLst>' +
        scheme.repeat(3) +
        '</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>'
    );
  }
  const spine = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
  const empty = '<p:cSld><p:spTree>' + spine + '</p:spTree></p:cSld>';
  const master = xml(
    '<p:sldMaster' +
      ns +
      '>' +
      empty +
      '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
      '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>'
  );
  const layout = xml(
    '<p:sldLayout' +
      ns +
      ' type="blank" preserve="1">' +
      empty +
      '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>'
  );
  const types = xml(
    '<Types xmlns="' +
      pkg +
      'content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' +
      Object.entries({
        presentation: 'presentationml.presentation.main',
        'slides/slide1': 'presentationml.slide',
        'slideMasters/slideMaster1': 'presentationml.slideMaster',
        'slideLayouts/slideLayout1': 'presentationml.slideLayout',
        'theme/theme1': 'theme',
      })
        .map(([name, type]) => '<Override PartName="/ppt/' + name + '.xml" ContentType="' + office + type + '+xml"/>')
        .join('') +
      '</Types>'
  );

  function packageSlide(model, png) {
    const { width, height, lines, dna } = model;
    const ratio = Math.min(12192000 / width, 13716000 / height);
    const emu = (n) => Math.round(n * ratio);
    const geom = (x, y, w, h) =>
      '<a:xfrm><a:off x="' +
      emu(x) +
      '" y="' +
      emu(y) +
      '"/><a:ext cx="' +
      emu(w) +
      '" cy="' +
      emu(h) +
      '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
    const picture =
      '<p:pic><p:nvPicPr><p:cNvPr id="2" name="Artwork" descr="Original geometric artwork"/>' +
      '<p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>' +
      '<p:spPr>' +
      geom(0, 0, width, height) +
      '</p:spPr></p:pic>';
    const boxes = lines
      .map((line, index) => {
        const id = index + 3;
        const fontName = { sans: 'Arial', mono: 'Courier New', serif: 'Georgia', humanist: 'Verdana' }[line.family];
        const size = Math.max(100, Math.round(emu(line.size) / 127));
        const spacing = Math.round(size * line.spacing);
        return (
          '<p:sp><p:nvSpPr><p:cNvPr id="' +
          id +
          '" name="' +
          V.xml(line.field) +
          ' ' +
          id +
          '"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>' +
          geom(
            line.x,
            line.top,
            Math.min(line.width * 1.07, width - line.x),
            Math.min(line.size * 1.22, height - line.top)
          ) +
          '<a:noFill/><a:ln><a:noFill/></a:ln></p:spPr><p:txBody>' +
          '<a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/>' +
          '<a:p><a:pPr algn="l"><a:buNone/></a:pPr><a:r><a:rPr sz="' +
          size +
          '" b="' +
          (line.weight >= 600 ? 1 : 0) +
          '" spc="' +
          spacing +
          '">' +
          solid(line.color) +
          '<a:latin typeface="' +
          fontName +
          '"/></a:rPr>' +
          '<a:t>' +
          V.xml(line.text) +
          '</a:t></a:r></a:p></p:txBody></p:sp>'
        );
      })
      .join('');
    const slide = xml(
      '<p:sld' +
        ns +
        '><p:cSld><p:bg><p:bgPr>' +
        solid(dna.palette.paper) +
        '</p:bgPr></p:bg><p:spTree>' +
        spine +
        picture +
        boxes +
        '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>'
    );
    const presentation = xml(
      '<p:presentation' +
        ns +
        '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' +
        '<p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="' +
        emu(width) +
        '" cy="' +
        emu(height) +
        '"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>'
    );
    return V.zipStore({
      '[Content_Types].xml': types,
      '_rels/.rels': relationships([['officeDocument', 'ppt/presentation.xml']]),
      'ppt/presentation.xml': presentation,
      'ppt/_rels/presentation.xml.rels': relationships([
        ['slideMaster', 'slideMasters/slideMaster1.xml'],
        ['slide', 'slides/slide1.xml'],
      ]),
      'ppt/theme/theme1.xml': theme(dna.palette),
      'ppt/slideMasters/slideMaster1.xml': master,
      'ppt/slideMasters/_rels/slideMaster1.xml.rels': relationships([
        ['slideLayout', '../slideLayouts/slideLayout1.xml'],
        ['theme', '../theme/theme1.xml'],
      ]),
      'ppt/slideLayouts/slideLayout1.xml': layout,
      'ppt/slideLayouts/_rels/slideLayout1.xml.rels': relationships([
        ['slideMaster', '../slideMasters/slideMaster1.xml'],
      ]),
      'ppt/slides/slide1.xml': slide,
      'ppt/media/art.png': png,
      'ppt/slides/_rels/slide1.xml.rels': relationships([
        ['slideLayout', '../slideLayouts/slideLayout1.xml'],
        ['image', '../media/art.png'],
      ]),
    });
  }
  async function toPPTX(model) {
    if (model.height / model.width > 10) throw Error('This page is too tall for one slide. Try SVG or HTML.');
    const background = await V.rasterExport(model, 2, false);
    const png = new Uint8Array(await background.arrayBuffer());
    return new Blob([packageSlide(model, png)], { type: mime });
  }
  Object.assign(V, { toPPTX, packageSlide });
})((globalThis.VisualDNA ||= {}));
