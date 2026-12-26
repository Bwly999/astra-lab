# ASTRA 幻灯实验室

[离线设计竞技场](arena/index.html) · [编译器](compiler/README.md) · [Blender 模型工厂](blender/README.md) · [20 款设计的验证记录](arena/verification.md)

Build a six-slide, editable PowerPoint review from a synthetic case. Compare 20 designs offline. The selected palette and theme carry over to the deck. The three illustrations are generated locally with Blender.

![折叠手机、计算封装与电驱的原创概念模型](blender/previews/overview.jpg)

**案例结论**　 这份合成案例比较请求耗时，数值越低越好。常规请求明显变快，超大请求多耗时 0.40 ms。**超大请求待复测，暂不合并。**

| 请求类型 | 基线 | 候选 | 变化率 |
| --- | ---: | ---: | ---: |
| 常规请求 | 5.30 ms | 1.18 ms | −77.7% |
| 超大请求 | 1.00 ms | 1.40 ms | +40% |

变化率按“候选 ÷ 基线 − 1”计算，最多保留一位小数。两组没有给出流量权重，不能推断整体收益。第 3 页列出待验证假设，第 4 页是复测方案。实际压测和复测都不在本原型范围内。封面为原创计算封装概念图。

## 如何查看

只体验盲选时，下载并用浏览器打开 [arena/index.html](arena/index.html)。该文件含五套字体子集、全部布局与交互，可离线使用。

仓库保留了源码、输入与小型预览。完整模型、渲染图、PPTX、PDF 和 ZIP 由下方命令生成。构建后可按下面的方式打开成品。


- **手机**　`deliverables/Astra-Lab.html` 已内嵌 6 页预览、可下载的 PPTX、3 张 Blender 预览与设计竞技场。保存后用支持 JavaScript 的浏览器打开。点样页可查看原图，在大图里横向移动或选「适宽」。聊天预览器可能限制脚本或附件下载。
- **解压后**　打开 `deliverables/index.html`，保留相邻文件和 `preview/` 目录。此入口还能下载 PDF。ZIP 里用相对路径避免重复内嵌幻灯片。单文件手机入口与 ZIP 分开生成。
- **直接编辑**　`deliverables/Astra-Review.pptx` 包含原生文字、形状、图表、内嵌 XLSX 和表格。第 2 页可在图表中编辑数据，第 5 页的表格及旁注单独编辑。手动修改图表不会联动更新其他文本。封面图片可替换，模型与材质请打开 `blender/scenes/compute.blend` 编辑。
- **快速查看**　`deliverables/Astra-Review.pdf` 和 `deliverables/contact.png` 分别为 PDF 与六页总览。`arena/index.html` 可独立打开。静态预览使用 PNG 与 JPEG。

## 从偏好回到 PPTX

1. 打开「设计竞技场」，在 5 种构图 × 4 种风格中盲选。选择、平局或跳过都保存在当前浏览器的本地存储或内存中。个人排序只代表这次选择。
2. 点击「导出 JSON」，用下文的 `--votes` 参数读取。脚本核对案例、投票历史和 Elo 分数，在合格且投过票的方案中选择最高分。相同分数按清单顺序取第一项。
3. 当前转换范围是配色和编译器主题。`folio` 采用纸张主题，其余三种采用信号主题配合各自的色板。PPTX 保留原生条形图和六页结构。五种竞技场构图可以在网页中查看，暂未逐一转换成原生 PPTX 布局。

默认样例使用 `bars-scope`，即“毫秒标尺 · 夜航仪表”。这是演示预设。未用测试投票替用户作出选择。

## 在电脑上复现

从 `projects/ppt-visual-lab` 目录开始。使用 Node.js 20+、Python 3.10+、Blender 4.3.2、LibreOffice Impress（命令 `soffice`）和 Chromium。验证时安装了 Noto Sans/Serif CJK SC、Inter、Liberation Serif 和 DejaVu Sans Mono。字体差异会影响排版。

**1. 准备运行环境，重建并检查竞技场。** 预先安装依赖后，以下构建不需要联网。若已有 Chromium，可设置 `CHROMIUM` 和 `ARENA_CHROME` 指向该程序，并跳过 Playwright 的下载步骤。

~~~sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r docs/requirements.txt
python3 -m playwright install chromium
npm ci --prefix compiler
npm test --prefix compiler
python3 arena/build.py
python3 arena/verify.py
~~~

**2. 生成模型与图片。** 下面的命令会重新渲染三张透明 PNG，保存可编辑场景，再重新打开场景核对轮廓。CPU 渲染需要几分钟或更久。建议先另存手动修改过的同名输出。

~~~sh
(
  set -e
  cd blender
  for asset in compute fold drive
  do
    blender -b --factory-startup -t 5 --python-exit-code 1 -P factory.py -- "$asset"
  done
  python3 proof.py
  blender -b --factory-startup -t 5 --python-exit-code 1 -P reopen.py
  python3 verify.py
)
~~~

**3. 编译六页演示稿，检查原生对象、数字、预览与下载。** 只改主题时可以跳过前两步，复用当前目录的已生成文件。

~~~sh
python3 docs/workflow.py
python3 docs/test_guards.py
~~~

已有 Chromium 时可设置环境变量 `CHROMIUM` 为可执行文件的完整路径。`SOFFICE` 和 `PYTHON` 分别指定编译器使用的 Office 与 Python 可执行程序。依赖齐备后，构建和查看均可离线进行。

~~~sh
python3 docs/workflow.py --design bars-folio
python3 docs/workflow.py --votes arena-export.json
~~~

第二条命令假设已将自己的偏好文件保存为本目录下的 `arena-export.json`。两个选项任选一个。命令在临时目录构建，通过校验后替换 `deliverables/` 下同名输出。不同版本请另存。`--no-zip` 跳过归档，`--no-browser` 仅用于没有浏览器的环境，生成的检查报告将不含浏览器结果。

## 文件与验证

| 文件 | 用途 |
| --- | --- |
| `docs/case.json`、`docs/review.js` | 合成数据基准和六页语义稿。更换案例还须同步竞技场独立基准、结论与测试。 |
| `docs/workflow.py`、`docs/preference.py` | 核对三方输入，应用主题，编译并生成离线入口和压缩包。 |
| `docs/portal.html` | 入口模板，浏览成品请用 `deliverables/index.html`。 |
| `compiler/` | 布局引擎、PPTX 导出和 LibreOffice 复核。模块自己的 `example.js` 为另一份扩展示例。 |
| `blender/` | 生成三个场景、透明 PNG 与 JPEG 的配置和工厂脚本。复用时参阅模块 README。 |
| `arena/` | 20 款设计的源码、字体内嵌网页、方案清单与校验脚本。 |
| `deliverables/intent.json`、`scene.json` | 六页语义输入与计算后的布局、主题和坐标。 |
| `deliverables/manifest.json`、`audit.json` | 输出文件哈希、原生对象数量、渲染检查与版面调整。 |
| `deliverables/checks.json` | 图片字节与像素密度、工作簿和图表比对、编辑回读、可见文字及离线浏览器检查。 |

`docs/check_deck.py` 用 python-pptx 在内存副本中改写文字、形状颜色、表格单元格与图表数值，重新打开检查缓存和工作簿。匹配 SHA-256 确认 PNG 未被重采样。压缩比例为 PNG 文件字节数除以解码后的 RGBA 字节数。`docs/check_portal.py` 用隔离的浏览器上下文验证本地链接、下载内容、翻页、放大、竞技场全部 20 张图的可见文字、投票导出和撤销。测试不会写入个人投票历史。

**验证边界**　渲染来自 LibreOffice。浏览器使用 Chromium 的桌面与移动视口。尚未在 Microsoft PowerPoint 或 Android 实机上验证。文件结构与文字检查无法排除不同字体、客户端和图形渲染器产生的全部差异。


## 许可

原创代码、说明、合成案例和原创模型使用 [MIT 许可](LICENSE)。竞技场内嵌的五个字体子集保留各自的版权声明，依 [SIL Open Font License 1.1](arena/src/OFL.txt) 分发。Blender、LibreOffice、运行库与系统字体分别按各自许可安装。
