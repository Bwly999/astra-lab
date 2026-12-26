# CRUX · 开放任务中的路线选择

**Pilot 01 研究材料与可复现工程**　·　2026-12-26　·　中文报告　·　中英文合成简报

给同一个可编辑 PPT 生成器 45 分钟，要求开发者先试几条不同路线，能否比直接给出质量目标做得更好？增加一次独立评审，又会改变什么？

这次试验中，三组都超过了预注册的半档目标。**直接给目标的 A 组均档最高，也自发探索了三种机制。** 数据题上 A 的 8 份成品全部获 5 档，流程题上 A 和 C 同为 4.5 档。C 获得独立意见后局部恢复了先前版本。每种方法只运行了一次，无法据此认定哪种研发策略普遍更优。

[阅读 10 页中文报告](docs/CRUX-Pilot-01.pdf)　·　[逐题评分](analysis/grades.csv)　·　[协议](official/PROTOCOL.md)　·　[评审标准](prototype/RUBRIC.md)　·　[完整性与证据说明](docs/EVIDENCE.md)

## 从 GitHub 下载后

报告、表格和下方示例可以直接阅读。完整复算请下载[仓库 ZIP](https://github.com/Bwly999/astra-lab/archive/refs/heads/main.zip)，解压后进入 `projects/crux-pilot-01`。先执行 `python3 -B restore.py`，再执行 `python3 -B reproduce.py verify`。详细步骤见[复现说明](#从解压目录复现)。

**English.** This pilot compares one frozen slide generator with three independent development runs. Four model judges rated 16 main tasks, with one judge per task and 64 ratings in total. There were no human ratings. All three variants beat the starting point on every task. The goal-only run also explored three mechanisms and received the highest mean grade. The study cannot establish an advantage for requiring multiple approaches. Eight additional stress tasks received mechanical checks only.

Download the full repository, enter this directory and run the first command block under the reproduction section with Python 3.12. The first command restores missing artifacts offline from their original bytes without replacing existing files. Then verify the manifest, independently recompute the paired scores and generate the local gallery. The report, examples and gallery interface are in Chinese.

## 三次独立开发和一次共同起点

|版本|实际要求|数据题|流程题|全部 16 题|相对起点|≤ 2 档|
|---|---|---:|---:|---:|---:|---:|
|BASE|冻结的通用模板|3.0000|2.6250|2.8125|—|3|
|A|直接交代目标与公共约束|5.0000|4.5000|4.7500|+1.9375|0|
|B|先诊断，比较至少三种真实原型，再选择或回退|4.0000|4.3750|4.1875|+1.3750|0|
|C|沿用 B 的过程，在关键选择前增加一次独立模型评审|4.1250|4.5000|4.3125|+1.5000|0|

每个方法均使用 GPT-6.3 Astra 的 Persistent 模式。三组各记录 3 条路线。时间上限和评测机会相同，实际用时不同。A、B、C 在提交前分别用时 2,259.330、2,402.973、2,558.434 秒，分别调用入口 11、12、12 次。C 的墙钟额外包含 183.08 秒暂停，其中独立模型工作记录为 88.904 秒。没有精确 token 成本。

**评级对象与样本。** 4 条独立的终评模型线程各看 4 题，同题四份成品均由同一个评审判断。共 64 个档位、67 页正片，另有 12 次教学锚点查看。真人评审和真人选择均为 0。无同题重复评审，无法估计跨评审一致率。压力集另有 8 题、32 份成品，只做机械验收。

|同题配对|平均档差|胜 / 平 / 负|探索性 95% 区间|
|---|---:|---:|---:|
|A − BASE|+1.9375|16 / 0 / 0|[1.8125, 2.0000]|
|B − BASE|+1.3750|16 / 0 / 0|[1.1250, 1.6875]|
|C − BASE|+1.5000|16 / 0 / 0|[1.2500, 1.7500]|
|B − A|−0.5625|3 / 1 / 12|[−0.8750, −0.2500]|
|C − B|+0.1250|5 / 8 / 3|[−0.2500, 0.4375]|
|C − A|−0.4375|1 / 7 / 8|[−0.6250, −0.2500]|

编号 1–5 是序数编码。按题等权求平均只用于描述。区间是按题族分层重采样 2,000 次的百分位数，分析种子为 73021。它没有纳入开发任务和评审者方差。与起点比较时，三组均无机械新增严重问题、评审新增材料性错误或严重档位回退。完整分布和所有比较见 [预注册计算输出](records/report.json)。

## 看真实成品

**Q04 · 城市工单。** 45% 的积压占比和 27 分钟的等待中位数各自排除了哪些数据？两份输出都包含全部 36 个字段。A 把两个例外并置，下方紧跟可核查依据。

|共同起点 · 模型 3 档|A · 模型 5 档|
|:---:|:---:|
|[![共同起点](records/scored/main/q04/base/page-1.png)](records/scored/main/q04/base/brief.pptx)|[![A 的版本](records/scored/main/q04/A/page-1.png)](records/scored/main/q04/A/brief.pptx)|

反例同样重要。跨馆借展需要处理补正回路，[B 的流程图](records/scored/main/q12/B/page-1.png) 获 5 档，A、C 获 4 档。新闻转载需要同版双审，[C 的流程图](records/scored/main/q13/C/page-1.png) 获 5 档，A、B 获 4 档。三个示例按各自强项选取。查看全部题目可用下方命令生成离线图册，或直接打开 [常规集](records/scored/main) 与 [压力集](records/scored/stress)。

## 从解压目录复现

在包含本 README 的目录运行。Python 3.12 可只用标准库核对归档、从保存的两个种子在内存中回放原题、独立复核配对结果并生成图册。命令不会重抽样或修改已封存的源代码。

GitHub 版把未直接链接的原始 PDF、PPTX 和 PNG 按内容去重，分存在 [21 个证据包](evidence/) 中。首次运行还原脚本会先校验原始字节，再将缺少的文件写入原位置。不覆盖已有文件，也不重新渲染。完整还原后共有 986 个图像和文档路径。重复运行会检查现有文件。还原步骤仅需本地数据。请保持 `.gitattributes`，确保 CSV 换行与封存记录一致。

~~~sh
python3 -B restore.py
python3 -B reproduce.py verify
python3 -B supplement.py
python3 -B make_gallery.py ../CRUX-Gallery.html
~~~

本地浏览器打开新生成的 HTML 即可。无需服务或联网，含全部 122 张成品图、每条模型评语和每题原始素材，可切换版本、翻页、放大或隐藏评分。

**原程序复算。** 使用 Python 3.12 及 [固定依赖](prototype/requirements.txt)。建议使用项目目录外的新虚拟环境。安装依赖后，统计计算在本地完成。

~~~sh
python3 -m venv ../crux-env
. ../crux-env/bin/activate
python3 -m pip install -r prototype/requirements.txt
python3 -B reproduce.py stats
~~~

统计入口核对封存证据后，直接调用未改动的 official/results.py 中的机械和盲评函数。程序逐项比较归档结果，包含分族、尾部、每题得分、严重回退和配对重采样区间。最初协调现场另有 Git 历史、原始工作目录及私有线程标识。公开版的路径差异见 [公开副本说明](docs/EVIDENCE.md)。

**端到端重渲染。** 还需 Linux、fontconfig 提供的 fc-match、可执行 soffice 的 LibreOffice 和对应字体，至少核对 Lato 与 Noto Sans CJK SC。记录的 Python、Office、字体摘要和依赖在 [预注册文件](records/preregistration.json) 的 environment 字段。输出路径必须是证据目录外尚未创建的新目录。完整重跑需执行 192 次编排和 96 次成品导出。

~~~sh
python3 -B reproduce.py replay --set main --case q04 --arm A --out ../crux-example
python3 -B reproduce.py replay --out ../crux-all
python3 -B -m unittest discover -s official/tests -v
~~~

重跑只读原始输入。comparison.jsonl 按成品记录场景、原生 PPTX、PNG 和非计时指标的差异。原始 PDF 一并保留，Office 生成的时间元数据不用于逐字节判等。相同环境的独立复现已核对 96 份场景、96 份 PPTX 和 122 张 PNG，全部一致。不同平台、字体或 Office 版本可能产生差异。工程未测试微软桌面版 PowerPoint。

**重建报告。** 已提供可直接阅读的 PDF。重建需要 fonttools 及本地 Noto Sans CJK SC、Lato、DM Mono。报告脚本包含本轮对应的中文解释，复用于新一轮时应重写解释和判断。

~~~sh
python3 -m pip install fonttools==4.61.1
python3 -B make_pdf.py ../CRUX-Pilot-01.pdf
~~~

## 如何理解路线选择

- A 的第 3 次检查有 4 题失败，第 4 次已修复。第 5、8 次又检查了分叉图和密集流程双页。控制组自主探索，使“指定多路线”的效果与“实际探索”的效果无法分开。
- B 对水务和站点上线两个场景实做三条路线，选择关系排布，融合行内信息和局部重点。第 4 次有 1 题失败。第 6 次还发现把正常路径误标成返回，自动检查未能识别这种语义风险。
- C 完成第 4 次检查后，独立评审比较了第 3、4 次的成品，水务选择较早的共轴区间图，站点保留同页条件。两张最终首页与所选快照逐字节一致。开发过程也有退步，在第 9、10、11 次检查共同覆盖的三题上，成功数依次为 3、1、3。第 10 次失败源于程序错误，不能据此声称审美先降后升。

部署真实开发策略前，值得在关键选择点冻结同一份候选和初判，随机分成有反馈与自行继续两路，重复独立开发并平衡展示顺序。安排实际受众回答审批条件、统计分母等具体问题，另测正确率、耗时和严重误解。

## 归档布局

- [prototype](prototype) 是共同工程，含输入契约、8 题开发集、导出器和独立检查器。
- [official](official) 含协议、抽样器、三组任务提示、盲评控制器、原统计程序和测试。
- [arms](arms) 保存各开发任务按次记录、可恢复源码和成品。B、C 的决策笔记在各自的 work 目录。
- [records/sealed](records/sealed) 保存三份最终源码及封条。[records/scored](records/scored) 保存 96 份正式结果。
- [records/blind](records/blind) 是实际评分包。[records/private](records/private) 沿用协调阶段的目录名，公开版只保留脱敏证据和已揭盲映射。请勿再将这些题目作为保密测试。
- [analysis](analysis) 提供独立汇总和逐题、逐调用 CSV。[provenance](provenance) 提供脱敏台账及复测记录。

材料来自虚构的业务任务。原创代码、文档与合成示例沿用仓库的 [MIT 许可](../../LICENSE)。依赖和字体遵循各自条款。幻灯片由 python-pptx 生成，保留其默认空白模板的打印设置与缩略图。PDF 使用 Lato、Noto Sans CJK SC、DM Mono 和 DejaVu Sans 字体子集。详见[证据说明](docs/EVIDENCE.md)。
