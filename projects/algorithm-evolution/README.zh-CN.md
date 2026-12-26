# Algorithm Evolution · 算法进化实验室

[English](README.md) · [实验方案](docs/protocol.md) · [算法细节](docs/methods.md) · [结果与反例](docs/findings.md)

让排序规则在同一批任务上竞争，追踪每个候选来自哪一代，再把它失败的队列缩成便于分析的小反例。浏览器与命令行共用一套真实求解、进化和独立评分代码。

![冠军 E0349 的真实谱系、训练曲线和四组测试结果](docs/lineage.svg)

**先看结论。** 主实验的 112 个新队列上，冠军相对验证集选出的单轮调度算法，平均归一化迟交降低 **6.54%**，但耗时更长。增加三轮固定扫描的对照和等量评分的随机搜索都略好于冠军。实验支持局部修正的价值，尚不能证明进化选择优于随机搜索，也没有给出大规模问题的新最优解。

## 直接打开离线实验室

下载 [index.html](index.html)，用现代浏览器打开本地文件即可。GitHub 上可以用文件的下载按钮，也可以下载整个仓库的 ZIP 并解压。页面内含算法、实验记录和中英文界面，不需要安装、联网、服务器或 API 密钥。

1. **进化树** 默认选中验证冠军。点击节点或在聚焦节点后按方向键，查看策略、来源和相对父代的变化。交叉候选能切换两个父代。下方曲线展示历代最低训练迟交，训练第一名可能与验证冠军不同。
2. **编辑策略** 可以调整权重、改变扫描顺序、生成变异，并实时比较 36 个训练队列。可导出基因数组，草稿不会改写实验或接触保留集。
3. **实验结果** 包含常规算法、等评分预算随机对照、同扫描上限的固定规则、分组结果、不同种子和失败队列。试试 `test-mixed-02`。
4. **调度回放** 在同一时间轴上显示两个顺序。选择“移动轨迹”逐步查看每次重插，点击“缩减反例”可将上述 18 个任务缩成 7 个。
5. **候选记录** 可按代数查看入选数量和训练中位数，筛选被拒绝、表现较差或重复训练成本向量的策略。破折号表示没有执行对应的评估。
6. 点击顶部种子和代数区域修改设置。点“运行进化”会直接在本机计算，支持取消。导出 JSON 后再次导入，会先重新计算并逐项核验。

## 用命令行复现

使用 Node.js 18 或更高版本。在项目根目录执行，无须安装第三方运行时依赖。

```sh
node cli.js help
node cli.js run --seed 73 --data-seed 2027 --generations 20 --population 24 --out run.json
node cli.js verify run.json
node cli.js replay --file run.json --case test-mixed-02 --rule winner
node cli.js minimize --file run.json --case test-mixed-02 --rule tuned --out loss.json
node cli.js bench --file run.json --reps 15
node cli.js replicate
node cli.js stress --file run.json
npm test
```

`--out` 只创建新文件，避免覆盖原始结果。`--json` 输出机器可读记录。需要报告的命令默认读取 [demo/reference.json](demo/reference.json)。

| 命令 | 用途 |
| --- | --- |
| `run` | 同时执行进化、随机搜索、常规基线、测试和小规模精确求解 |
| `verify [文件]` | 完整重跑并比对每一条记录 |
| `cases --split test` | 导出合成任务，可选 `train`、`validation`、`test` 或 `tiny` |
| `replay --case train-mixed-01 --rule E0003` | 回放已评分的个体，查看每步排序与移动 |
| `minimize --case test-mixed-02` | 缩减严格失败实例，逐项证明剩余任务均无法单独删除 |
| `score --policy examples/policy.json` | 对自定义策略只做训练集评估 |
| `bench` | 预热后打乱方法顺序，测量包含正确性检查的运行时间 |
| `replicate` | 在同一数据上比较五个预先选定的搜索种子 |
| `stress` | 冻结策略，在另外八组数据上复测，不再调参 |

### 运行自己的任务

参照 [examples/queue.json](examples/queue.json)，输入一个包含 1 至 80 项任务的 JSON 数组。每项均为整数，耗时 `p` 和权重 `w` 在 1 到 100 之间，截止时间 `d` 在 0 到 16,000 之间。命令行结果按输入位置从 0 编号，页面把第一项显示为 J01。

```sh
node cli.js solve examples/queue.json --policy examples/policy.json
node cli.js solve examples/queue.json --rule sweep
node cli.js solve examples/queue.json --rule exact
```

示例中冠军给出的顺序是 `[1,4,2,3,0,5]`，总罚分 **74**，精确求解确认这个值。动态规划限制在 16 项以内。

## 算法是如何进化的

所有任务从零时刻就绪，一台机器按顺序处理，每项恰好一次，不抢占、不空闲。任务允许超期。目标是最小化 **Σ w × max(0, C − d)**，其中 C 是完成时间。独立评分器重新计算时间和罚分，并拒绝漏项、重复或越界的排列。

为公平比较不同规模的队列，先算 `100 × 总罚分 / (Σ p × Σ w)`，再对队列等权取平均，越小越好。每个候选有 10 个有界整数特征系数，最多 8 个非零，另有 3 条可选重插扫描指令。解释器只接受固定格式的数据，不能执行任意源码。

主实验从 480 次提议中实际评估了 454 个策略。进化使用锦标赛选择、精英保留、交叉、变异和随机引入。随机组与进化组评分次数相同。两组都用 36 个训练队列筛选，用 24 个验证队列从前六名中选冠军。之后才生成测试队列，其中 48 个来自熟悉的类型，64 个具有全新结构。另有 16 个小实例用动态规划求出精确解。

重复使用同一数据种子会重复使用保留集。看过结果再改规则时，请使用全新的数据种子做确认实验。

## 可核验的记录

- [完整候选、父代、拒绝原因和逐队列成本](demo/reference.json)
- [冠军的 13 个整数](examples/policy.json)
- [五个搜索种子的复测](demo/replication.json)
- [冻结策略后新增的 896 个队列](demo/stress.json)
- [七任务失败实例和删除证据](demo/counterexample.json)
- [独立保存的计时结果](demo/timing.json)

```sh
npm test
npm run check:evidence
python3 tools/oracle.py --full --study demo/stress.json
```

`npm run check:evidence` 会通过命令行重新生成四份可复验的实验记录，检查计时元数据、页面和 SVG 图表，其中包括对五个固定搜索种子的完整复测。

可选的 Python 3.10+ 核验器仅使用标准库，独立生成队列，通过实际构造重插后的顺序来重算成本，并用正向动态规划核对最优解。全量核验可能需要数分钟，去掉 `--full` 可以跳过未入围候选的训练调度重算。

可选的浏览器测试需要 Python Playwright 和 Chromium。安装后运行 `python3 tests/browser.py`，也可用 `--browser` 指定浏览器程序。它会断网打开真实离线文件，测试中英文、编辑、重新运行、回放、导出和篡改拒绝。

修改 `src/` 或 `web/` 后运行 `node tools/bundle.js` 重新打包。运行 `node tools/figure.js` 重新生成文档图表。所有合成实例、源码和原创图表采用 [MIT 许可](LICENSE)。
