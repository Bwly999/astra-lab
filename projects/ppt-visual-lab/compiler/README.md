# Astra PPT 语义编译器

从一份不含坐标的 JS 或 JSON 输入生成可编辑的 16∶9 中文 PowerPoint。示例讲解一次合成压测评审。常规请求从 5.30 ms 降到 1.18 ms（−77.7%），超大请求从 1.00 ms 升到 1.40 ms（+40%）。**超大请求待复测，暂不合并。**

[示例源码](example.js) · [测试](tests/compiler.test.js) · [联合演示构建说明](../README.md)

运行构建后，Signal 样稿与总览在 `dist/`，Paper 输出在 `dist-paper/`。每个目录包含 `deck.pptx`、`contact.png` 和 `audit.json`。

## 快速运行

在 `compiler` 目录运行。请先按下方说明安装字体、LibreOffice 和运行依赖。

```bash
npm ci
python3 -m pip install -r requirements.txt
npm run build
npm test
node cli.js --input example.js --theme signal --out dist
node cli.js --input dist/intent.json --theme paper --out dist-paper
```

空白环境需要 Node.js 20+、Python 3.10+、可在命令行运行的 LibreOffice Impress、Noto Sans CJK SC、Noto Serif CJK SC、Inter、DejaVu Sans Mono 和 Liberation Serif。通过 `npm install` 和 `python3 -m pip install -r requirements.txt` 安装包依赖。可用环境变量 `SOFFICE` 和 `PYTHON` 指向可执行文件。字体未嵌入，换机器时请安装对应字体。

只生成 PPTX 时，可直接调用下方 Node API 的 `writePptx`，无需 Python 和 LibreOffice。完整 CLI 会执行实渲染和验收。仅加载可信的 JS 文件，外部数据建议用 JSON。

## 最小示例

将以下内容保存为 `my-report.js` 后执行 `node cli.js -i my-report.js -o my-report`。

```js
const { h, Deck, Compare } = require('./index')
module.exports = h(Deck, { title: '延迟评审', source: '示例数据 · 合成压测' },
  h(Compare, {
    title: '常规请求提速，超大请求却变慢',
    unit: 'ms',
    rows: [
      { label: '常规请求', before: 5.30, after: 1.18 },
      { label: '超大请求', before: 1.00, after: 1.40 }
    ],
    verdict: '超大请求待复测，暂不合并'
  })
)
```

`h(type, props, ...children)` 返回 `{ type, props, children }`。也可以直接使用同结构 JSON。每个 Deck 子组件生成一页，支持平铺数组、函数组件和重复组件。Deck 接受 `title`、`source`、可选 `series` 与 `theme`。每页必须提供 `title`，可用 `section` 覆盖页眉。

| 组件 | 语义输入 | 版面与可编辑内容 |
| --- | --- | --- |
| Asset | subtitle、verdict、可选 slot、required、alt | 图文分栏。默认用原生自由曲线绘制装饰性曲面，可替换为一张 PNG |
| Compare | 2–4 个 rows、unit、verdict、可选 groupLabel 和 better | 基线与候选共用比例尺，内嵌工作簿的原生簇状条形图、变化率与结论 |
| KPI | 2–4 个带 weight 的 rows、unit、note、可选 metricLabel 和 better | 加权均值、变化率、按权重分段的矩形和图例 |
| Trend | labels、before、after、unit、note、可选 axisTitle 和 better | 2–12 个等权采样点，原生折线图、工作簿与均值差 |
| Hierarchy | root、label、2–4 个 branches | 原生分支图。每个分支为 [分类, 待验证问题, 观测方法] |
| Flow | 2–5 个 steps、note | 水平流程图，每步为 [动作, 方法]。图标由可编辑几何对象构成 |
| Evidence | 2–5 个 columns、1–6 行 rows、note、可选 emphasis | 原生表格，单元格为字符串。emphasis 从 0 开始计数据行 |
| Decision | reason、2–4 个 actions | 大字决策页和责任清单，每项为 [负责人, 下一步] |

比较行使用 `{ label, before, after, weight? }`。数据必须是非负有限数，分组名不能重复。`better` 默认 `lower`，越高越好的指标可设 `higher`。变化率按 `(after / before - 1) × 100%` 计算，保留至一位小数，零基线显示“不可比”。KPI 权重以百分数输入，总和须为 100。示例中的 98∶2 权重、五段观测、评审条件和角色是演示假设，未代表独立复测结果。封面曲面为装饰图。

## 接入 Blender

先按 [模型生成说明](../blender/README.md) 生成 compute 图。

```bash
node cli.js --input example.js --asset hero=../blender/renders/compute.png --out dist-blender
```

`--asset 名称=文件路径` 可重复传入，路径相对于调用时的工作目录。默认槽名为 `hero`。支持透明 PNG，按原比例居中完整放入画面，原文件字节与 SHA-256 一并验证。默认图像槽可空。指定 `required:true` 后若未传图片，构建会报错。传入未知槽名也会报错。

## 从 Node 调用

```js
const { layout, writePptx, compile } = require('./index')
const intent = require('./example')
async function build() {
  const scene = layout(intent, { theme: 'signal' })
  await writePptx(scene, 'quick.pptx')
  return compile(intent, { theme: 'paper', out: 'report' })
}
build().catch(error => { console.error(error); process.exitCode = 1 })
```

`signal` 使用深蓝、薄荷色、无衬线标题和数字。白底分析页与深色决策页交替出现。`paper` 使用纸色、墨绿、衬线标题、双线页眉，封面、指标、趋势与决策页交换图文位置。版面尺寸为 960 × 540 pt。序列化 Scene 不包含图片二进制，从 JSON 重放时应重新调用 `layout(intent, { assets: { hero: 'path.png' } })`，或通过 `writePptx(scene, file, { images: { [sha256]: buffer } })` 提供原图。

## 结果和检查

- `manifest.json` 记录相对路径、字节数、SHA-256、页面类型、比较事实、资产和原生对象计数。外部程序可以先读 [integration.json](integration.json)。
- `intent.json` 保存输入，`scene.json` 保存布局后的原生对象、单位、数据与文本。入口代码为 [cli.js](cli.js) 和 [index.js](index.js)。
- [布局引擎](lib/scene.js) 测量字宽、调整断行与字号，并检查对象越界、文本之间以及文本与图表、图片、表格之间的相交。背景、连线、叠合图形属于有意叠放，未做任意两图形的相交判定。超过布局容量会明确报出页码和组件，不删减事实。各组件规则见 [layouts.js](lib/layouts.js)。
- [PPTX 输出](lib/pptx.js) 写入 `deck.pptx`。LibreOffice 读取这个 PPTX 导出 `deck.pdf`。[审计脚本](lib/audit.py) 由同一 PDF 生成 `preview/01.png` 等 1600 × 900 预览与 `contact.png` 总览。
- `audit.json` 逐页核对原生文本、表格、形状数量、图表缓存与内嵌 XLSX、图片字节、PDF 文本和页面边界。对比页还测量实际渲染的柱长。发现渲染文字缺失或越界时，收紧排版可用宽度后重试，最多三轮，仍不通过则终止。检查通过后才写出结果清单。重复使用输出目录时，请以清单中的页面为准。
- `npm test` 调用真实 CLI，验证两种主题、输入约束、溢出、零基线、图表数据、合成案例、原生 OOXML 和 PNG 替换。测试源码见 [compiler.test.js](tests/compiler.test.js)。

**验证边界**　当前环境没有 Microsoft PowerPoint 桌面端。预览对应 LibreOffice 的实际排版。不同版本和字体替换可能改变字距、行高或图表样式。图表在 PowerPoint 中可以编辑数据，外置百分比、解读与结论是独立文本，手动改表后须同步修改。推荐在输入里改数并重新编译，文字性的判断仍需由作者确认。
