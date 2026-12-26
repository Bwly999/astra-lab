# 开发与复现

## 生成独立 HTML

源码包解压后，先进入 `cat-burglar/`。下列命令以项目根目录为工作目录。普通构建只用 Python 3.10+ 标准库和随附的成品图，无需安装 Blender、Node.js 或联网。

```sh
python3 tools/build.py
python3 tools/build.py -o build/second.html
cmp dist/猫猫大盗.html build/second.html
```

在 Windows 可用 `py -3` 运行脚本，用 `fc.exe /b` 比较文件。保留完整的 UTF-8 文件名与 LF 换行能减少跨平台差异。

`tools/build.py` 将具名模块按依赖顺序编入一个私有作用域，把图集、两幅封面、六个场景、关卡、矢量图、样式、许可和程序写进一个 HTML。模块只使用相对路径和具名导入，不能直接引入第三方包、动态导入或默认导出。引入新模块时同步更新 `MODULES`，保证顶层名称唯一。

浏览器仅需执行内联脚本，支持 WebP、Canvas 2D、Pointer Events 和现代 CSS。内容安全策略默认拒绝资源加载，图片使用 `data:`。Web Audio 不可用时静音运行。本地存档键为 `cat-burglar.v1`，存储被拒绝时使用本次打开期间的内存进度。没有服务器、账号、埋点、外部字体或远程素材。

## 代码地图

| 文件 | 职责 |
| --- | --- |
| `src/levels.json` | 每个房间的桌面、玩具波次、纸箱、巡查点和通关条件。 |
| `src/geometry.mjs` | 正交投影、屏幕逆投影、桌面查询、活动边界和朝向。 |
| `src/simulation.mjs` | 纯逻辑的 `Run`，含猫的动作、视线、物理、关卡状态、星星、金箱和升级。没有 DOM 依赖。 |
| `src/scene.mjs` | 绘制角色与物件，处理点击命中、落点预览、视觉提示、阴影与特效。 |
| `src/input.mjs` | 多点触控、摇杆、拖动和键盘。新移动指令会撤销自动前往目标。 |
| `src/app.mjs` | 图像加载、时间累积、事件分发、存档、界面和后台暂停。 |
| `src/panels.mjs` | 选关、自由模式、帮助、暂停、升级和结算。 |
| `src/sound.mjs` | 用 Web Audio 即时合成短音效，首次交互后启用。 |
| `src/index.html`、`style.css`、`*.svg` | 页面模板、响应式布局、矢量标志与按钮。 |

### 新增或调整房间

房间和游戏逻辑共享右手坐标系，Z 轴向上。方位角从负 Y 轴朝正 X 轴增加。摄影机方位角 30°，仰角 38°。场景的正交取景范围是 13.6 × 12.1 个世界单位，地面中心相对屏幕中心下移 1.23 个单位。

- `tables` 每项为 `[中心 x, 中心 y, 宽, 深, 台面高度, 家具样式]`。`art/rooms.py` 与游戏读取同一份数据，改动桌面后须重渲染对应房间。
- `waves` 含一轮或多轮玩具，每件为 `[种类, x, y]`，初始点必须在台面内。`start` 和 `boxes` 使用地面坐标。沿途可跳上台面，主动点箱子才会藏进去。
- `route` 各站为 `[x, y, 朝向弧度]`。主人轮流读书、预警、巡视、走到下一站。`rest`、`warn`、`look` 以秒计，`fov` 和 `sweep` 以度计。喵叫会让主人转向叫声发生时的位置。
- `rule` 依次使用 `clear`、`hide`、`pose`、`call`、`pair`、`double`。`time` 是总时限，`par` 是速度星目标。加入额外关卡时，更新场景脚本、渲染任务、测试路线、源包清单与选关布局。存档按房间顺序保存，已有房间不要直接换序。

逻辑每秒推进 120 个固定步。渲染使用 `requestAnimationFrame`，恢复前台时清空上一帧时间，单次补算上限为 125 毫秒。第一条有效指令前可以查看场景。最后一个目标达成后冻结计时、主人和警觉，等待投出的玩具结算。同一局只发一次奖励。单局的能力值在新建 `Run` 时从存档读取。

拖动预览和发射速度共享 `shotPlan`。离手后积分计算重力、阻尼、自旋和碰撞，材质决定反弹与滚动。箱口判定使用下降穿越高度，预览不会预知途中与移动玩具的碰撞。静态房间单独显示，动态层以 Canvas 2D 合成。画布按设备像素比和总像素预算取较小值，降低高分屏的逐帧开销。

## 从几何体重渲染美术（可选）

`art/` 的 Python 脚本是可编辑的建模源。`studio.py` 提供几何、摄影机、灯光与材质。`marmalade.py`、`roommate.py` 和 `toys.py` 生成角色与物件。`interior.py`、`sets.py` 和 `rooms.py` 搭建室内，`cover.py` 负责两种画面比例的封面。源包不需要额外的 `.blend`、贴图或模型库。

已经使用 Linux x86-64、Blender 4.3.2 的 Cycles CPU 渲染器、CPython 3.12 以及 `art/requirements.txt` 所列版本运行。Blender 执行建模和渲染脚本，系统侧的独立 Python 环境负责降噪、图集与编码。建议先为后处理创建虚拟环境。

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r art/requirements.txt
.venv/bin/python tools/render.py --threads 4
python3 tools/build.py --assets build/art -o build/rebaked.html
```

Blender 需要在 PATH 内，或传入 `--blender /path/to/blender`。`--frames` 指定中间 PNG 和渲染日志目录，默认 `build/frames`。`--output` 指定成品目录，默认 `build/art`。原始 `assets/` 不会被自动覆盖。只改一间房时，先复制其余成品，便可单独重渲染，再组装完整的 HTML。

```sh
mkdir -p build/art
cp assets/* build/art/
.venv/bin/python tools/render.py --only room2
.venv/bin/python tools/render.py --pack-only --only room2
python3 tools/build.py --assets build/art -o build/room-test.html
```

`--pack-only` 复用已有 PNG。`--only` 可选 `cat tao toys room0 room1 room2 room3 room4 room5 cover0 cover1`。快速检查小猫造型也可单独运行下面的命令。

```sh
mkdir -p build
blender -b --factory-startup --python-exit-code 1 -P art/study.py -- "$PWD/build/study.png"
```

`actors.py` 生成多角度身体、面部、爪子、鞋子等部件。`pack.py` 记录裁切位置和锚点，`scene.mjs` 用实际姿态合成每一帧。`export.py` 输出房间和封面。更换 CPU、Blender、降噪器或 WebP 编码器版本可能改变少量像素与文件字节。要复现发布版 HTML，请直接使用源包里的 `assets/`。

## 验证

第一组检查不需要浏览器。逻辑测试推荐 Node.js 20+，发布时使用 Node.js 24。

```sh
python3 tools/build.py
python3 tests/portable.py
node --test tests/logic.test.mjs
```

`portable.py` 检查构建可重复性、许可、资源、CSP、图集坐标和内联脚本语法，还会解压源码包，在空目录中重建 HTML 和 ZIP 并逐字节比较。

`logic.test.mjs` 检查巡查、失败、时间边界、升级、花房回退、两轮阁楼及自由补货。测试包含 352 组起点与玩具的拍落及补拍、65 种玩具与箱子的投掷轨迹、96,000 步可复现的随机输入，以及 64 种升级组合下的普通三星与全投箱三星路线。

以下脚本需要 Python 的 Playwright 包和对应的浏览器，开发中使用 Playwright 1.62.0。系统已有浏览器时可用 `CHROMIUM_BIN` 或 `WEBKIT_BIN` 指向兼容的可执行文件。第一次安装测试依赖时可能需要网络，这些依赖不会进入游戏。

```sh
python3 -m pip install playwright==1.62.0
python3 -m playwright install chromium webkit
for engine in chromium webkit
do
  python3 tests/browser.py --engine "$engine"
  python3 tests/audio.py --engine "$engine"
  python3 tests/layout.py --engine "$engine"
  python3 tests/playthrough.py --engine "$engine"
  python3 tests/playthrough.py --engine "$engine" --desktop
  python3 tests/realtime.py --engine "$engine"
done
python3 tests/browser.py --engine chromium --only sizes
python3 tests/playthrough.py --engine chromium --deliveries
python3 tests/playthrough.py --engine webkit --desktop --deliveries
python3 tests/capture.py --engine chromium --shots build/screenshots
```

- `browser.py` 用浏览器输入事件完成六关、金箱、被抓、超时、暂停和重开等操作。该脚本只替换测试页的动画时钟，按预设时机发出玩家操作，无须改写游戏存档或关卡状态。`routes.json` 和 `medals.json` 的每条指令由秒数和操作组成，数字表示玩具索引，数对表示从玩具划到指定箱子。Chromium 还检查双指控制和中断手势。
- `layout.py` 检查 22 组触屏与 7 组桌面尺寸，并确认投影到屏幕上的目标位置可点。`capture.py` 通过正常游玩截取横屏和竖屏画面。
- `browser.py --only sizes` 在 5 组额外尺寸下重跑完整挑战。`audio.py` 用浏览器的离线音频上下文渲染单个效果，验证信号、峰值、结束后的静音与音效开关。
- `playthrough.py` 使用浏览器原生时钟，从界面读出进度及主人状态，按情况发出真实操作。加上 `--deliveries` 后，逐一拖动 37 件玩具并检查六枚徽章。触摸拖动使用 Chromium，鼠标拖动适用于两种引擎。
- `realtime.py` 在连续拍玩具时采样动画帧间隔，验证暂停、重开和横竖屏切换。采样结果反映该机器上的浏览器调度，不能代表具体手机的帧率。
- 默认将独立 HTML 直接载入断网浏览器上下文。需要持久存储的检查用 Playwright 拦截所有请求，在内存中返回唯一的测试文档并拒绝其他路径。没有启动服务器。测试会核对页面请求列表与脚本错误。实际手机文件管理器和浏览器的本地脚本、存储权限还应单独确认。

## 打包

运行 `python3 tools/package.py` 可生成 `dist/SOURCE.zip`，内部只有 `cat-burglar/` 一层项目目录。打包使用显式文件清单和固定时间，不读取 Git 历史、用户目录、缓存、安装环境或中间产物。新增源码或美术时请同步更新 `tools/package.py` 的 `MEMBERS`。
