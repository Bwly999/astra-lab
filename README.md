# astra-lab

十八个可在本地运行的项目，包含十款离线游戏，以及调度优化、代码分析、区间推理、演示设计、图形编程、创意作品评测和开发方法实验。每个项目都提供源码、示例、测试与复现说明。

Eighteen local projects include ten offline games and experiments in scheduling, code analysis, interval reasoning, presentation design, graphics programming, creative evaluation and development methods. Each project includes source, examples, tests and reproduction notes.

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
| [Creative Benchmark](projects/creative-benchmark/README.zh-CN.md) | 数字正确，柱子的长度却多了 14%，评测程序能发现吗？打开参考图表，再看[负向对照](projects/creative-benchmark/docs/controls.md)。 | [潮位图示例](projects/creative-benchmark/examples/reference/tide/index.html) |
| [宇宙垃圾场拍卖会](projects/galactic-salvage/) | 找到旧货上的铭牌，选择修复或保留原状，在 14 天内攒够摊位费和声望。 | [经营游戏](projects/galactic-salvage/dist/Galactic-Salvage.html) |
| [失落未来](projects/lost-tomorrow/) | 转动六件三维遗物，串起 18 个观察点的线索，重写消失九百年的城市档案。 | [考古推理](projects/lost-tomorrow/dist/Lost-Tomorrow.html) |
| [咒语工坊](projects/spellforge/) | 试试“重力反转”，再给蓝星加上透明属性，观察碰撞规则怎样变化。 | [物理沙盒](projects/spellforge/Spellforge.html) |
| [万物拆迁 · 玩具海湾](projects/tiny-tumble/) | 轻点钟楼下的跳跳星，或甩出钟面。用四分之一速回看连锁反应，再到搭建盘设计新场景。 | [玩具沙盒](projects/tiny-tumble/dist/万物拆迁.html) |
| [宇宙造物主 · Little Cosmos](projects/little-cosmos/) | 在双星之间发射一颗彗星，微调角度，看它会逃逸、碰撞还是被暂时俘获。可编辑 8 个星系，另有 8 关挑战。 | [引力沙盒](projects/little-cosmos/dist/Cosmic-Creator.html) |
| [回到五分钟前 · Before the Bell](projects/time-loop-detective/) | 把邮厅的时钟拨回八点五十五分，换个角度追踪机械燕。拍下证据，找出五分钟里消失的东西。 | [倒放推理](projects/time-loop-detective/index.html) · [32 秒预告](projects/time-loop-detective/preview/Before-the-Bell-trailer.mp4) |
| [失重回廊 · PARALLAX](projects/parallax/) | 旋转海上的浮岛，让两段金边在视野中接合。登上日晷后，试着把针影移到圆心。 | [八站光学解谜](projects/parallax/index.html) |
| [智能纪元 · Intelligence Epoch](projects/intelligence-epoch/) | 从一盒纸带开始经营 AI 工坊。在「年鉴 → 今日展厅」导出三页简报，或给三条未来路线分配相同预算，看哪一道工序先排起长队。 | [像素工坊](projects/intelligence-epoch/index.html) |
| [猫猫大盗 · Cat Burglar](projects/cat-burglar/) | 趁主人低头看书，按住小黄鸭向纸箱划。等弧线变绿时松手，投进箱子多得 60 分。主人回头时，点「装乖」。 | [离线开玩](projects/cat-burglar/dist/猫猫大盗.html) · [玩法](projects/cat-burglar/HOW_TO_PLAY.md) |
| [梦境摄像机 · Dream Camera](projects/dream-camera/) | 在书房拍下月蛾，穿过银镜去追鲸。六个世界由十组入口连接，还能从剧场走回照片中的拍摄位置。 | [离线游戏](projects/dream-camera/dream-camera.html) · [可编辑 Blender 工程](projects/dream-camera/assets/Dream-Objects.blend) |
| [Fold 视觉压缩实验室](projects/visual-compression-lab/) | 把 D01 中的等候时间从 18 改为 22，观察柱形和结论一起更新，再导出可编辑的 PowerPoint。 | [离线工作台](projects/visual-compression-lab/lab.html) |
| [CRUX Pilot 01](projects/crux-pilot-01/) | 先看 Q04 的两份可编辑简报，判断哪份更容易核对分母和缺失值。再查[逐题评分](projects/crux-pilot-01/analysis/grades.csv)。 | [10 页研究报告](projects/crux-pilot-01/docs/CRUX-Pilot-01.pdf) |

## 结果与边界

- **调度优化**　[112 条合成测试队列](projects/algorithm-evolution/docs/findings.md)上，进化策略平均归一化延迟为 3.0959%，比单遍 ATC 低 6.54%（相对值）。等预算随机搜索为 3.0851%，固定三轮插入优化的 ATC 为 3.0872%，两者都更优。
- **代码分析**　[示例图](projects/codebase-atlas/examples/tidepool.atlas.json)解析了 22 个文件和 29 条本地依赖。影响路径只沿已解析的导入关系计算，推测的函数调用单独显示。
- **区间推理**　[11,413 次查询](projects/rift/results/core.json)和 [7,651 个复测分支](projects/rift/results/branch.json)与独立计算一致。图形解码由程序完成，尚未验证人的理解准确率和阅读速度。
- **演示设计**　[竞技场检查](projects/ppt-visual-lab/arena/proof/checks.json)覆盖 20 款设计和 8 种视口。三个 [Blender 场景](projects/ppt-visual-lab/blender/)可从脚本生成。六页 PPTX 有原生图表与表格，版式经 LibreOffice 检查，未在 Microsoft PowerPoint 实机验证。
- **风格迁移**　[360 组排版压力测试和 288 组浏览器渲染检查](projects/visual-dna/docs/evaluation.md)使用受控样例。PPTX 导出保留可编辑文本框，图形合并为一张 PNG。
- **创意作品评测**　10 个原创任务、30 个合成案例。自带参考作品通过 [378 项检查](projects/creative-benchmark/docs/evidence/calibration.json)，10 个负向对照触发 44 项失败。这些结果用于校验评测程序。没有测试模型或收集真人评分。Docker、Podman 与远程 CI 尚未验证。
- **宇宙垃圾场拍卖会**　[验证记录](projects/galactic-salvage/docs/testing.md)包括 256 次经营模拟、1,460 次存档往返和 19 种视口。桌面与触屏模拟均完成 14 天经营。齿币仅在单机存档中使用，无真实交易或赌博。
- **失落未来**　[无提示通关与布局检查](projects/lost-tomorrow/docs/TESTS.md)覆盖六道关联谜题、九种布局和禁用 WebGL 的运行方式。
- **咒语工坊**　[33 项单元测试与 105 项浏览器检查](projects/spellforge/docs/TESTING.md)通过。12 道主线和 3 道隐藏挑战均取得金印。
- **万物拆迁**　[12 组模拟测试与 13 组 Chromium 检查](projects/tiny-tumble/docs/TESTING.md)通过，包含 90 轮物理压力测试。七关在模拟触屏中均取得三星，共 21 星。Firefox 和 WebKit 也通过了离线试玩检查。
- **宇宙造物主**　[34 项测试](projects/little-cosmos/docs/测试记录.md)通过，100 次单发预演与实际挑战结果一致。单恒星圆轨道样例在 1,000 个理论周期内的最大相对半径偏差约为 0.00082%。[二维软化牛顿引力模型](projects/little-cosmos/docs/物理模型.md)简化了碰撞，黑洞为虚构机制。此误差只描述该样例。合集复测中，Chromium 和 Firefox 直接打开本地文件完成八关。WebKit 26.5 直接打开文件时出现引擎错误，改用离线载入完整 HTML 内容后通过桌面八关。
- **回到五分钟前**　[21 项自动测试与离线通关流程](projects/time-loop-detective/docs/VERIFICATION.md)覆盖 36 个可正放和倒放的镜头、三条推理和两个结局。最短取证路线需要 7 张照片，完整路线可收集 13 张。运行需 WebGL 2。
- **失重回廊**　[八站共 1,409 个可达状态](projects/parallax/docs/verification.md)均能抵达出口。194,400 次角度采样中，305 次符合接缝容差。关卡支持触摸、鼠标与键盘，关闭 WebGL 时可用软件渲染。
- **智能纪元**　24 个纪元、72 个目标。[前 18 章的史料](projects/intelligence-epoch/src/eras.js)区分了早期 GPT-3 的 `ada` 和后来公布的 GPT-Ada。2027 年起的三条路线和所有性能数值均为游戏设定，不代表预测。[32 项单元测试、96 局自动通关与 756 组预算对照](projects/intelligence-epoch/docs/playtest.md)可在本地复验。[原始实测记录](projects/intelligence-epoch/docs/soak.csv)显示桌面原速 20 分钟到第 10 章，8 倍速模拟触屏在 21 分 30 秒的采样时已通关。
- **猫猫大盗**　六间房共有 17 种、37 件玩具。游戏以每秒 120 步模拟跳跃与碰撞。[28 项逻辑测试与 7 项构建检查](projects/cat-burglar/docs/DEVELOPMENT.md)通过。原版验收记录包含 15 次全屋流程，共 90 次房间通关。可用[关卡测试](projects/cat-burglar/tests/browser.py)复验 18 颗星与 6 枚金箱徽章。
- **设备范围**　十款游戏的触屏测试均使用浏览器模拟，未在手机真机验证。
- **视觉压缩**　[12 个留出任务](projects/visual-compression-lab/results/summary.json)生成相同的有序图元与 SVG。按 `o200k_base` 估算，逐图元 JSON、自动提取重复模式、JSX 风格标签和 Fold 的输出分别为 28,779、10,576、2,330 和 1,769 个 token。每次计入任务与指南后，标签和 Fold 的总数分别为 8,484 和 8,331，差距缩至 **1.8%**。[研究报告](projects/visual-compression-lab/docs/Fold-Research.pdf)只统计程序与输入文本长度。未做独立模型试写、模型内部推理测量、真人评测或 PowerPoint 实机验证。
- **开发方法**　[CRUX 的独立模型盲评](projects/crux-pilot-01/docs/EVIDENCE.md)覆盖 16 题 × 4 个版本，共 64 次评分，真人评分为 0。BASE、A、B、C 的平均档位依次为 2.8125、4.7500、4.1875、4.3125。三组对 BASE 均为 16 胜 0 平 0 负。每组只开发一次，每题只有一位模型评审。直接给目标的 A 组也自发探索了三种机制，无法据此认定强制多路线更优。另 8 题只做机械验收。[独立复跑](projects/crux-pilot-01/provenance/replay.jsonl)的 96 份正式成品及 122 张页面图一致。

## English guide

[Download the ZIP](https://github.com/Bwly999/astra-lab/archive/refs/heads/main.zip), extract it and open the linked HTML files locally. Keep the Visual DNA project directory together. The other linked HTML demos are self-contained. Each project has its own build environment.

| Project | Implementation and evidence | Scope |
| --- | --- | --- |
| [Algorithm Evolution](projects/algorithm-evolution/) | A bounded policy interpreter, genetic search and counterexample reduction. [Replay the experiment](projects/algorithm-evolution/docs/findings.md) on 112 synthetic queues. | The evolved policy beat single-pass ATC by 6.54% on mean normalized delay. Matched random search and ATC with three sweeps both did better. |
| [Codebase Atlas](projects/codebase-atlas/) | Python AST and Tree-sitter extract imports. Explore 22 files and 29 local dependencies in the [offline map](projects/codebase-atlas/examples/tidepool.atlas.html). | Reachability is limited to indexed imports. Inferred calls are marked separately. |
| [RIFT](projects/rift/) | Check signed effects under interval uncertainty and group deletion. Independent checks agreed on 11,413 queries and 7,651 retest branches. | Human comprehension and reading time remain untested. |
| [PPT Visual Lab](projects/ppt-visual-lab/) | [A slide compiler](projects/ppt-visual-lab/compiler/), [three Blender models](projects/ppt-visual-lab/blender/) and [20 designs](projects/ppt-visual-lab/arena/). The selected palette and theme carry into the six-slide deck. | The case is synthetic. Rendering was checked in LibreOffice. Desktop PowerPoint remains untested. |
| [Visual DNA](projects/visual-dna/) | Extract a style recipe and reflow content. [Evaluation](projects/visual-dna/docs/evaluation.md) covers 360 stress cases and 288 rendered combinations. | The PowerPoint export uses editable text and one raster graphics layer. |
| [Creative Benchmark](projects/creative-benchmark/) | Chromium checks 10 original commissions across 30 synthetic cases. The bundled references passed 378/378 checks. [Ten targeted changes](projects/creative-benchmark/docs/controls.md) triggered 44 failures. | These results calibrate the evaluator. No models or human ratings were involved. Docker, Podman and remote CI remain unverified. |
| [Galactic Salvage](projects/galactic-salvage/) | Inspect, repair and sell salvage. [Tests](projects/galactic-salvage/docs/testing.md) cover 256 seasons, 1,460 save round trips and 19 viewports. | Both desktop and simulated touch runs completed 14 days. Currency stays in the local game. No real-money transactions or gambling. |
| [Lost Tomorrow](projects/lost-tomorrow/) | Rotate six 3D relics and connect 18 clues across six puzzles. [Checks](projects/lost-tomorrow/docs/TESTS.md) include a hint-free run, nine layouts and a software renderer. | The story and puzzles are in Chinese. |
| [Spellforge](projects/spellforge/) | Change gravity and collisions with Chinese or English spells. [33 unit tests and 105 browser checks](projects/spellforge/docs/TESTING.md) passed. All 15 challenges earned gold seals. | The 15 challenges include three hidden puzzles. |
| [Tiny Tumble](projects/tiny-tumble/) | Tap or throw toys, build a scene and replay the last nine seconds. [12 simulation groups and 13 Chromium checks](projects/tiny-tumble/docs/TESTING.md) covered 90 stress runs and a 21-star playthrough. | Chinese interface and fictional toy physics. Touch input was tested in a browser emulator. |
| [Little Cosmos](projects/little-cosmos/) | [Launch a comet](projects/little-cosmos/dist/Cosmic-Creator.html) in a binary star system. Explore eight editable systems and eight challenges. All 34 tests passed. Predictions matched 100 single-launch outcomes. A circular single-star test showed a maximum relative radius deviation of about 0.00082% over 1,000 theoretical periods. | The [model](projects/little-cosmos/docs/物理模型.md) uses softened 2D Newtonian gravity and fictional black holes. All eight challenges passed from local files in Chromium and Firefox. WebKit 26.5 passed with the HTML loaded into an offline page. Direct file navigation failed in that engine. |
| [Before the Bell](projects/time-loop-detective/) | Scrub through a five-minute mystery in a locked post office. [Play offline](projects/time-loop-detective/index.html) or [watch the 32-second trailer](projects/time-loop-detective/preview/Before-the-Bell-trailer.mp4). [21 tests and browser runs](projects/time-loop-detective/docs/VERIFICATION.md) cover 36 reversible shots, three deductions and two endings. | Chinese story. Requires WebGL 2. The shortest route needs seven photos out of 13. |
| [PARALLAX](projects/parallax/docs/guide-en.md) | [Rotate a floating city](projects/parallax/index.html) to join disconnected staircases. All [1,409 reachable states](projects/parallax/docs/verification.md) in eight stations have a route to the exit. Of 194,400 angle samples, 305 met the seam tolerance. | Chinese and English. Supports keyboard, mouse, touch and software rendering without WebGL. |
| [Intelligence Epoch](projects/intelligence-epoch/) | Run a [pixel-art AI workshop](projects/intelligence-epoch/index.html) through 24 eras and 72 goals. Export a PPTX, an OBJ or CSV data. [Checks](projects/intelligence-epoch/docs/playtest.md) include 32 unit tests, 96 completed automatic runs and 756 budget comparisons. | Chinese interface. The first 18 chapters draw on [historical sources](projects/intelligence-epoch/src/eras.js). All three scenarios from 2027 onward are fictional. Game values do not forecast real AI performance. |
| [Cat Burglar](projects/cat-burglar/) | [Play as an orange kitten](projects/cat-burglar/dist/猫猫大盗.html) and swat 37 toys into boxes across six rooms. The game combines original Blender art with a 120 Hz simulation. [28 logic tests and seven build checks](projects/cat-burglar/docs/DEVELOPMENT.md) passed. | Chinese interface. The original release checks recorded 15 full campaigns and 90 room clears. Supports touch, mouse and keyboard. |
| [Dream Camera](projects/dream-camera/) | Explore six connected worlds with a camera and step back through your photos. [Build the game](projects/dream-camera/DEPENDENCIES.md) with Python 3 or edit the four objects in Blender. | WebGL required. The public edition retains synthesized effects and omits the original score. See [credits and licenses](projects/dream-camera/CREDITS.md). |
| [Fold](projects/visual-compression-lab/docs/english.md) | Across 12 held-out tasks with identical SVG, estimated output lengths were 28,779 tokens for JSON, 10,576 for inferred repeats, 2,330 for JSX-style tags and 1,769 for Fold. [Adding each task and guide](projects/visual-compression-lab/REPORT.md) reduced Fold’s advantage over tags to 1.8%. | These estimates measure text length. Independent model trials, internal reasoning, human evaluation and desktop PowerPoint remain untested. |
| [CRUX Pilot 01](projects/crux-pilot-01/) | Four independent model judges gave [64 blind ratings](projects/crux-pilot-01/analysis/grades.csv) across 16 tasks. Mean grades for BASE, A, B and C were 2.8125, 4.7500, 4.1875 and 4.3125. Each variant beat BASE on all 16 tasks. Replays matched 96 decks and 122 PNGs including the ungraded stress set. | One development run per arm, one judge per task and no human ratings. Goal-only A also explored three mechanisms. The pilot cannot establish an advantage for mandating multiple approaches. |

Touch checks for all ten games used browser emulation. Physical phones remain untested.

## 本地验证 · Reproduce locally

在仓库根目录运行。以下快速检查使用 Node.js 20+（咒语工坊、宇宙造物主与 Fold 使用 22+）和 Python 3.10+（Creative Benchmark 需要 3.11+，CRUX 使用 3.12），无需安装项目依赖。完整扫描、渲染和浏览器测试所需的依赖见各项目说明。

Run from the repository root with Node.js 20+ (22+ for Spellforge, Little Cosmos and Fold) and Python 3.10+ (3.11+ for Creative Benchmark, 3.12 for CRUX). These quick checks require no additional packages. See the project guides for the full scanner, browser and rendering suites.

```sh
(cd projects/algorithm-evolution && npm test && npm run check:evidence)
(cd projects/codebase-atlas && node --test tests/graph.test.cjs)
(cd projects/rift && npm test && npm run study && npm run build && node scripts/verify.js)
(cd projects/ppt-visual-lab && python3 arena/build.py)
(cd projects/visual-dna && npm test)
(cd projects/creative-benchmark && python3 -m astra verify)
(cd projects/galactic-salvage && python3 tools/build.py --check && python3 tests/package.py && node --test tests/engine.test.js)
(cd projects/lost-tomorrow && python3 -X utf8 tests/edition.py && node tests/proof.cjs && node tests/kinematics.cjs)
(cd projects/spellforge && npm test)
(cd projects/tiny-tumble && python3 tools/build.py && STRESS=1 node tests/simulation.mjs)
(cd projects/little-cosmos && python3 scripts/package.py && python3 tests/release.py && node --test tests/*.test.mjs)
(cd projects/parallax && node tools/build.mjs && npm test)
(cd projects/intelligence-epoch && npm run build && npm test && npm run sim && npm run balance && npm run package && npm run verify)
(cd projects/cat-burglar && python3 tools/build.py && python3 tests/portable.py && node --test tests/logic.test.mjs && python3 tools/package.py)
(cd projects/dream-camera && python3 build.py && python3 tests/offline.py)
(cd projects/visual-compression-lab && node tools/build.mjs && npm test)
(cd projects/crux-pilot-01 && python3 -B restore.py && python3 -B reproduce.py verify && python3 -B supplement.py)
```

《回到五分钟前》的独立 HTML 可直接运行。重建需要 Node.js 22+ 和锁定的依赖。Before the Bell runs from one local HTML file. To rebuild with Node.js 22+ and the locked dependencies, run the following from the repository root.

```sh
(cd projects/time-loop-detective && npm ci && npm run build && npm test)
```

[Atlas scanner setup](projects/codebase-atlas/README.md#generate-an-atlas) · [RIFT 复现](projects/rift/research/reproduce.md) · [PPT 完整构建](projects/ppt-visual-lab/README.md) · [Visual DNA browser tests](projects/visual-dna/README.md#verify-and-reproduce) · [Creative Benchmark calibration](projects/creative-benchmark/CONTRIBUTING.md#local-checks) · [Fold reproduction](projects/visual-compression-lab/docs/reproduction.md) · [CRUX 离线图册与复算](projects/crux-pilot-01/README.md#从解压目录复现)

CRUX 首次检查会从本地证据包还原原始文件，保留已有文件。The first CRUX check restores missing files from local evidence bundles and leaves existing files intact.

## 许可与来源 · Licenses and sources

[梦境摄像机](projects/dream-camera/CREDITS.md)的原创代码沿用仓库 MIT 许可，Three.js 及 Noto 字形保留各自许可。公开版保留合成音效，未收录原版配乐。

原创代码和合成示例使用 [MIT 许可](LICENSE)，各目录保留原有版权声明。第三方代码、字体与公开数据沿用各自条款。游戏的字体、音效和依赖来源见[失落未来](projects/lost-tomorrow/README.md)、[咒语工坊](projects/spellforge/THIRD_PARTY.md)、[万物拆迁](projects/tiny-tumble/THIRD_PARTY.md)、[宇宙造物主](projects/little-cosmos/THIRD_PARTY.md)、[回到五分钟前](projects/time-loop-detective/vendor/README.md)与[失重回廊](projects/parallax/README.md#制作与复现)。[智能纪元](projects/intelligence-epoch/LICENSE)的原创代码、文案与像素画使用 MIT 许可，引用的论文、产品名和商标归各自权利人所有。[猫猫大盗的资源声明](projects/cat-burglar/THIRD_PARTY.md)列出了原创 Blender 美术与合成音效的制作方式。开发工具保留各自许可。

Original code and synthetic examples use the [MIT License](LICENSE). Preserve each project's notices. The [arena font subsets](projects/ppt-visual-lab/arena/src/OFL.txt) and [Inter](projects/visual-dna/assets/OFL.txt) use the SIL Open Font License. RIFT includes a small [NASA GISTEMP v4 data extract](projects/rift/research/transfer.md) with separate attribution. See the [Lost Tomorrow font license](projects/lost-tomorrow/assets/fonts/OFL.txt), [Spellforge notices](projects/spellforge/THIRD_PARTY.md), [Tiny Tumble notices](projects/tiny-tumble/THIRD_PARTY.md), [Little Cosmos artwork credits](projects/little-cosmos/THIRD_PARTY.md), [Before the Bell libraries and font](projects/time-loop-detective/vendor/README.md) and [PARALLAX soundtrack credits](projects/parallax/docs/guide-en.md) for the game assets and libraries. The [Intelligence Epoch license](projects/intelligence-epoch/LICENSE) covers its original code, writing and art. Cited papers and trademarks belong to their respective owners. The [Cat Burglar credits](projects/cat-burglar/THIRD_PARTY.md) document its original art, synthesized effects and separately licensed development tools. See [Fold’s source notes](projects/visual-compression-lab/NOTICE.md) for the synthetic corpus, PDF font subsets and comparison tools.
