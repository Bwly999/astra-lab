'use strict'
const PptxGenJS = require('pptxgenjs')
const JSZip = require('jszip')
const { writeFile } = require('node:fs/promises')
const { mix } = require('./scene')
const pt = n => n / 72

function chart(deck, slide, page, n, box) {
  const t = page.theme
  const bar = n.chartType === 'bar'
  const options = {
    ...box, showTitle: false, showLegend: false, showValue: false, showCatName: false,
    showBorder: false, showCatAxisTitle: false, showValAxisTitle: false, showMarker: !bar,
    chartColors: [...n.colors], showLine: true, showShadow: false,
    catAxisLabelFontFace: t.body, valAxisLabelFontFace: t.body,
    catAxisLabelFontSize: 11, valAxisLabelFontSize: 11, catAxisLabelColor: t.muted,
    valAxisLabelColor: t.muted, valAxisLabelFormatCode: '0.0#',
    catAxisLineShow: false, valAxisLineShow: false, catAxisMajorTickMark: 'none',
    valAxisMajorTickMark: 'none', catAxisMinorTickMark: 'none', valAxisMinorTickMark: 'none',
    catGridLine: { style: 'none' }, valGridLine: bar ? {style:'none'} : { color:t.rule, size:0.7 },
    valAxisMinVal: n.min, valAxisMaxVal: n.max, showSerName: false,
    chartArea: {fill:{color:t.bg}}, plotArea: {fill:{color:t.bg}},
    ...(bar ? {
      catAxisOrientation: 'maxMin', catAxisHidden: true, valAxisHidden: true,
      valAxisLabelPos: 'none', catAxisLabelPos: 'none', barDir:'bar', barGrouping:'clustered',
      barGapWidthPct: 285, barOverlapPct: -22, layout: {x:0,y:0,w:1,h:1}
    } : {
      valAxisMajorUnit: n.major, lineDataSymbol: 'circle', lineDataSymbolSize: 8,
      lineDataSymbolLineSize: 1.1, lineDataSymbolLineColor: t.bg, lineSize: 2.75,
      lineSmooth: false, catAxisLabelPos: 'low', valAxisLabelPos: 'low'
    })
  }
  const data = n.series.map(r => ({name:r.name, labels:[...n.labels], values:[...r.values]}))
  slide.addChart(bar ? deck.ChartType.bar : deck.ChartType.line, data, options)
}

function table(slide, page, n, box) {
  const t = page.theme
  const data = n.cells.map((row, i) => row.map(({ text, size, bold }, j) => {
    const mark = i > 0 && i === n.emphasis + 1
    const bg = !i ? t.dark : mark ? mix(t.bg, t.hot, 0.135) : t.bg
    const color = !i ? t.bg : mark && (j === 0 || j === row.length-1) ? t.alert : t.ink
    const hair = {type:'solid', pt:0.7, color:t.rule}, none = {type:'none', pt:0, color:bg}
    return { text, options: {
      align:'left', valign:'middle', bold, fill:{color:bg}, color, fontSize:size,
      margin:[0, 0.16, 0, 0.16], border:[none, none, hair, none], fontFace:t.body
    } }
  }))
  slide.addTable(data, { ...box, autoPage:false, rowH:n.heights.map(pt), colW:n.widths.map(pt),
    margin:0, fontFace:t.body, align:'left', lang:'zh-CN', valign:'middle', paraSpaceAfter:0,
    paraSpaceBefore:0, verbose:false })
}

// PptxGenJS 4.0.1 uses value || '' for a category chart's XLSX values.
// Patch only empty numeric cells whose source is exactly zero. Native audit reads both copies.
async function finishWorkbooks(deck, scene, fileName) {
  const bytes = await deck.write({outputType:'nodebuffer', compression:true})
  const pkg = await JSZip.loadAsync(bytes)
  const charts = scene.slides.flatMap(p => p.nodes.filter(n => n.kind === 'chart'))
  for (const [i, node] of charts.entries()) {
    const part = 'ppt/embeddings/Microsoft_Excel_Worksheet' + (i+1) + '.xlsx'
    const book = await JSZip.loadAsync(await pkg.file(part).async('nodebuffer'))
    const sheetPath = 'xl/worksheets/sheet1.xml'
    let sheet = await book.file(sheetPath).async('string')
    node.series.forEach((series, col) => series.values.forEach((v, row) => {
      if (v !== 0) return
      const ref = String.fromCharCode(66 + col) + (row + 2)
      const cell = '<c r="' + ref + '"><v>'
      sheet = sheet.replace(cell + '</v>', cell + '0</v>')
    }))
    book.file(sheetPath, sheet)
    // Define the default cell style for workbook readers which require a Normal XF.
    const styles = await book.file('xl/styles.xml').async('string')
    if (!styles.includes('<cellXfs')) {
      const xf = '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"'
      const defaults = '<cellStyleXfs count="1">' + xf + '/></cellStyleXfs>' +
        '<cellXfs count="1">' + xf + ' xfId="0"/></cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
      book.file('xl/styles.xml', styles.replace('</borders>', '</borders>' + defaults))
    }
    pkg.file(part, await book.generateAsync({type:'nodebuffer', compression:'DEFLATE'}))
  }
  await writeFile(fileName, await pkg.generateAsync({type:'nodebuffer', compression:'DEFLATE'}))
}

async function writePptx(scene, fileName, options = {}) {
  const deck = new PptxGenJS()
  deck.layout = 'LAYOUT_WIDE'
  deck.author = 'Astra PPT Lab'
  deck.title = scene.meta.title
  deck.subject = scene.meta.source
  deck.company = 'Astra PPT Lab'
  const face = scene.slides[0].theme.body
  deck.theme = { headFontFace: face, bodyFontFace: face, lang:'zh-CN' }
  for (const page of scene.slides) {
    const slide = deck.addSlide()
    slide.background = {color:page.background}
    for (const n of page.nodes) {
      const box = {x:pt(n.x), y:pt(n.y), w:pt(n.w), h:pt(n.h), objectName:n.name}
      if (n.kind === 'text') {
        slide.addText(n.value, {
          ...box, margin:0, valign:'middle', align:n.align, wrap:false, isTextBox:true,
          fontFace:n.face, fontSize:n.size, color:n.color, bold:n.bold, lang:'zh-CN',
          paraSpaceAfter:0, paraSpaceBefore:0, charSpacing:0, breakLine:false, transparency:0
        })
      } else if (n.kind === 'chart') chart(deck, slide, page, n, box)
      else if (n.kind === 'table') table(slide, page, n, box)
      else if (n.kind === 'image') {
        const bytes = n.bytes || (options.images && options.images[n.sha256])
        if (!bytes) throw Error('Missing image bytes for ' + n.slot)
        slide.addImage({ ...box, data:'data:image/png;base64,' + bytes.toString('base64'), altText:n.alt })
      } else {
        const style = {
          ...box, fill:n.fill ? {color:n.fill} : undefined,
          line:n.stroke ? {color:n.stroke, width:n.sw, beginArrowType:undefined, endArrowType:undefined} :
            {transparency:100, width:0}
        }
        if (n.kind === 'path') {
          const points = n.pts.map(([x,y]) => ({x:pt(x),y:pt(y)}))
          if (n.close) points.push({close:true})
          slide.addShape(deck.ShapeType.custGeom, {...style, points})
        } else slide.addShape(deck.ShapeType[n.kind], style)
      }
    }
  }
  await finishWorkbooks(deck, scene, fileName)
}

module.exports = {writePptx}
