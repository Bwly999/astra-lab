# 结果文件与指标定义

本目录为精简版。先在项目目录依次运行 `npm test`、`npm run study`、`npm run build` 生成大型输入和逐项记录。栅格明细由可选的 `python3 tests/raster.py` 生成。

所有表都是程序测试。没有参与者、问卷、真实操作耗时样本、置信区间或显著性检验。原始案例按实验分开，不能加总后当作同一总体。数据可由 [实验脚本](../research/reproduce.md) 重建。

## 计算、原型与行动

| 文件 | 观察单位与含义 |
| --- | --- |
| core.json | 11,413 次查询。bruteQueries 枚举符号赋值，largeMatchingQueries 用不同算法核对配额可行性。worlds 是枚举的组合总数，deletionSubsetsChecked 是逐组合检查的删除掩码数 |
| screen.csv / screen.json | 首轮每个候选、样本和声明可解任务。i 对应 data/screen.json 的下标。w、h 为 SVG 本身的像素尺寸。reads 是每次读取标记或数字。tests 是实现中计数的类别查询、条件判断和排序比较。trials 是枚举的候选组合。没有声称完整的机器指令计数或最少认知步骤 |
| round2.csv / round2.json | 156 例加 400 个固定种子样本，在 286、760 px 下重复渲染。assigned 为具名正负位置总数，checks 为需付费查验的项数。每个数都从可见图元或其几何解码 |
| branch.csv / branch.json | 首轮样本加 720 个合成输入。case 和 group 从零开始。每行是一项可达复测结果。remaining 是确认本项后的最低有利费用，total 再加上本次费用。one_cheapest_plan=1 表示此结果属于所选的一条最低代价路径。NA 为无法补足 |
| transfer.csv / transfer.json | 2013–2024 各 12 个月的同比。每行重复同一年度参数在两宽度、两种轴上的输出。192 次不同计算对应 768 行。T6 两列分别标记是否属于最高集合 |

T1 判定、T2 破坏数、T3 给定预算下两界、T4 最低乐观代价、T5 原始区间与估计、T6 保证界最高的所有行。状态 C/P/X/N/M 的定义和 g、h、s、G、P、S 等符号见 [语法文档](../research/grammar.md)。

## 像素位置与真实栅格

| 文件 | 观察单位与含义 |
| --- | --- |
| rows.csv | 每张面板的每一行及独立真值。按 panel 连接 data/deep.json，n 为工况数，m 为可用数。kind 区分常规族与故意构造的 needle 反例 |
| geometry.csv / study.json | 544 张八行面板。每个宽度和每个方法分别记录是否误读。misuse 是按行数两侧允许重复占用的算法消融。常规总数排除 needle |
| precision.csv / precision.json | 小数探索样本 144 张，每张 24 行。面板 0–47 平滑，48–95 离群，96–143 紧邻聚集。按 panel 连接 data/precision.json |
| holdout.csv / holdout.json | 后加的独立种子集。每次记录 7、24、48、96 或 180 行及该宽度、方法的结果。min_gap 为锚点目标间距。mean_displacement 使用图宽的比例，在 JSON 汇总为百分数 |
| adaptive.csv / adaptive.json | 直接构造端点的成品回归，limited=1 表示放弃中间全序。tied_neighbors 是原值不同但位置在横坐标取整后相同的相邻保证界对数。nonzero_different_neighbors 是不同值排序后的总相邻对数，包含首值为零的相邻对 |
| raster.csv / raster.json | Chromium PNG 的独立颜色解码。T1 在没有内部读窗的线性图上为空白。T6 以绿色扫描线的最远像素作判定。完整的每面板状态串和下标集合可回查 |

单行与屏幕指标分开。errors 或 T1 是状态判错的行数。t6_error 或 T6 是最高集合整体是否读错，逐面板为 0 或 1。最高集合用从零开始的行下标，以竖线分隔。clashes 计不同于门槛且距离大于 0.0001 px 的端点中、取整后与门槛重合的行数。crowded 计任一端点离游标中心不足 2 px 的行数，包括数学上相等的例子。meanDisplacementPct 对全部非零 G、P、S 分别取相对线性原坐标位移的绝对值，再求加权平均，单位为图宽的百分比。

linear 线性，log 为 log1p，rank 为所有不同端点等距，window 为固定读窗，pin 为只对保证界和门槛保序，elastic 是全量保序与固定读窗，auto 是成品自适应。保留集的 focusRank 只将当前保证界、门槛与端点设为等距锚点。table 使用同一精确值，不做坐标量化。

## 文件格式、界面和交付

- ir-size.json 计 UTF-8 字节，tokens.json 计两种本地参考 BPE，ir.json 为往返记录。longObjects 为逐条对象，flatTuples 为扁平四元组，ir 为可读短语法，packed 为实际输出，dataOnly 只保留 v、g、at、rows 原始项，未带来源等上下文。savedVsFlatPct 以短码输出对扁平数组计算，savedVsLongPct 以可读版对对象计算。
- browser.json 与 webkit.json 是各自引擎的浏览器自动化。屏幕 marks、text 等为该宽度内所有情境与视图的主 SVG 合计。图宽、层高和可见行数来自默认工程案例。测试交互用合成随机题目，导出仅用于自动校验，随后清理。
- extremes.json 检查自定义边界输入。shortened 字段是有意标为约数或省略的主图标签数量，并非逻辑失真或可读性得分。完整数值始终可在精确表或原始数据找到。
- slides.json 记录 PPTX 结构与独立渲染。report.json 为 PDF 各页字数近似、链接数、页脚留白和横向溢出检查。
