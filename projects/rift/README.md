# RIFT 反转尺

**从同一条宽区间的重复占用，追到下一次应该验证的工况。**

[离线实验室](dist/RIFT.html) · [预览](dist/RIFT-preview.png) · [方法与证明](research/grammar.md) · [结果说明](results/README.md) · [复现步骤](research/reproduce.md)

RIFT checks whether positive and negative effects can coexist under interval uncertainty and missing groups. The checks below test algorithms and renderings. Human comprehension has not been evaluated.

仓库存放源码、离线入口、精简数据和结果摘要。执行下方构建命令可生成 SVG 和原生 PPTX，安装可选依赖后还可以生成 12 页 PDF 报告。

![反转尺桌面与手机界面](dist/RIFT-preview.png)

## 先动手试三步

1. 下载并用可执行本地 JavaScript 的现代浏览器打开单个 `dist/RIFT.html`。页面不依赖 CDN、服务器、联网字体或账号。部分手机的附件预览器只显示静态内容，需将文件保存到设备后用支持本地脚本的浏览器打开。文件选择器读不到本地内容时，也可以粘贴 JSON。PNG 预览可直接查看。
2. 默认“服务延迟”情境，门槛 ±4 ms、任意移除 1 组。点 **提前预取**。A 可为正，B 可为负，C 可站任一边。分别数都有两组，但实际只有三个不同工况，无法填满四个位置。读窗落在橙色的“误配”区。把预算降为 0，观察判定变化。
3. 复位后点 **请求合并 → 逐次复测**。选“弱网重试 F”落在中间，再选“冷启动 G”为正。总计花费 3 机时，已经足够。回退一步观察替代路径。选“保存推演”可得到题设、已知证据、分支、费用和假设路径。关闭对话框不会写回原始数据。

在窄屏上，点行后使用图版底部的“追查”跳转到证据区。眼睛按钮会暂时从整个情境剔除对应工况。“模拟全部证实”仅让当前行最低费用方案里的待测工况暂取有利端点。改门槛或更换临时剔除项会撤销该模拟。“复位”还原当前情境。

## 这把尺适合问什么

一行是项目，一列是一个能单独核验的工况。输入同尺度、有方向的区间和点估计。先固定各工况取值，再承受任意至多 r 个工况缺席。若剩下仍有一个值大于 d、另一个值小于 −d，就有反转。严格越界，等号不通过。

- **必有**表示所有允许的取值组合都满足。**可有**表示存在一种满足的联合取值，当前尚不保证。
- **误配**表示正向和负向分别数够了，但需要把同一工况用两次。**未达**表示至少一侧不足。无有效观测另列。
- 横向三个开边界 G、P、S 分别表示保证、可行、去掉独占约束后放宽的阈值上界。橙色区间 [P,S) 表示复用造成的虚高余量。每往下一层多允许剔除一组。
- “保序读窗”在门槛处插入一个 14 px 非量值带，并分开邻近的保证界。**框的宽度没有数值含义**。比较真实距离应切换到线性原轴。读精确数用精确表、完整预算表或原始明细。
- “事件扫描”反查能力何时下降。“核验配额”显示一组有利结果下可达到的最低费用与组名。该费用是乐观下界，不能解读为成功概率、期望费用或唯一推荐。
- 森林图、标注热图、精确表和三种新视图在实验台直接切换。“原理与验证”中可运行全部 12 种原型与 3 个首轮对照。

适用于允许各区间自由组合、删除某一组时其余区间不变的情境。有关联限制时，“可有”可以偏乐观，点估计也未必能联合出现。缺失不填 0。逐项置信区间不自动带来同置信度的整体判断。该工具不检验交互显著性、不重拟合模型、不推断因果。详见 [语法、证明与接口](research/grammar.md)。

## 输入与导出

在“数据”里加载下列最小示例，也可用 `data/systems.json` 或 `examples/packed.json`。`at` 为 [门槛, 删除预算]。工况依次写 [下界, 估计, 上界, 费用]。费用可以省略，默认 1。缺失写 null。`focus` 和脚本中的工况标号都从 0 开始。

```json
{"v":1,"at":[4,0],"g":["A","B","C"],
 "rows":[["X",[6,7,9],[-8,-6,-5],null],["Y",[-9,0,9],[1,2,3],null]]}
```

编写器可使用 [JSON Schema](rift-v1.schema.json)。最终以 `Rift.parse` 对排序、行宽、名称唯一性、预算和短码安全范围的校验为准。交互页接受 1–240 行、1–64 组、最大 2,000,000 字节。独立计算库支持 500 行与 512 组。超大矩阵请分批渲染，避免在内存中展开大量 SVG 图元。

| 输出 | 保留内容 |
| --- | --- |
| 可读 JSON / 无损短码 JSON | 当前视图、横轴、焦点、参数及完整场景。临时移除项存为 null，模拟后的点明确标来源。数据窗口可另存原始场景。 |
| SVG / PowerPoint | 当前图版页与选中行的证据。森林图仅导出选中项的全部工况。SVG 中点线色块和文字为独立对象，PPTX 使用原生形状与文本框。没有嵌入整页截图。 |
| CSV | 展开的整表、端点、代价、工况方向、临时剔除标记及判定。字符串以公式符号开头时增加保护前缀。 |
| 推演 JSON | 固定门槛下的假设序列、证据和剩余费用，按 `Rift.walk` 复算。 |
| 盲测 JSON / CSV | 种子、方法、任务、题目、顺序、答案、计时、窗口与失焦标记。单独的数据格式，不用于加载实验台。 |

## 在代码里复用

无运行时第三方依赖。推荐 Node.js 18 或更高版本。在本目录执行下例。

```js
const fs = require('node:fs')
const R = require('./')
const ir = R.parse(require('./data/systems.json'))
const cells = ir.rows[1].slice(1)
console.log(R.inspect(cells, 4, 1).state)         // P
console.log(R.plan(cells, 4, 1).cost)             // 1
console.log(R.walk(cells, 4, 1, [[5,'0'],[6,'+']]).spent) // 3
console.log(R.summary(ir).map(x => x.state).join(''))     // CPXCNNP
fs.writeFileSync('example.svg', R.svg(ir, {width: 760, focus: 1}))
fs.writeFileSync('example.pptx', R.pptx(ir, {focus: 1}))
console.log(R.compact(R.pack(ir)) === R.compact(ir))       // true
```

命令行用 `-` 读标准输入。省略输出路径时写标准输出，已有目标文件受保护。`svg` 只生成图表，`plate` 加入演示图版和选中行的证据页。

```sh
node scripts/cli.js data/systems.json summary
node scripts/cli.js data/systems.json svg result.svg --focus=1 --width=760
node scripts/cli.js data/systems.json plate plate.svg --axis=linear
node scripts/cli.js examples/packed.json pptx result.pptx --view=plan --focus=2
node scripts/cli.js data/systems.json csv rows.csv
node scripts/cli.js data/systems.json walk --focus=1 --path=5:0,6:+
node scripts/cli.js data/systems.json pack | node scripts/cli.js - compact
```

## 证据速览

| 已做的检查 | 结果 |
| --- | --- |
| 计算与判定 | 11,413 次独立查询一致。含 603,343 个小规模取值组合和 2,003,872 次删除子集复核。 |
| 逐次复测 | 7,651 个分支在独立枚举中状态和后续最低费用一致。 |
| 首轮筛选 | 156 例、15 种画法、6,708 次已实现的可见标记解码。T1 折阶与精确表均读 1 项，热图平均 7.10，森林图平均 12.45。只对明示算法成立。 |
| 不检查复用的后果 | 常规整数样本分侧计数接受 2,374 项，其中 57 项无法同时满足。 |
| 连续小数几何 | 112 px，按最近像素取整后，线性轴状态错误 83/3,456，最高集合错误 35/144。联合读窗均为 0，非零界值位置平均偏移为图宽 7.763%。 |
| PNG 回读 | 同样 144 张小数面板，112 px，浏览器截图单扫描线找最高绿色段，线性错 42 组，固定窗错 42 组，成品错 0 组。 |
| 失败与平局 | 常规整数与公开月度数据均没有显示几何优势。180 行保留集里，全量保序的最高项集合错 11/12。成品高密度下只优先分开最高两档，压力测试仍有 10,308 对未保护相邻值取整重合。 |
| 界面与导出 | Chromium 与 WebKit 各 4 个视口、144 个正式图版、40 次下载回读。另有 90 组极端布局。LibreOffice 独立打开 5 页、671 个原生形状，360 个非空文本框。 |

**没有参与者数据。**上述都是程序解码、可见读数、枚举或布局指标。没有用它们估计人的准确率、阅读时间或统计显著性。精确表也可以零坐标误差。文献背景和检验限制见 [相关研究](research/prior-art.md) 与 [筛选依据](research/selection.md)。

## 个人盲测

进入“个人盲测”，选择实际使用组或只换横轴组，再选 9 或 18 题。方法名和答案暂时隐藏，图形外观可辨。每个九题块让三种表示各出现于 T1、T2、T6 一次，使用不同合成实例。题目难度和个体学习效应未严格控制。看题后才开始计时，跳过计入已答并按未答对处理。中位秒只包含答对、未失焦且未改变窗口的题。

结果只留在本页内存。关闭或开新一轮前请导出。JSON 记录的 `seed`、`mode`、`blocks` 可通过 `require('./src/trial').make(seed, mode, blocks)` 重放题目。自动化测试只保存通过数量，不保留仿造的个人作答记录。

## 可复现步骤

在 `projects/rift` 目录保留随附测试输入和摘要时，核心检验与重建完全离线，无需运行 `npm install`。

```sh
sha256sum -c research/protocol.sha256
npm test
npm run study
npm run build
```

`npm test` 运行独立真值、无损往返、接口及复测分岔。`npm run study` 依次重建输入、候选与实验，单进程顺序执行。`npm run build` 更新样例、矢量文件和单文件 HTML。版本核验使用 `node scripts/verify.js`，详细复现见 [复现说明](research/reproduce.md)。

可选浏览器、PDF 和原生演示验证需要 Python 及测试依赖。请先完成上方四步，生成像素复核需要的明细表。日常打开实验室无需任何依赖。

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r requirements-dev.txt
python3 -m playwright install chromium webkit
npm run verify
RIFT_ENGINE=webkit python3 tests/browser.py
python3 tests/schema.py
npm run report
npm run bundle
```

横轴与读窗的程序测试可由 Node 单独重跑。截图测试依赖浏览器、字体与像素比，字节级重复不作保证。分词器的可选重测命令和使用环境见复现说明。重复打包后须使用新包内的校验清单。

## 项目地图

- `src/` 放计算内核、反查与投影、显示列表、原型、盲测和 PresentationML 写入器。`index.js` 是公共接口。
- `web/` 放独立 HTML 外壳、样式、交互和本地导出。`dist/` 是直接使用的输出。
- `data/` 放 5 组合成情境、1 组公开月值加人工容差的情境、随机输入和种子。仅命名的情境 JSON 可直接导入。
- `examples/phase-1/` 与 `examples/phase-2/` 由研究脚本生成原型和迭代样例。`preview/` 为真实浏览器截图。
- `research/` 放计划、文献、选择记录、推导、跨域复核、报告样式与复现指引。
- `tests/` 放独立枚举、匹配、可见标记解码与浏览器回读。`results/` 保留 JSON 摘要，逐项 CSV 由测试与研究脚本生成。

本项目原始代码和合成案例使用 [MIT 许可](LICENSE)。公开数值来自 [NASA GISTEMP v4](https://data.giss.nasa.gov/gistemp/)，访问于 2026-12-26，来源与衍生规则见 [公开数据说明](research/transfer.md)。所有实验均未使用私人项目或用户行为数据。
