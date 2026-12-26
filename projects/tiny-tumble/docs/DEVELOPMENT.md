# 开发与复现

## 只构建游戏

从仓库根目录进入 `projects/tiny-tumble`。如果使用单独打包的源码，解压后进入 `wanwu-chaiqian`。准备 Python 3.10 或更新版本，按需执行以下命令。

```sh
python3 tools/build.py
python3 tools/build.py --out dist/index.html
python3 tools/package.py
```

第一条命令生成 `dist/万物拆迁.html`。第二条适合将产物放入静态合集。第三条生成 `dist/万物拆迁-SOURCE.zip`，校验 ZIP，解压到全新的临时目录，使用隔离模式的 Python 重建，并逐字节对比成品。三条命令都只使用标准库，无需下载依赖，也不依赖本地 Git 历史。

- `tools/build.py` 将 `src/index.html` 的资源占位符替换成样式、SVG、内嵌图像、中文字体和经典脚本。所有路径从构建脚本的位置解析。独立 HTML 内含 MIT 和字体 OFL 全文。
- 源文件使用 ES 模块，便于浏览和单独测试。打包器只支持当前项目使用的相对路径具名导入，以及顶层 `export const`、`export function` 和 `export class`。新增模块需更新 `MODULES` 的依赖顺序，避免不同文件声明同名顶层变量。脚本内多行字符串不要依赖行首空格。
- `tools/package.py` 按公开文件清单和目录后缀收集文件，固定排序、归档路径与时间戳。不会收录仓库历史、构建目录、虚拟环境、缓存或本地测试会话。新增文件类型时请同步检查清单。
- 直接分发单个 HTML 即可。作为静态站点提供时请使用 UTF-8，并允许页面自带的内联样式、脚本和数据资源。游戏不调用第三方服务，也不需要服务器 API。HTML 里的内容安全策略禁用了外部连接。

## 代码地图

| 模块 | 修改入口 |
| --- | --- |
| `levels.mjs` | 七套玩具组合、配色、关卡提示、目标和星级手数 |
| `physics.mjs`、`math.mjs` | 平面玩具、圆珠和可旋转方块的碰撞、滑动、反弹、休眠和抓取 |
| `game.mjs` | 每局状态、一次性计分、跳跳星、华夫饼、撤销和只读回放 |
| `workshop.mjs` | 搭建网格、造型、颜色、图纸校验与点心车示例 |
| `camera.mjs`、`input.mjs` | 取景与反投影、拾取、手势识别、键盘操作 |
| `models.mjs`、`mesh.mjs` | 玩具的几何组合与共用网格 |
| `gl.mjs`、`cached.mjs` | WebGL 2 实例绘制、阴影，以及按造型缓存投影的 Canvas 2D 绘制 |
| `effects.mjs`、`sound.mjs` | 碎片、闪光、计分提示、搭建辅助线与合成音效 |
| `app.mjs`、`icons.mjs`、`style.css`、`index.html` | 页面状态、存储、菜单、图标和屏幕布局 |

## 运行规则

玩具在同一个平面上运动，坐标单位为格。每秒固定推进 120 个模拟步，屏幕刷新时消费积累的时间。触碰会唤醒整盘，在玩具持续安静时停止求解。激活后，接触点根据当时的位置和方向逐步求解。旋转的长方块可以同时有两个接触点，堆叠时保留上一帧的接触信息。取走星星块会给附近的玩具一次跳动。改变点按顺序、抓取位置或松手方向时，后续运动也会改变。

每次有效出手先保存快照，保留 24 手。物理状态、得分、事件序号和接触信息一起恢复。回放每 4 个模拟步采样一次，保留最近 9 秒模拟时间。拖动进度条会读取相邻两帧并插值。彩屑用事件时刻和随机种子重画，回放不会重新执行输入，也不会再次发奖。碎屑只作短时视觉反馈，主玩具之间才会互相碰撞。

编辑、关卡、自由试玩和回放分别使用 `edit`、`play`、`free`、`replay` 状态。对话框冻结局面。页面转入后台时暂停，恢复后由玩家决定何时继续。回放和试玩都保留进入前的数据。临时中断或禁用本地存储时仍可使用游戏，自动保存能力由暂停菜单提示。

`localStorage` 使用键 `toy-bay-v1`，保存成绩、收纳章、画面及音效偏好和一份搭建稿。`TOY1-` 图纸码只编码造型、色板编号、方向与半格坐标，每块占四个 36 进制字符。读取时检查长度、网格边界、重叠和往返一致性。改变造型编号、色板顺序或网格尺寸时需要兼容旧版图纸。

## 可选的开发环境

纯逻辑测试使用 Node.js 18 或更高版本，无 npm 依赖。浏览器检验、预览截图和美术再生成才用到下列可选开发工具。建议在独立 Python 环境中运行。

```sh
python3 -m pip install -r requirements-dev.txt
python3 -m playwright install chromium firefox webkit
node tests/simulation.mjs
STRESS=1 node tests/simulation.mjs
python3 tests/browser.py
python3 tests/other_browsers.py firefox
python3 tests/other_browsers.py webkit
```

Linux 上需要相应的浏览器运行库。可用 `CHROMIUM` 指定系统 Chromium 的路径，用 `TOY_TEST_BROWSER` 指定另两种引擎相应的 Playwright 可执行文件。浏览器测试会在 `.test-output/` 写入独立的调试页、截图和结果。可只运行指定组，例如 `python3 tests/browser.py gestures desktop release`。正式文件中不会包含测试句柄。测试条件和边界见[验证记录](TESTING.md)。

## 可选的素材再生成

成品构建使用 `assets/` 里的已处理素材。只有改动相应美术或中文文案时，才需要运行对应的生成器。

| 命令 | 输入和输出 |
| --- | --- |
| `sh tools/render.sh` | 使用 Blender 后台模式从 `tools/art.py` 构建并渲染海湾、小鸭和气球。中间 PNG 与日志写入 `.build/`，随后用 Pillow 处理为 WebP |
| `python3 tools/thumbnails.py` | 用相同的游戏模型与轻量绘制器生成关卡选择图集 `assets/thumbs.webp` |
| `python3 tools/font.py /path/to/NotoSansCJK-Bold.ttc` | 从源文件中收集所需用字，提取简体中文粗体，重命名后生成 `assets/toy-bay-sc.woff2` |
| `python3 tools/previews.py` | 构建成品，在离线 Chromium 中执行实际操作，生成两张独立 PNG 和 README 的四张 WebP 截图 |

本版使用 Blender 4.3.2 的 CPU 渲染。不同机器、渲染线程和编码器可能造成轻微像素差异。需要逐字节复现单文件时，请使用源码包内现成的资源。字体输入为 Noto Sans CJK SC Bold 2.004 所在的 TTC，第 2 号字体面，从 0 起计。参考输入 SHA-256 为 `faa5f3656a78b2e2d450d27fe8382c778bc2b6bb5ea29c986664a6a435056ceb`。字体输入全集无需随包发布，分发修改版时请保留[字体许可](../licenses/OFL-1.1.txt)和[来源说明](../THIRD_PARTY.md)。
