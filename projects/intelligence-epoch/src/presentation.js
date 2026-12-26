// Standalone game loot: three editable PresentationML slides and a native
// chart. The player can take a picture of the current workshop into the
// first slide. No third-party files, fonts, scripts or links are embedded.
const partEncoder = new TextEncoder();
const zipU16 = v => new Uint8Array([v & 255, (v >>> 8) & 255]);
const zipU32 = v => new Uint8Array([v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]);
function joinBytes(...chunks) {
  const bytes = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.length;
  }
  return bytes;
}
function entryCRC(bytes) {
  let check = -1;
  for (const v of bytes) {
    check ^= v;
    for (let i = 0; i < 8; i++) check = (check >>> 1) ^ (check & 1 ? 0xedb88320 : 0);
  }
  return ~check >>> 0;
}
// Small uncompressed ZIP writer. It only serializes a fixed table of trusted
// in-game parts; it has no reader and accepts no filenames from the player.
function zipParts(entries) {
  const members = [],
    index = [];
  let offset = 0;
  for (const [name, value] of Object.entries(entries)) {
    const path = partEncoder.encode(name);
    const data = typeof value === 'string' ? partEncoder.encode(value) : value;
    const size = zipU32(data.length);
    const fields = joinBytes(
      zipU16(20),
      zipU16(0x800),
      zipU16(0),
      zipU16(0),
      zipU16((46 << 9) | (12 << 5) | 21),
      zipU32(entryCRC(data)),
      size,
      size,
      zipU16(path.length),
      zipU16(0)
    );
    const local = joinBytes(zipU32(0x04034b50), fields, path, data);
    members.push(local);
    index.push(
      joinBytes(
        zipU32(0x02014b50),
        zipU16(20),
        fields,
        zipU16(0),
        zipU16(0),
        zipU16(0),
        zipU32(0),
        zipU32(offset),
        path
      )
    );
    offset += local.length;
  }
  const directory = joinBytes(...index);
  const end = joinBytes(
    zipU32(0x06054b50),
    zipU32(0),
    zipU16(index.length),
    zipU16(index.length),
    zipU32(directory.length),
    zipU32(offset),
    zipU16(0)
  );
  return joinBytes(...members, directory, end);
}

const ox = 'http://schemas.openxmlformats.org/';
const oxA = ox + 'drawingml/2006/main',
  oxP = ox + 'presentationml/2006/main',
  oxC = ox + 'drawingml/2006/chart';
const oxR = ox + 'officeDocument/2006/relationships',
  oxX = ox + 'spreadsheetml/2006/main';
const presNS = ' xmlns:p="' + oxP + '" xmlns:a="' + oxA + '" xmlns:r="' + oxR + '"';
const openType = 'application/vnd.openxmlformats-officedocument.';
const types = items =>
  '<Types xmlns="' +
  ox +
  'package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  items
    .map(
      ([name, kind]) =>
        '<Override PartName="/' +
        name +
        '" ContentType="' +
        (kind === 'png' ? 'image/png' : openType + kind) +
        '"/>'
    )
    .join('') +
  '</Types>';
const rels = (...items) =>
  '<Relationships xmlns="' +
  ox +
  'package/2006/relationships">' +
  items
    .map(
      ([type, path], i) =>
        '<Relationship Id="rId' + (i + 1) + '" Type="' + oxR + '/' + type + '" Target="' + path + '"/>'
    )
    .join('') +
  '</Relationships>';
const crgb = x => '<a:solidFill><a:srgbClr val="' + x + '"/></a:solidFill>';
const units = n => Math.round(n * 12700);
const transform = (x, y, w, h) =>
  '<a:off x="' + units(x) + '" y="' + units(y) + '"/><a:ext cx="' + units(w) + '" cy="' + units(h) + '"/>';
const fontFace = 'Noto Sans CJK SC';
const textFace = '<a:latin typeface="' + fontFace + '"/><a:ea typeface="' + fontFace + '"/>';
const noOutline = '<a:ln><a:noFill/></a:ln>';
const groupHeader = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
const VISITS = [45, 68, 92],
  years = ['A 年', 'B 年', 'C 年'];

function visitorWorkbook() {
  const textCell = (addr, val) => '<c r="' + addr + '" t="inlineStr"><is><t>' + val + '</t></is></c>';
  const rows = VISITS.map(
    (v, i) =>
      '<row r="' +
      (i + 2) +
      '">' +
      textCell('A' + (i + 2), years[i]) +
      '<c r="B' +
      (i + 2) +
      '"><v>' +
      v +
      '</v></c></row>'
  ).join('');
  return zipParts({
    '[Content_Types].xml': types([
      ['xl/workbook.xml', 'spreadsheetml.sheet.main+xml'],
      ['xl/worksheets/sheet1.xml', 'spreadsheetml.worksheet+xml'],
    ]),
    '_rels/.rels': rels(['officeDocument', 'xl/workbook.xml']),
    'xl/workbook.xml':
      '<workbook xmlns="' +
      oxX +
      '" xmlns:r="' +
      oxR +
      '"><sheets><sheet name="Visits" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': rels(['worksheet', 'worksheets/sheet1.xml']),
    'xl/worksheets/sheet1.xml':
      '<worksheet xmlns="' +
      oxX +
      '"><sheetData><row r="1">' +
      textCell('A1', '年度') +
      textCell('B1', '夜游客流（人次）') +
      '</row>' +
      rows +
      '</sheetData></worksheet>',
  });
}
function visitorChart() {
  const points = values =>
    '<c:ptCount val="3"/>' + values.map((v, i) => '<c:pt idx="' + i + '"><c:v>' + v + '</c:v></c:pt>').join('');
  const labels = (size = 18) =>
    '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="' +
    size * 100 +
    '" b="1">' +
    crgb('264560') +
    textFace +
    '</a:defRPr></a:pPr><a:endParaRPr lang="zh-CN"/></a:p></c:txPr>';
  const columns = ['78A0AF', '396286', 'DC6C4B']
    .map((c, i) => '<c:dPt><c:idx val="' + i + '"/><c:spPr>' + crgb(c) + noOutline + '</c:spPr></c:dPt>')
    .join('');
  const blank = '<c:spPr><a:noFill/>' + noOutline + '</c:spPr>';
  return (
    '<c:chartSpace xmlns:c="' +
    oxC +
    '" xmlns:a="' +
    oxA +
    '" xmlns:r="' +
    oxR +
    '"><c:lang val="zh-CN"/>' +
    '<c:chart><c:autoTitleDeleted val="1"/><c:plotArea><c:layout/>' +
    '<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>' +
    '<c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>夜游客流（人次）</c:v></c:tx>' +
    '<c:spPr>' +
    crgb('396286') +
    noOutline +
    '</c:spPr>' +
    columns +
    '<c:cat><c:strRef><c:f>Visits!$A$2:$A$4</c:f><c:strCache>' +
    points(years) +
    '</c:strCache></c:strRef></c:cat>' +
    '<c:val><c:numRef><c:f>Visits!$B$2:$B$4</c:f><c:numCache><c:formatCode>0</c:formatCode>' +
    points(VISITS) +
    '</c:numCache></c:numRef></c:val></c:ser>' +
    '<c:dLbls>' +
    labels(22) +
    '<c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/></c:dLbls>' +
    '<c:gapWidth val="150"/><c:axId val="1"/><c:axId val="2"/></c:barChart>' +
    '<c:catAx><c:axId val="1"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/>' +
    '<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr><a:ln w="19050">' +
    crgb('96A7B0') +
    '</a:ln></c:spPr>' +
    labels() +
    '<c:crossAx val="2"/><c:crosses val="autoZero"/><c:lblAlgn val="ctr"/></c:catAx>' +
    '<c:valAx><c:axId val="2"/><c:scaling><c:orientation val="minMax"/><c:max val="110"/><c:min val="0"/></c:scaling><c:delete val="1"/><c:axPos val="l"/>' +
    '<c:tickLblPos val="none"/><c:crossAx val="1"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>' +
    blank +
    '</c:plotArea><c:plotVisOnly val="1"/></c:chart>' +
    blank +
    '<c:externalData r:id="rId1"><c:autoUpdate val="0"/></c:externalData></c:chartSpace>'
  );
}

function visitorTheme() {
  const colors = {
    dk1: '0D1931',
    lt1: 'FFFFFF',
    dk2: '243F60',
    lt2: 'FAF1DB',
    accent1: '416787',
    accent2: 'D96B49',
    accent3: '78A0AF',
    accent4: 'FECD88',
    accent5: '66DFC2',
    accent6: '906AAB',
    hlink: '265F84',
    folHlink: '715083',
  };
  const palette = Object.entries(colors)
    .map(([tag, rgb]) => '<a:' + tag + '><a:srgbClr val="' + rgb + '"/></a:' + tag + '>')
    .join('');
  const scheme = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const lines = [9525, 19050, 28575]
    .map(w => '<a:ln w="' + w + '">' + scheme + '<a:prstDash val="solid"/></a:ln>')
    .join('');
  const fonts = ['majorFont', 'minorFont']
    .map(tag => '<a:' + tag + '>' + textFace + '<a:cs typeface="Arial"/></a:' + tag + '>')
    .join('');
  return (
    '<a:theme xmlns:a="' +
    oxA +
    '" name="星港"><a:themeElements>' +
    '<a:clrScheme name="星港">' +
    palette +
    '</a:clrScheme><a:fontScheme name="星港">' +
    fonts +
    '</a:fontScheme>' +
    '<a:fmtScheme name="星港"><a:fillStyleLst>' +
    scheme.repeat(3) +
    '</a:fillStyleLst><a:lnStyleLst>' +
    lines +
    '</a:lnStyleLst>' +
    '<a:effectStyleLst>' +
    '<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3) +
    '</a:effectStyleLst><a:bgFillStyleLst>' +
    scheme.repeat(3) +
    '</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>'
  );
}
function slideText(id, text, x, y, w, h, size, color, bold = false, align = 'l') {
  return (
    '<p:sp><p:nvSpPr><p:cNvPr id="' +
    id +
    '" name="' +
    text +
    '"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>' +
    '<p:spPr><a:xfrm>' +
    transform(x, y, w, h) +
    '</a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/>' +
    noOutline +
    '</p:spPr>' +
    '<p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" bIns="0" rIns="0" anchor="ctr"><a:noAutofit/></a:bodyPr><a:lstStyle/>' +
    '<a:p><a:pPr algn="' +
    align +
    '"/><a:r><a:rPr lang="zh-CN" sz="' +
    size * 100 +
    '" b="' +
    (bold ? 1 : 0) +
    '">' +
    crgb(color) +
    textFace +
    '</a:rPr><a:t>' +
    text +
    '</a:t></a:r></a:p></p:txBody></p:sp>'
  );
}
function presentationSlide(background, body) {
  return (
    '<p:sld' +
    presNS +
    '><p:cSld><p:bg><p:bgPr>' +
    crgb(background) +
    '<a:effectLst/></p:bgPr></p:bg><p:spTree>' +
    groupHeader +
    body +
    '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>'
  );
}
export function visitorDeck(workshopPng) {
  const coverArt =
    '<p:pic><p:nvPicPr><p:cNvPr id="5" name="工坊留影" descr="导出时的像素工坊"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>' +
    '<p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>' +
    '<p:spPr><a:xfrm>' +
    transform(351, 115, 559, (559 * 266) / 480) +
    '</a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>' +
    noOutline +
    '</p:spPr></p:pic>';
  const chart =
    '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="4" name="三年夜游客流"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>' +
    '<p:xfrm>' +
    transform(67, 135, 826, 354) +
    '</p:xfrm><a:graphic><a:graphicData uri="' +
    oxC +
    '"><c:chart xmlns:c="' +
    oxC +
    '" r:id="rId2"/></a:graphicData></a:graphic></p:graphicFrame>';
  const cover = presentationSlide(
    '0C182F',
    slideText(2, '星港夜游', 48, 155, 277, 91, 57, 'FFF0CF', true) +
      slideText(3, '三年客流回顾', 51, 253, 280, 57, 29, '82E3D5') +
      slideText(4, '《智能纪元》模拟数据', 42, 378, 295, 43, 17, 'B7CADC') +
      coverArt
  );
  const trend = presentationSlide(
    'FDF6E7',
    slideText(2, '星港夜游客流逐年增加', 55, 27, 837, 60, 36, '203958', true) +
      slideText(3, '三个模拟年度的到访人次', 57, 87, 830, 40, 20, '4A6584') +
      chart
  );
  const delta = VISITS[2] - VISITS[0];
  const close = presentationSlide(
    '102541',
    slideText(2, 'C 年客流最高', 54, 48, 850, 69, 36, 'F9EDD7', true) +
      slideText(3, '92 人次', 53, 141, 400, 131, 80, 'FFC780', true) +
      slideText(4, '比 A 年多 ' + delta + ' 人次', 55, 281, 412, 62, 29, '8BE2D4') +
      slideText(5, '建议保留夜间讲解场', 482, 160, 438, 60, 31, 'F9EDD7', true) +
      slideText(6, '下轮同时记录入场和候补人次，', 482, 242, 432, 44, 23, 'DCE9F5') +
      slideText(7, '再决定是否加场。', 482, 285, 432, 44, 23, 'DCE9F5') +
      slideText(8, '客流记录　　A 年 45 人次　　B 年 68 人次　　C 年 92 人次', 55, 422, 850, 57, 18, 'A8C4DA')
  );
  const ids = [1, 2, 3].map(n => '<p:sldId id="' + (255 + n) + '" r:id="rId' + (n + 1) + '"/>').join('');
  const common = '<p:cSld><p:spTree>' + groupHeader + '</p:spTree></p:cSld>';
  const master =
    '<p:sldMaster' +
    presNS +
    '>' +
    common +
    '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>' +
    '<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>';
  const layout =
    '<p:sldLayout' +
    presNS +
    ' type="blank" preserve="1">' +
    common +
    '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>';
  const presentation =
    '<p:presentation' +
    presNS +
    '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>' +
    '<p:sldIdLst>' +
    ids +
    '</p:sldIdLst><p:sldSz cx="12192000" cy="6858000" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>';
  const layoutRef = ['slideLayout', '../slideLayouts/slideLayout1.xml'];
  const ppt = (part, kind) => ['ppt/' + part, 'presentationml.' + kind + '+xml'];
  return zipParts({
    '[Content_Types].xml': types([
      ppt('presentation.xml', 'presentation.main'),
      ppt('slideMasters/slideMaster1.xml', 'slideMaster'),
      ppt('slideLayouts/slideLayout1.xml', 'slideLayout'),
      ...[1, 2, 3].map(n => ppt('slides/slide' + n + '.xml', 'slide')),
      ['ppt/theme/theme1.xml', 'theme+xml'],
      ['ppt/media/workshop.png', 'png'],
      ['ppt/charts/chart1.xml', 'drawingml.chart+xml'],
      ['ppt/embeddings/Visits.xlsx', 'spreadsheetml.sheet'],
    ]),
    '_rels/.rels': rels(['officeDocument', 'ppt/presentation.xml']),
    'ppt/presentation.xml': presentation,
    'ppt/_rels/presentation.xml.rels': rels(
      ['slideMaster', 'slideMasters/slideMaster1.xml'],
      ...[1, 2, 3].map(n => ['slide', 'slides/slide' + n + '.xml'])
    ),
    'ppt/theme/theme1.xml': visitorTheme(),
    'ppt/slideMasters/slideMaster1.xml': master,
    'ppt/slideMasters/_rels/slideMaster1.xml.rels': rels(layoutRef, ['theme', '../theme/theme1.xml']),
    'ppt/slideLayouts/slideLayout1.xml': layout,
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels': rels(['slideMaster', '../slideMasters/slideMaster1.xml']),
    'ppt/slides/slide1.xml': cover,
    'ppt/slides/slide2.xml': trend,
    'ppt/slides/slide3.xml': close,
    'ppt/slides/_rels/slide1.xml.rels': rels(layoutRef, ['image', '../media/workshop.png']),
    'ppt/slides/_rels/slide2.xml.rels': rels(layoutRef, ['chart', '../charts/chart1.xml']),
    'ppt/slides/_rels/slide3.xml.rels': rels(layoutRef),
    'ppt/charts/chart1.xml': visitorChart(),
    'ppt/charts/_rels/chart1.xml.rels': rels(['package', '../embeddings/Visits.xlsx']),
    'ppt/embeddings/Visits.xlsx': visitorWorkbook(),
    'ppt/media/workshop.png': workshopPng,
  });
}
