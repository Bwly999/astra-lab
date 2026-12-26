# 第三方组件

游戏内的房间、人物、机械、布景、标志、动画、剧本和声效由本项目制作。原始代码、美术与文字授权见 [MIT 许可](../LICENSE)。

| 随游戏发行的组件 | 用途 | 许可 |
| --- | --- | --- |
| [Three.js r174](https://github.com/mrdoob/three.js/tree/r174) | 场景图、WebGL 2、GLTFLoader 和数学工具 | [MIT](three-LICENSE.txt) |
| [fflate 0.8.2](https://github.com/101arrowz/fflate/tree/v0.8.2) | 浏览器没有原生 gzip 解压时的兼容路径 | [MIT](fflate-LICENSE.txt) |
| [Noto Serif CJK SC Bold](https://github.com/notofonts/noto-cjk) | 标题、美术字和附牌。用 fontTools 裁出本作所需字形并改名为 Harbour Display | [SIL OFL 1.1](OFL.txt) |

三个许可均内嵌在独立 HTML 的注释中。Harbour Display 字体文件沿用 OFL 1.1。其余系统界面字体由设备提供。

Blender、esbuild、FFmpeg、Chromium、Playwright 和 fontTools 是制作或验收工具。离线发行包不附带这些工具的可执行文件或安装缓存。
