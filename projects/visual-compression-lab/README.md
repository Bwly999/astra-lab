# Fold · 视觉压缩实验室

**让模型写数据关系、构图和例外，交给编译器生成可编辑图元。** 这是一个可离线运行的语言实验。它实现了两种等价的表面语法、布局器、图表与图解、平移模式搜索，以及 SVG 和原生 PPTX 两个后端。

[English overview](docs/english.md) · [研究报告](REPORT.md) · [16 页图文 PDF](docs/Fold-Research.pdf) · [语言参考](docs/language.md) · [评测协议](research/PROTOCOL.md) · [许可与来源](NOTICE.md)

| 组合与证据 | 自定义示意图 |
|---|---|
| [![三个联动视图](examples/svg/H12.svg)](examples/source/H12.fold) | [![地层剖面](examples/svg/D14.svg)](examples/source/D14.fold) |
| [![遗漏样本的折线](examples/svg/H03.svg)](examples/source/H03.fold) | [![中文数据简报](examples/svg/D16.svg)](examples/source/D16.fold) |

## 三分钟试验

1. 下载 [lab.html](lab.html)，保存后用现代浏览器打开。全部样例、编译器和 PPTX 导出已内嵌。页面没有远程依赖，支持中英文。仓库里的 HTML 源码预览不会执行应用。
2. 在 D01 的「数据」中把 Old Quay 的 18 改成 22。条形、数值和最大最小差一起更新。点击图元定位源行，切换 `<Tags>` 检查等价写法。
3. 选择 H06 的「应用改动」查看跨层连线如何改走节点顶边。切换到 R03 查看编织图案的平移复用。
4. 打开「实验数据」，把「仅输出」切换到「每次附指南」，再试试模板和 Graphviz。表格只读固定样本。工作台的实时数字按字符和 UTF-8 字节统计，修改仅在当前会话保留。
5. 切换到「多页简报」，把最前面的 `repeat 6` 改为 `repeat 4`，封面和结尾会同时改变。用「提取组件」比较内联稿和程序自动找出的共享结构。

**研究本身也能用这门语言表达。** [10 页中文研究简报](examples/research.pptx) 来自一份 [可编辑的 .book](examples/research.book)，另有 [PDF 阅读版](examples/research.pdf)。把共享组件全部展开要 2,215 个估算 token。按字节提取后是 2,205，按 token 提取后是 2,174。在 16 页同构测试中，自动提取节省了 41.5%，在 12 页异构留出集中没有收益。[组件实验](research/COMPONENTS.md) · [逐稿结果](results/subgroups.json)

直接下载 [31 页原生样例](examples/gallery.pptx) 或 [9 页修改稿](examples/revisions.pptx)。图表是成组的 PowerPoint 文本框与矢量形状，可进入组内逐项编辑。没有 Excel 工作簿、SmartArt 或自动重算。更新数据并重排时，请重新编译源文件。

三份 PPTX 的 127 个 XML 部件通过了 [ECMA-376 结构检查](results/schema.json)。另用独立工具改写了站名、移动并重绘多边形，见 [改稿验证](results/native-edit.json)。跨软件渲染使用 LibreOffice，未测试桌面版 Microsoft PowerPoint。

## 结果速读

同一批 12 个留出样本，解码后图元的顺序、几何、文字、样式及 SVG 串均相同。表中的长度是 `js-tiktoken` 对 `o200k_base` 的估算。计数针对程序和记录的说明文字，无法反映模型内部思考、首稿成功率或人类审美偏好。

| 表达 | 仅输出 | 加共同任务输入 | 每次再附指南 |
|---|---:|---:|---:|
| 逐图元坐标与样式 JSON | 28,779 | 31,261 | 32,305 |
| 调色板与紧凑元组 | 16,484 | 18,966 | 20,226 |
| 自动推断的重复模式 | 10,576 | 13,058 | 14,810 |
| 同一语义树的标签形式 | 2,330 | 4,812 | 8,484 |
| Fold 缩进形式 | **1,769** | **4,251** | **8,331** |
| Fold 绑定输入里的表格 | 1,081 | 3,563 | 7,835 |

相对自动推断的重复模式，5.98 倍的输出长度比在每次附指南时降到 1.78 倍。已有语义标签方案时，单改标点能得到的收益小得多。预装 Mustache 模板命中 7/12 页，命中的每页输出都比通用 Fold 更短。在三个先画坐标的反向任务上，Fold 的合成器只赢了一次。

留出题型事先公开，数值、拓扑和文案组合在实现冻结后抽取。首轮通过 11/12，一个检查器把「右侧放折线图」误读成「右侧放大数字」。修正检查器后原图不变，12/12 通过。保留 [首轮结果](results/first.json)、[更正结果](results/corrected.json)、[逐项记录](results/runs.json) 与 [完整输入输出](results/evidence.json)。

## 复制即可运行

将以下内容存为 `wait.fold`。

```text
@a 老码头 18 | 山口 14 | 市集 8 | 果园 4
page linen 早高峰 老码头的等候时间最长 模拟数据
  row 8:5 gap=54
    plot bar @a unit=分钟 hot={a.imax.2} caption=各站等候时间
    panel deep
      stat {a.span.2}分钟 最长与最短之差 建议先在{a.argmax.2}增加班次。
```

运行时只需要 Node.js 22 或更新版本。以下命令从本项目目录执行。

```sh
node bin/fold.mjs wait.fold -o wait.pptx --strict
node bin/fold.mjs examples/first.tags -o preview.svg
node bin/fold.mjs examples/research.book -o briefing.pptx --strict
node bin/factor.mjs examples/research.book -o shorter.book bytes
node bin/fold.mjs examples/bound.fold --data examples/tables.json -o bound.pptx
node bin/fold.mjs examples/source/H03.fold examples/source/H12.fold -o pair.pptx
node bin/fold.mjs examples/source/D01.fold -o trace.json
node --test test/*.test.mjs
```

```js
import { writeFileSync } from 'node:fs'
import { compile, svg, pptx } from './src/index.mjs'

const scene = compile('page press LAB Queues Simulation\n  plot bar @q', {
  q: [['Quay', 18], ['Market', 8]],
})
if (scene.issues.length) throw Error(JSON.stringify(scene.issues))
writeFileSync('queue.svg', svg(scene))
writeFileSync('queue.pptx', pptx([scene]))
```

## 复现

构建工作台和示例无需安装第三方包。复现实验用本地开发依赖、Graphviz 的 `dot` 和标准 `patch` 工具。Office 交叉核验另有可选依赖，详见 [操作说明](docs/reproduction.md)。

```sh
node tools/build.mjs
npm ci --ignore-scripts
npm test
npm run verify
npm run replay
npm run pilot
npm run bench
npm run edits
npm run antv
npm run stress
npm run sensitivity
npm run components
```

项目采用 [MIT](LICENSE) 许可。基准数据和画面均为原创合成示例，中文研究简报引用了本项目的实测结果。工具不会上传文件或调用付费模型。
