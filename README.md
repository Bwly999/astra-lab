# astra-lab

五个可在本地运行的实验，涵盖调度优化、代码分析、区间推理和演示设计。每个项目都提供源码、示例、测试与复现说明。

Five local experiments in scheduling, code analysis, interval reasoning and presentation design. Each project includes source, examples, tests and reproduction notes.

**[下载源码 ZIP](https://github.com/Bwly999/astra-lab/archive/refs/heads/main.zip) · [English guide](#english-guide)**

## 从一个问题开始

解压仓库，用现代浏览器打开下表中的 HTML 文件。GitHub 文件页展示源码，单文件示例也可以点击 **Download raw file** 下载。Visual DNA 需要保留相邻的源码与素材目录。

| 项目 | 可以试什么 | 本地入口 |
| --- | --- | --- |
| [Algorithm Evolution](projects/algorithm-evolution/README.zh-CN.md) | 找到进化策略输给基线的队列，逐步回放插入操作，把失败样例从 18 个任务缩到 7 个。 | [调度实验室](projects/algorithm-evolution/index.html) |
| [Codebase Atlas](projects/codebase-atlas/README.zh-CN.md) | 追踪 `shared/units.ts` 的影响范围。两个版本都影响 4 个文件，具体是哪些文件变了？ | [Tidepool 依赖图](projects/codebase-atlas/examples/tidepool.atlas.html) |
| [RIFT 反转尺](projects/rift/) | 在“提前预取”中调整允许缺席的工况数，观察为什么一个宽区间不能同时支撑正负两个结论。 | [离线实验室](projects/rift/dist/RIFT.html) |
| [PPT Visual Lab](projects/ppt-visual-lab/) | 用相同的合成数据盲选 20 款设计，再将选定的配色与主题带入六页可编辑演示稿。 | [设计竞技场](projects/ppt-visual-lab/arena/index.html) |
| [Visual DNA](projects/visual-dna/README.zh-CN.md) | 从原创海报测量配色与留白，替换文案，比较 12 套风格和 6 种构图的适配效果。 | [设计工作台](projects/visual-dna/index.html) |

## 结果与边界

- **调度优化**　[112 条合成测试队列](projects/algorithm-evolution/docs/findings.md)上，进化策略平均归一化延迟为 3.0959%，比单遍 ATC 低 6.54%（相对值）。等预算随机搜索为 3.0851%，固定三轮插入优化的 ATC 为 3.0872%，两者都更优。
- **代码分析**　[示例图](projects/codebase-atlas/examples/tidepool.atlas.json)解析了 22 个文件和 29 条本地依赖。影响路径只沿已解析的导入关系计算，推测的函数调用单独显示。
- **区间推理**　[11,413 次查询](projects/rift/results/core.json)和 [7,651 个复测分支](projects/rift/results/branch.json)与独立计算一致。图形解码由程序完成，尚未验证人的理解准确率和阅读速度。
- **演示设计**　[竞技场检查](projects/ppt-visual-lab/arena/proof/checks.json)覆盖 20 款设计和 8 种视口。三个 [Blender 场景](projects/ppt-visual-lab/blender/)可从脚本生成。六页 PPTX 有原生图表与表格，版式经 LibreOffice 检查，未在 Microsoft PowerPoint 实机验证。
- **风格迁移**　[360 组排版压力测试和 288 组浏览器渲染检查](projects/visual-dna/docs/evaluation.md)使用受控样例。PPTX 导出保留可编辑文本框，图形合并为一张 PNG。

## English guide

[Download the ZIP](https://github.com/Bwly999/astra-lab/archive/refs/heads/main.zip), extract it and open the linked HTML files locally. Keep the Visual DNA project directory together. The other four HTML demos are self-contained. Each project has its own build environment.

| Project | Implementation and evidence | Scope |
| --- | --- | --- |
| [Algorithm Evolution](projects/algorithm-evolution/) | A bounded policy interpreter, genetic search and counterexample reduction. [Replay the experiment](projects/algorithm-evolution/docs/findings.md) on 112 synthetic queues. | The evolved policy beat single-pass ATC by 6.54% on mean normalized delay. Matched random search and ATC with three sweeps both did better. |
| [Codebase Atlas](projects/codebase-atlas/) | Python AST and Tree-sitter extract imports. Explore 22 files and 29 local dependencies in the [offline map](projects/codebase-atlas/examples/tidepool.atlas.html). | Reachability is limited to indexed imports. Inferred calls are marked separately. |
| [RIFT](projects/rift/) | Check signed effects under interval uncertainty and group deletion. Independent checks agreed on 11,413 queries and 7,651 retest branches. | Human comprehension and reading time remain untested. |
| [PPT Visual Lab](projects/ppt-visual-lab/) | [A slide compiler](projects/ppt-visual-lab/compiler/), [three Blender models](projects/ppt-visual-lab/blender/) and [20 designs](projects/ppt-visual-lab/arena/). The selected palette and theme carry into the six-slide deck. | The case is synthetic. Rendering was checked in LibreOffice. Desktop PowerPoint remains untested. |
| [Visual DNA](projects/visual-dna/) | Extract a style recipe and reflow content. [Evaluation](projects/visual-dna/docs/evaluation.md) covers 360 stress cases and 288 rendered combinations. | The PowerPoint export uses editable text and one raster graphics layer. |

## 本地验证 · Reproduce locally

在仓库根目录运行。以下快速检查使用 Node.js 20+ 和 Python 3.10+，无需安装项目依赖。完整扫描、渲染和浏览器测试所需的依赖见各项目说明。

Run from the repository root with Node.js 20+ and Python 3.10+. These quick checks require no additional packages. See the project guides for the full scanner, browser and rendering suites.

```sh
(cd projects/algorithm-evolution && npm test && npm run check:evidence)
(cd projects/codebase-atlas && node --test tests/graph.test.cjs)
(cd projects/rift && npm test && npm run study && npm run build && node scripts/verify.js)
(cd projects/ppt-visual-lab && python3 arena/build.py)
(cd projects/visual-dna && npm test)
```

[Atlas scanner setup](projects/codebase-atlas/README.md#generate-an-atlas) · [RIFT 复现](projects/rift/research/reproduce.md) · [PPT 完整构建](projects/ppt-visual-lab/README.md) · [Visual DNA browser tests](projects/visual-dna/README.md#verify-and-reproduce)

## 许可与来源 · Licenses and sources

原创代码和合成示例使用 [MIT 许可](LICENSE)，各目录保留原有版权声明。第三方字体与公开数据沿用各自条款。

Original code and synthetic examples use the [MIT License](LICENSE). Preserve each project's notices. The [arena font subsets](projects/ppt-visual-lab/arena/src/OFL.txt) and [Inter](projects/visual-dna/assets/OFL.txt) use the SIL Open Font License. RIFT includes a small [NASA GISTEMP v4 data extract](projects/rift/research/transfer.md) with separate attribution.
