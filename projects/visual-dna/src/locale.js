/* Only application controls are localized. Drafts, code, type declarations and
   the artwork itself stay untouched when the interface language changes. */
(function (V) {
  'use strict';
  const zh = {
    'Design workbench': '设计工作台',
    'Local only': '仅在本地处理',
    'Files stay in this tab': '文件仅保留在当前标签页',
    'How it works': '使用说明',
    Undo: '撤销',
    Redo: '重做',
    'Undo (Ctrl or ⌘ Z)': '撤销 (Ctrl / ⌘ Z)',
    'Redo (Ctrl or ⌘ Shift Z)': '重做 (Ctrl / ⌘ Shift Z)',
    Export: '导出',
    'Export composition': '导出当前作品',
    'Editable vector': '可编辑矢量图',
    'High resolution': '高分辨率',
    'Standalone page': '独立页面',
    'Editable text · PNG art': '可编辑文字 · PNG 图层',
    'React component': 'React 组件',
    'Reusable style only': '仅含样式参数',
    References: '参考素材',
    'Supported files': '支持的文件',
    'Add references': '添加参考素材',
    'Images, SVG or PPTX': '图片、SVG 或 PPTX',
    'Style library': '风格库',
    'Canvas view': '画布视图',
    Preview: '预览',
    Reference: '参考图',
    Compare: '对比',
    'Canvas size': '画布尺寸',
    Mobile: '手机',
    'Show guides': '显示辅助线',
    'Show guides (G)': '显示辅助线 (G)',
    'Focus canvas': '专注模式',
    'Focus canvas (F)': '专注模式 (F)',
    'Preview area': '预览区域',
    Composition: '新作品',
    'Zoom out': '缩小',
    'Zoom in': '放大',
    'Fit to canvas': '适应画布',
    Fit: '适应',
    Content: '内容',
    'Example content': '示例内容',
    Exhibition: '展览',
    Research: '研究',
    Workshop: '工作坊',
    Bilingual: '中英双语',
    Custom: '自定义',
    'All fields': '全部字段',
    Title: '标题',
    Summary: '摘要',
    'Design DNA': '设计 DNA',
    'Reset style': '还原样式',
    Adjust: '调整',
    Analysis: '分析',
    Code: '代码',
    'Inspect source': '查看源码',
    'React JSX': 'React JSX',
    'SVG markup': 'SVG 源码',
    Copy: '复制',
    'Expand code': '展开代码',
    'Collapse code': '收起代码',
    'Load JSON': '导入 JSON',
    'Apply DNA': '应用 DNA',
    Styles: '风格',
    Canvas: '画布',
    Design: '设计',
    'Edit content': '编辑内容',
    'Cancel edits': '取消编辑',
    Cancel: '取消',
    'Update preview': '更新预览',
    'Color palette': '配色',
    Paper: '底色',
    Ink: '文字',
    Accent: '强调色',
    Detail: '辅助色',
    'Paper color': '底色',
    'Ink color': '文字颜色',
    'Accent color': '强调色',
    'Detail color': '辅助色',
    Layout: '布局',
    'Outer margin': '外边距',
    Gap: '间距',
    Alignment: '对齐方式',
    'Align left': '左对齐',
    'Align center': '居中对齐',
    'Align right': '右对齐',
    Typography: '排版',
    Typeface: '字体类别',
    Weight: '字重',
    Regular: '常规',
    Bold: '粗体',
    'Title scale': '标题缩放',
    'Line height': '行高',
    Artwork: '图形',
    'Geometric motif': '几何图案',
    Density: '密度',
    Scale: '缩放',
    Rotation: '旋转',
    Split: '分栏',
    Stack: '堆叠',
    Centered: '居中',
    Columns: '多栏',
    Modular: '模块',
    'Side rail': '侧栏',
    'Sans serif': '无衬线',
    Serif: '衬线体',
    Monospace: '等宽体',
    Humanist: '人文无衬线',
    Coil: '螺旋',
    'Folding fan': '折扇',
    Petals: '花瓣',
    Contours: '等高线',
    'Building blocks': '积木',
    Sunburst: '光芒',
    Ribbon: '丝带',
    Weave: '编织',
    Lenses: '透镜',
    Staircase: '阶梯',
    Tides: '潮汐',
    Orbit: '轨道',
    'Apply combined DNA': '应用组合 DNA',
    'Apply imported DNA': '应用导入的 DNA',
    'Remove imported references': '移除导入的参考素材',
    Measured: '实测',
    Inferred: '推断',
    Declared: '源文件声明',
    Unknown: '未知',
    'Style suggestion': '样式建议',
    Structure: '结构',
    'Title family': '建议标题字体',
    Motif: '图案',
    'Apply this suggestion': '应用此建议',
    'Space & balance': '空间与平衡',
    Whitespace: '留白',
    'Left / right': '左 / 右',
    'Top / bottom': '上 / 下',
    'Center of mass': '视觉重心',
    Regions: '区域数量',
    'Edge density': '边缘密度',
    'Match whitespace': '匹配留白',
    'Spacing & repeated patterns': '对齐、间隔与重复图案',
    'Inspect reference guides': '查看参考图辅助线',
    'Visual weight': '视觉权重',
    'Weight in each quadrant': '各象限的权重',
    'Type hierarchy': '文字层级',
    'Text runs': '文本片段',
    'Display baseline step': '标题基线间距',
    'Largest / smallest': '最大 / 最小字号',
    'Sampled colors': '采样颜色',
    'Color roles': '色彩角色',
    'Save analysis JSON': '保存分析 JSON',
    left: '靠左',
    right: '靠右',
    center: '居中',
    Header: '页眉',
    Edition: '期次',
    'Apply imported style': '应用导入样式',
    'Close guide': '关闭说明',
    Guides: '辅助线',
    Focus: '专注',
    Exit: '退出',
    'How Visual DNA works': 'Visual DNA 使用说明',
    '1. Choose a visual starting point': '1. 选择参考样式',
    'Pick a curated style, or add up to six references you own or have permission to use. Each library style has an independent reference plate. Preview and Reference show different content.':
      '可以选用内置风格，或添加最多六份自有或获准使用的参考素材。每种内置风格都有独立参考图。预览展示用新内容生成的作品。',
    'Use still PNG, JPEG or WebP up to 24 MP, simple SVG up to 2 MB, or PPTX up to 16 MB. Slide support covers basic shapes and positioned text. Export complex pages as images for more faithful measurements.':
      '支持不超过 2400 万像素的 PNG、JPEG、WebP 静态图，2 MB 以内的简单 SVG，以及 16 MB 以内的 PPTX。幻灯片仅解析基础形状和有位置的文字。复杂页面建议先导出为图片。',
    '2. Inspect the evidence': '2. 查看分析依据',
    'Analysis separates pixel measurements and declared type from proposed color roles, layout and type choices. Raster images provide no font data. Multiple references use median spacing, majority choices and a single representative palette.':
      '分析区会区分像素实测值、文件声明的字体和推断的配色与布局。位图无法确认字体。多份素材按间距中位数和多数选择组合，并保留一套代表性配色。',
    '3. Recompose and export': '3. 重新排版与导出',
    'Change the words in Content. Adjust the geometry or edit DNA JSON in Code. If words need more space, the page can grow. The exported text color is corrected when contrast falls below 4.5:1.':
      '在“内容”中替换文案，在“调整”中修改参数，也可直接编辑 JSON。空间不足时画布会增高，以保留完整内容。当对比度低于 4.5:1 时，输出会修正文字颜色。',
    'Save a JSON recipe for reuse. The recipe excludes reference imagery and draft content. SVG, JSX, HTML, PNG and PowerPoint contain your new composition.':
      '可保存 JSON 以复用样式，其中不含参考图片或草稿文字。SVG、JSX、HTML、PNG 和 PowerPoint 导出新作品。',
    'Files stay in this tab. Reloading clears imports and edits. Save your exports first.':
      '所有文件都在本地处理。刷新页面会清空导入素材和编辑内容，请先导出保存。',
    'The values below describe this reference. The active style can be edited independently.':
      '以下数值来自当前参考素材，可独立调整生成样式。',
    'Try several artwork scales with your current words and style.': '用当前内容和样式尝试多种图形尺寸。',
    'Largest shares of contrast weight, with top-left positions. This estimates visual balance. It does not measure attention.':
      '对比权重最高的区域及其左上角位置。此处估算画面平衡，不能代表真实注视行为。',
    'No declared typeface. The output font is a suggestion.': '未声明字体。输出字体仅为建议。',
    'No declared text sizes or family data available. Font recognition is off. The output uses a suggested typeface.':
      '没有已声明的字号或字体数据。位图不进行字体识别，输出使用建议的字体。',
    'Declared sizes and font stacks. Local substitutions can change rendering.':
      '字号和字体来自文件声明。本地字体替换可能影响显示效果。',
    'Mixed edges make the background estimate uncertain.': '边缘颜色复杂，背景估计可能不准。',
    'No foreground above the mask threshold. Geometry uses defaults.': '阈值以上没有前景，将使用默认几何参数。',
    'Dense foreground. Column and margin estimates may be unstable.': '前景较密集，分栏和边距估计可能不稳定。',
    'Simplified slide preview. Masters, cropping, charts, effects and text wrapping may differ.':
      '幻灯片为简化预览，母版、裁剪、图表、效果和文字换行可能与原文件不同。',
    'Unsupported elements or styles were omitted. Measurements refer to the simplified preview.':
      '已略过不支持的元素或样式，测量以简化预览为准。',
    'Edit the recipe and apply it to your content.': '修改样式并应用到当前内容。',
    'Discard JSON edits': '放弃 JSON 修改',
    'Unapplied JSON. Apply these edits or discard them to see the current style.':
      'JSON 修改尚未应用。可应用或放弃修改以查看当前样式。',
    'Generated from the current composition. Copy or download via Export.':
      '由当前作品生成，可直接复制或通过“导出”下载。',
    'Applied. Future exports use this recipe.': '已应用，后续导出将使用此样式。',
    'Copied to clipboard.': '已复制到剪贴板。',
    'Source selected. Use your system copy command.': '源码已选中，请使用系统复制快捷键。',
    'Add a title to compose a layout.': '请输入标题后再生成。',
    'Reflowed to keep all text.': '已自动增高画布以保留全部文字。',
    'Style reset. Content preserved.': '已还原样式并保留内容。',
    'DNA applied.': '已应用 DNA。',
    'Local references removed.': '已移除本地素材。',
    'Suggestion applied. Reset restores the original style.': '已应用建议，点击还原可恢复初始样式。',
    'Local set': '本地素材',
    'Measuring…': '测量中…',
    'Measuring reference…': '正在分析参考素材…',
    'border vote': '边缘采样',
    'declared text fill': '声明的文字填色',
    'ink fallback': '沿用文字色',
    'sample contrast': '采样对比度',
    'sample chroma': '采样色度',
    'generated tint': '生成的浅色',
    'contrast fallback': '对比度修正',
  };

  const reasons = {
    'Default two-part composition': '默认双分区布局',
    'Periodic vertical edges across a wide band': '大范围内出现周期性垂直边缘',
    'Centered display text': '大号文字居中',
    'Central component and balanced mass': '主要区域居中，左右权重接近',
    'Repeated shapes across the horizontal axis': '沿水平方向出现重复图形',
    'A wide horizontal separation across the central band': '画面中央有宽阔的水平分隔',
    'Several vertical clearances in the central band': '画面中央有多条纵向间隔',
    'Display text begins late in the frame': '大号文字起始位置偏右',
    'Horizontal whitespace divides the frame': '横向留白形成分区',
    'Contrast mass lies on the left': '视觉重心偏左',
    'A central vertical clearance': '中央有纵向留白',
  };
  for (const [en, cn] of Object.entries(reasons))
    zh[en + '. Geometry is newly generated.'] = cn + '。图形由程序独立生成。';
  for (let i = 1; i <= 6; i++) {
    zh['Fact ' + i + ' · label'] = '信息 ' + i + ' · 标签';
    zh['Fact ' + i + ' · value'] = '信息 ' + i + ' · 内容';
    zh['Local reference ' + i] = '本地参考图 ' + i;
    zh['Inspect reference ' + i] = '查看参考图 ' + i;
  }
  const original = new WeakMap();
  let chinese = /^zh\b/i.test(navigator.language);
  function t(message) {
    if (!chinese) return message;
    if (Object.hasOwn(zh, message)) return zh[message];
    return message
      .replace(/^(.+) plate$/, '$1 参考图')
      .replace(/^(.+) export prepared\.$/, '$1 已准备下载。')
      .replace(/^Text adjusted to (#[A-Fa-f0-9]{6}) for contrast\.$/, '为保证对比度，文字颜色已调整为 $1。')
      .replace(
        /^Estimated ink to paper contrast is ([\d.]+):1 before export corrections\.$/,
        '修正前预计文字与底色的对比度为 $1:1。'
      )
      .replace(
        /^Measured on ([\d ×]+) pixels\. Whitespace is the share within 30 RGB units of (#[A-Fa-f0-9]{6}), the estimated background\.$/,
        '以 $1 像素采样。留白指与估计底色 $2 的 RGB 距离不超过 30 的像素占比。'
      )
      .replace(/^Measured (\d+) references?\.?.*$/, '已测量 $1 份素材并应用样式。')
      .replace(
        /^Target ([\d.]+)%\. Preview (.+) at ([\d.]+)% artwork scale\.$/,
        '目标 $1%。预览 $2，图形缩放为 $3%。'
      )
      .replace(/^Region (\d+) · /, '区域 $1 · ')
      .replace(/^Local set · /, '本地素材 · ')
      .replace(
        /^Combined recipe uses the palette of reference (\d+)\. (\d+) of (\d+) suggest (.+)\. Median whitespace is ([\d.]+)%\.$/,
        (_, a, b, c, d, e) =>
          '组合样式采用第 ' +
          a +
          ' 份素材的配色。' +
          c +
          ' 份素材中有 ' +
          b +
          ' 份建议使用“' +
          t(d) +
          '”。留白中位数为 ' +
          e +
          '%。'
      );
  }
  function restoreAndTranslate(node, value, key) {
    const record = original.get(node) || {};
    const previous = record[key];
    const english = previous?.last === value ? previous.english : value;
    const next = english.replace(/\S(?:[\s\S]*\S)?/, (s) => t(s));
    record[key] = { english, last: next };
    original.set(node, record);
    return next;
  }
  function localize(root) {
    if (root.nodeType === Node.TEXT_NODE) {
      const next = restoreAndTranslate(root, root.nodeValue, 'text');
      if (next !== root.nodeValue) root.nodeValue = next;
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE || root.matches('textarea,script,style,svg,pre,#viewport,#toggle-ui'))
      return;
    for (const attr of ['title', 'aria-label']) {
      if (root.hasAttribute(attr)) root.setAttribute(attr, restoreAndTranslate(root, root.getAttribute(attr), attr));
    }
    for (const child of root.childNodes) localize(child);
  }
  function setLanguage(toggle = false) {
    if (toggle) chinese = !chinese;
    document.documentElement.lang = chinese ? 'zh-CN' : 'en';
    document.title = 'Visual DNA — ' + t('Design workbench');
    const button = document.getElementById('toggle-ui');
    button.textContent = chinese ? 'EN' : '中文';
    button.title = chinese ? 'Switch to English' : '切换到中文';
    button.setAttribute('aria-label', button.title);
    localize(document.body);
  }
  Object.assign(V, { localize, setLanguage, t });
})((globalThis.VisualDNA ||= {}));
