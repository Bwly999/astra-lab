# Astra 创意工程评测

[English](README.md) · [任务清单](astra/manifest.json) · [评测方法](docs/protocol.md) · [相关研究](docs/related-work.md) · [运行安全](SECURITY.md)

柱状图上的数字都对，柱子却画长了，能发现吗？场地方案看起来很有说服力，却选了不符合无障碍要求的地点，能发现吗？

这套评测用 **10 个原创任务**检验智能体实际交付的作品。每题提交一个独立的 HTML 文件。浏览器会更换输入、操作控件，核对渲染出来的几何形状、像素、文字和部分无障碍语义。功能、数据正确性、无障碍检查分别计分。视觉完成度、实用性和原创性由人工根据各题的评分锚点判断。

![参考作品的离线报告，展示海报、救援游戏和三维器物](docs/evidence/gallery.png)

*图中是项目自带的参考实现。没有进行模型对比，也没有收集真人评分。*

## 快速体验

使用 Python 3.11 或更高版本。首次安装需要下载依赖和浏览器，此后可以离线评测。无需模型 API、付费服务或本地服务器。

~~~sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m playwright install chromium --only-shell
python -m astra verify
python -m astra demo --controls -o out/demo
~~~

直接打开 **`out/demo/index.html`**。点击作品切换输入、查看交互过程、逐项检查结果。展开控制实验可对照参考作品与修改后的截图。`out/demo/review.html` 是可单独发送的评审文件，其中隐藏提交者信息和自动评分。

执行 `python -m astra pack out/demo/report.json -o out/gallery.html` 可以把作品图集、控制实验和可下载的评审文件打包到一个离线 HTML 页面，方便传阅。

运行 `python tools/make_kit.py out/demo -o out/kit`，再打开 **`out/kit/START-HERE.html`**，就能从中英双语首页打开示例和评测报告。体验包还附带空白提交目录和只含十份题面的压缩包，解压后可离线使用。

Windows 下可用 `.venv\Scripts\Activate.ps1` 激活环境。精简版 Linux 可能需要先安装 [Playwright 系统依赖](https://playwright.dev/python/docs/browsers#install-system-dependencies)。已有 Chromium 时，演示命令可使用 `--browser` 指定可执行文件。每次运行请使用新的输出目录。

只想看作品也可以直接在本地打开 [救援游戏](examples/reference/ferry/index.html) 或 [三页决策演示](examples/reference/briefing/index.html)，无需安装 Python。

## 任务一览

| 任务 | 要交付的作品 | 主要验收点 |
| --- | --- | --- |
| [afterlight](astra/tasks/afterlight/task.json) | 夜场海报 | 排版层级、图形独立可见、跨午夜时间 |
| [marks](astra/tasks/marks/task.json) | 湿地导视图标 | 单色印刷、缩至 24 像素仍可区分 |
| [tide](astra/tasks/tide/task.json) | 潮位简报 | 正负值、缺测、误差区间和图形比例 |
| [relay](astra/tasks/relay/task.json) | 工序依赖图 | 箭头方向、避让、关键路径与总时间 |
| [briefing](astra/tasks/briefing/task.json) | 三页方案演示 | 预算与无障碍约束、并列决策、无可行场地 |
| [ferry](astra/tasks/ferry/task.json) | 回合制救援游戏 | 自动规划救援、拒绝非法操作、通关和撤销 |
| [press](astra/tasks/press/task.json) | 印刷排版工具 | 数量编辑、油墨和版面限制、实际重绘 |
| [vessel](astra/tasks/vessel/task.json) | 参数化陶器模型 | 网格闭合、体积和旋转后的投影一致性 |
| [loom](astra/tasks/loom/task.json) | 可平铺织物图案 | 随机种子复现、接缝、调色板和实际像素 |
| [salvage](astra/tasks/salvage/task.json) | 种子库数据清理工具 | 重复记录、异常输入、排序与出错恢复 |

## 评测自己的模型输出

~~~sh
python -m astra prepare out/entry --task briefing --task tide
~~~

把生成的两个 `prompt.md` 分别交给智能体。每个任务目录下应当有一个 `index.html`。在 `out/entry/run.json` 里如实填写模型版本、工具、预算和尝试次数，不要写入密钥、私人资料或机器路径。省略 `--task` 会准备全部十题。建议评测期间让被测智能体只能读取题面和输入数据。

~~~sh
python -m astra inspect out/entry
docker build -t astra-worker:1.0.0 .
python -m astra evaluate out/entry --engine docker -o out/run
python -m astra audit out/run/report.json
~~~

`inspect` 只检查文件。`evaluate` 默认使用提前构建的容器，容器不可用时会停止。只有经过人工审查且可信的代码才能用 `--trusted-local` 在宿主机执行。容器也有边界，详见[隔离说明](SECURITY.md)。

可以在冻结提交后为 `evaluate` 加上 `--challenge-seed 1337`，让每题第二组输入发生可复现的变化。比较优化前后版本时请使用相同的题目、种子和运行环境。

~~~sh
python -m astra compare out/before/report.json out/after/report.json
python -m astra reviews out/run/report.json reviewer-a.json reviewer-b.json
~~~

人工评审采用 0、2、4 分锚点，1 和 3 分用于中间水平。证据不足时留空。导出评审文件后再汇总，工具会区分未评分和 0 分。每位评审使用不同化名，工具无法确认评审之间是否独立。

## 示例结果如何理解

[本次校准记录](docs/evidence/calibration.json)中，参考实现通过了 378 项检查。10 个故意改坏的版本共触发 44 项失败。例如把柱形长度放大 14% 而保留原数字，三组输入的几何检查都会失败。[控制实验详情](docs/controls.md)

我们还为同一个海报任务写了[另一份原创实现](examples/alternate/afterlight/index.html)。它的排版、字体和图案都与主示例不同，用来检查评测是否允许多种有效设计。[复现步骤](examples/README.md#two-ways-to-answer-one-brief)

这些数字用于验证评测工具本身。题目和参考答案均公开，自动检查无法排除背题或刻意绕过，也不能替代审美判断。项目不合并总分，不声称有独立真人测评，也不推算 Elo。

[提交与报告格式](docs/usage.md) · [研究设计](docs/study-design.md) · [贡献指南](CONTRIBUTING.md) · [MIT 许可](LICENSE)
