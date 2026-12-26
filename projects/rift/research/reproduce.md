# 复现实验

所有路径相对于项目根。运行脚本会更新本项目内同名生成物。如需保留原快照，请在解压副本中重建。仓库包含内置样本、协议、结果摘要、网页、原始脚本和样例。无在线数据获取步骤。

## 最小环境

已验证 Node.js 24.24.0、npm 11.21.3。核心库及构建使用 Node 内置功能，目标版本 18 以上。默认读入随包数据和执行快照，在没有 Python 和浏览器的机器上也可重新构建。

```sh
sha256sum -c research/protocol.sha256
npm test
npm run study
npm run build
node scripts/verify.js
```

保留本地协议的 SHA-256 用于核对文本是否曾被更改，不能证明时间先后或第三方预注册。筛选和迭代顺序见 [筛选依据](selection.md)。若要核对本地构建的 ZIP，在修改或重建任何文件前，进入解压目录运行 `sha256sum -c SHA256SUMS`。清单只收入包内，不对自身求摘要。

## 生成与依赖关系

| 命令 | 输入与输出 |
| --- | --- |
| `node tests/core.js` | 固定种子 640133，检查排序、单调性、独立扫描、穷举符号组合、删除子集、匹配与费用 |
| `node tests/ir.js` 与 `node tests/public.js` | 短码、错误输入、XML 转义、CSV 保护、公共 API 与所有 CLI 格式 |
| `node scripts/data.js` | 内置合成情境与最小 IR |
| `node scripts/screen.js` | 首轮合成样本、可见 SVG 解码、平均读数、30 张初版样例 |
| `node scripts/study.js` | 生成 480 个常规整数面板及 64 个反例面板，保存原始值、逐项结果和显示比较 |
| `node scripts/precision.js` | 新增 144 个三位小数面板，加入只做保序及联合映射的消融 |
| `node scripts/holdout.js` | 固定试验种子 913864271，60 个新面板。保存种子和整套构造代码 |
| `node tests/adaptive.js` | 使用直接生成的 G、P、S 检查极密情况下的坐标映射，不检验区间计算 |
| `node tests/round2.js` | 依赖 data/screen.json，第二轮折阶、事件扫描、核验槽、热图、表格和森林图双宽度解码 |
| `node tests/branch.js` | 依赖 data/screen.json，另生成 720 个输入，对每个可达结果做独立枚举 |
| `node scripts/transfer.js` | 读取有来源的 13 年月值快照，生成可导入的 months.json 与 192 项查询结果 |
| `node scripts/examples.js` | 写出五页 PPTX、两页合并 SVG、各页原图、短码 JSON 与 UTF-8 字节数表 |
| `node scripts/build.js` | 将 src、web、公开数据与指定结果内联为 dist/RIFT.html。所有脚本仅在构建时拼接 |

交付包已包含 data/screen.json、examples/mini.json 和各项摘要。因此第一次可以先 npm test。若从零开始清除所有生成数据，先运行 npm run study，再运行 npm test 与 npm run build。几何试验中的 table 直接从同一精确计算取值，零坐标错误是定义上的结果。它保留为等计算强对照。

## 可选环境与二次验证

请先完成上面的最小环境步骤。完整研究输入和 CSV 明细会在本地生成。

测试机为 Linux x86-64，Python 3.12.16，Playwright 1.62.0，Chromium 143.0.7499.0，WebKit WPE 26.5，以及 LibreOfficeDev 26.8.0.0.alpha0。引擎版本、字体、渲染缩放可能影响自动布局边界与像素值。正式 HTML 无需这些工具。复验时预装 Python 测试包和浏览器就可以离线运行。

```sh
python3 -m pip install -r requirements-dev.txt
python3 -m playwright install chromium webkit
python3 tests/schema.py
python3 tests/browser.py
RIFT_ENGINE=webkit python3 tests/browser.py
python3 tests/extremes.py
python3 tests/raster.py
python3 tests/slides.py
```

可通过 `RIFT_CHROME` 或 `RIFT_WEBKIT` 指向本地受支持的浏览器可执行文件。若 Playwright 默认 Chromium 不可用，Linux x86-64 上的本次复现还验证了下面的本地测试配置。二进制与缓存不随源码分发。

```sh
npm install --prefix .test-runtime --no-save --no-package-lock @sparticuz/chromium@143.0.4
node scripts/local-browser.js
PLAYWRIGHT_BROWSERS_PATH="$PWD/.test-runtime/pw" python3 -m playwright install webkit
```

- `tests/browser.py` 通过 file:// 打开成品。测试实际点击、触摸模拟、滚动、不同情境、原型、数据错误、特殊字符、撤销、文件下载与重新导入。使用离线模式并阻断 HTTP(S)。WebKit 的网络模拟会额外拦截本地文件，载入和 File.text() 两处仅保留 HTTP(S) 拦截。运行期间监听意外请求及 JavaScript 异常。
- 320、390、768、1440 为 CSS 视口宽度。触摸模拟使用前两个视口。使用单个浏览器、逐页执行。传入一个宽度如 `python3 tests/browser.py 390` 只调试对应视口，不覆盖四屏摘要。在 390 下逐一核验 40 行切换。测试使用随机合成作答流程，不保存模拟参与者记录，导出文件只在临时目录存在。
- `tests/extremes.py` 用键盘提交自定义数据，检查 5 组边界输入 × 3 个视口 × 6 个视图。主图外框检测允许相邻字框有极轻微的边缘交叠。超出 SVG 1 px、两个标签水平方向重叠超过 1 px 且垂直超过 3 px 时报告失败。它不能评估所有语言字体、字形内留白或实际可读性。
- `tests/raster.py` 从同一 HTML 的公开渲染模块批量产生 SVG，真实截图后由 Pillow 从像素采样。每条测试带高 15.4 px，DPR 为 1，保留原色、纹理与游标。T1 只检验有内部采样区的两种读窗。T6 对三种图使用同一条扫描线。它不是视力、色觉或图例学习测验。
- `tests/slides.py` 使用 python-pptx、XML 和 ZIP 读取样例，核对页码、独立形状、文本、无图片和画布边界。若 PATH 上有 soffice，另用临时配置运行 LibreOffice 并回读 PDF。未在 Microsoft PowerPoint 中验证。

## 参考分词计数

```sh
npm install --prefix .test-runtime/tokens --no-save --no-package-lock gpt-tokenizer@4.1.2
node scripts/tokens.js
```

不用任何模型 API，计数字段见 [结果说明](../results/README.md)。编码器为 o200k_base 和 cl100k_base。对照对象重复行名与列名，扁平数组保留四值固定布局。费用默认值与缺失编码规则不同，因此程序同时报告可读版和短码版。`pack` 只在长度缩短且数值往返安全时启用短码。它不保证对任意分词器减少 token。未计对方首次取得解码器的代价。

## 重建全部交付

```sh
npm run build
npm run report
node scripts/verify.js
npm run bundle
python3 tests/bundle.py
```

`npm run report` 根据结果快照生成 12 页独立可打印 HTML、PDF 和真实浏览器预览。报告使用系统中文字体，测试机安装 Noto Sans CJK SC。`scripts/print.py` 对每页的页脚留白和横向溢出设置断言。重新打印的 PDF 可能因日期、字体或渲染器而具有不同字节。

`npm run bundle` 采用白名单打包，排除临时浏览器、缓存、依赖目录和压缩包自身。`tests/bundle.py` 在独立临时路径验证每个 SHA-256 值，运行核心测试、研究脚本和构建，核对主 HTML、SVG、PPTX 与关键结果的字节一致性，再通过 file:// 打开解压副本的成品。若仅更改了文档或测试说明，可只做完整性和源码重建检查。不要把桌面内核模拟视作实体设备结果。
