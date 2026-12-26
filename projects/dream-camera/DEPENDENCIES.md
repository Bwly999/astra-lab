# 工程依赖与素材入口

在解压后的 dream-camera 目录运行 `python3 build.py`，输出同目录的 `dream-camera.html`。要保留随包交付的文件，可运行 `python3 build.py ../rebuilt.html`。构建只用 Python 标准库，原环境为 Python 3.12.14。浏览器运行只需要这份 HTML，全部素材已内嵌。Three.js r160 随包提供，构建期间无需下载。

| 可选工作 | 工具和输入 |
| --- | --- |
| 打开或修改模型 | Blender 4.3.2，打开 `assets/Dream-Objects.blend`。鲸、月蛾、黄铜相机、阅读椅分属四个集合。脚本 `tools/sculpt.py` 以程序重建工程与四个同名 DCM 网格，运行会覆盖对应文件 |
| 修改天空、海面、纹理和房间 | `src/engine.js` 中的 GLSL 和程序几何，`src/art.js`、`src/worlds.js` 的造型与布景。贴图在运行时生成 |
| 环境声与音效 | src/sound.js 使用 Web Audio 合成，无需音频文件。 |
| 生成标题 | fontTools 4.61.1 及 Noto Serif CJK SC Bold。字体路径在 `tools/lettering.py` 里。现有 SVG 无需重做 |
| 文档和浏览器辅助脚本 | Python Playwright 1.62.0、Chromium 156.0.8078.79、Noto Sans 与 Serif CJK SC。默认浏览器程序路径为 `/usr/bin/chromium`，可用环境变量 `CHROMIUM` 指定。原有自动检查按隔离的 Linux 工作环境配置，只用于本地可信文件 |
