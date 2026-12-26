# 宇宙造物主 · Cosmic Creator

在一片空白的星空中放两颗太阳，等它们开始互绕，再把彗星拖向双星之间的缝隙。换个发射角度，彗星可能飞走、撞上恒星，或被这对双星暂时留住。

这是一款手机触屏优先、也支持键鼠的中文引力沙盒。八个自由星系和八关挑战共用一套实时二维多体模拟。可暂停布置、预测发射轨迹、改变速度、追踪天体，也可以隐藏界面静静观星。

## 直接玩

下载 `Cosmic-Creator.html`，保留 `.html` 后缀，用支持 JavaScript 的现代浏览器打开。图像、样式、程序和 MIT 许可都在这一个文件里。运行时无需安装、登录、联网或启动服务器。

- 轻点空处放置行星，按住拖动设置速度，松手发射。拖到底部可取消。
- 点左上角的星系名换场景或保存。想从零开始，选择「空白宇宙」。
- 点右上角「挑战」任选一关。退出时会回到先前的沙盒。
- 再点一次当前工具可改设置。再点一次「观察」可清屏，轻点星空恢复界面。
- 右上角问号内有玩法、正俯视、天体名称和减少光效动画等设置。

部分手机的文件预览器会禁用网页脚本。遇到这种情况，请改用允许执行本地 HTML 的浏览器。存档取决于当前浏览器对本地文件的存储权限，受限时只能在当前页面会话内使用。

[中文玩法指南](docs/玩法指南.md) · [物理模型与边界](docs/物理模型.md) · [测试记录](docs/测试记录.md) · [发布说明](RELEASE.md)

## 从源码生成单文件

需要 Python 3.10 或更新版本。两张原创 WebP 已随源码保存。构建仅使用 Python 标准库，在项目根目录运行以下命令。

```sh
python3 scripts/build.py
```

打开生成的 `dist/Cosmic-Creator.html`。修改源码后重新运行同一命令即可。`src/shell.html` 是带占位符的输入模板。需要同时打包公开源码时，运行 `python3 scripts/package.py`，会一并生成 `dist/Cosmic-Creator-SOURCE.zip`。`python3 tests/release.py` 会在临时目录解压重建，核对成品字节和归档内容。

## 项目结构

| 位置 | 职责 |
| --- | --- |
| `src/dynamics.mjs` | 两两引力、自适应子步、轨迹缓存、连续接触、合并、星尘 |
| `src/scenes.mjs` | 八个自由星系的初值和反向积分生成的初始轨迹 |
| `src/challenges.mjs`、`src/forecast.mjs` | 挑战状态机、计量规则与副本预演 |
| `src/game.mjs` | 时间推进、撤销、重做、进出关卡、存档校验 |
| `src/camera.mjs`、`src/input.mjs` | 坐标投影、选取、单指拖动、双指变换和鼠标控制 |
| `src/atlas.mjs`、`src/sky.mjs` | 原创球面纹理、光晕、星环、彗尾、画布分层和特效 |
| `src/app.mjs`、`src/panels.mjs`、`src/icons.mjs`、`src/sound.mjs` | 主循环、界面、手绘图标和默认关闭的短音效 |
| `src/shell.html`、`src/*.css` | 页面骨架、界面样式与横竖屏适配 |
| `art/` | 原创资源和可重跑的 Blender、Python 生成器 |
| `scripts/`、`tests/` | 构建、打包、浏览器截图、初值求解和验证 |

模块使用单行具名导入和具名导出。构建器按 `scripts/build.py` 中的 `MODS` 顺序合并为一个严格模式闭包。新增模块时将依赖排在前面，避免重名的模块顶层声明。

## 验证和截图

物理与游戏状态测试使用 Node.js 内置测试器，无 npm 依赖。建议 Node.js 22 或更新版本。

```sh
node --test tests/*.test.mjs
node scripts/find-eight.mjs
```

浏览器测试和截图可选。建议在独立 Python 虚拟环境内装入开发工具。首次安装这些工具可能需要联网，成品在测试期间始终以离线浏览器上下文运行。

```sh
python3 -m pip install -r requirements-test.txt
python3 -m playwright install chromium firefox
python3 tests/browser.py --suite all --device both --capture
python3 tests/browser.py --engine firefox --source file --device desktop --suite all
python3 scripts/preview.py
```

默认优先使用环境变量 `CHROMIUM` 指定的可执行文件，其次使用系统 `chromium`，再回退至 Playwright 管理的 Chromium。浏览器日志打印到终端，测试图输出到 `test-results/`，两张正式预览图输出到 `dist/`。测试使用正常运行的页面时钟。预览脚本单独控制浏览器时钟以便复现构图，仍然运行原游戏。

## 可选的美术重建

常规构建可跳过此步骤。如果想调整彗核材质或星云纹理，可用 Blender 4.3.2 与下列命令重新生成素材。

```sh
python3 -m pip install -r requirements-art.txt
blender -b --factory-startup -t 4 --python-exit-code 1 --python art/comet.py -- dist/comet.png
python3 art/encode.py
python3 art/nebula.py
python3 scripts/build.py
```

美术重建会改写 `art/` 下的两个 WebP 文件。不同的渲染器、浮点环境或 WebP 编码器可能带来少量差异。使用归档中的 WebP 可直接复现发布 HTML。

## 许可

游戏代码、原创素材、脚本及文档按 [MIT License](LICENSE) 发布。外部开发工具及资源清单见 [THIRD_PARTY.md](THIRD_PARTY.md)。
