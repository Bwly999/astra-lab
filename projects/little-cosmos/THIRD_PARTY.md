# 资源与第三方软件声明

## 随游戏分发的内容

本项目没有打包第三方 JavaScript、CSS 框架、字体、模型、照片、音乐、录音、纹理包或图标库。源代码和下表所列原创素材按仓库内的 [MIT 许可](LICENSE) 提供。单文件 HTML 的注释中也包含完整许可文本。

| 内容 | 来源与制作方式 |
| --- | --- |
| `art/nebula.webp` | `art/nebula.py` 从固定随机种子生成多尺度噪声、星际尘带、发射区与星点，无图片输入。 |
| `art/comet.webp` | `art/comet.py` 在 Blender 中从空场景建立不规则彗核、凹坑和冰晶，设置材质、灯光和相机后用 Cycles 渲染。由 `art/encode.py` 缩放并编码为含透明度的 WebP。 |
| 天体和特效 | `src/atlas.mjs` 与 `src/sky.mjs` 用数学函数和 Canvas 2D 生成球面细节、日冕、光晕、行星环、虚构黑洞、彗尾、星尘和碰撞效果。 |
| 标志、图标与场景缩略图 | `src/shell.html`、`src/icons.mjs` 中手工编写的 SVG 路径，以及 `src/atlas.mjs` 中的程序绘图。 |
| 关卡、文案与轨道初值 | 本项目编写的场景与交互逻辑。三星周期解由配套数值脚本求得。 |
| 声音 | `src/sound.mjs` 在用户开启后用 Web Audio 的短扫频、包络、程序噪声和滤波器生成单次音效。没有背景音乐、外部音源或采样文件。 |
| 预览图 | `scripts/preview.py` 截取游戏在浏览器中的实际渲染结果，文字使用运行环境已有的系统字体。 |

页面依赖浏览器原生 Canvas、Pointer Events、HTML 对话框等功能。CSS 使用系统字体回退序列，不加载或再分发字体文件。页面没有广告、遥测、联网接口或第三方服务。偏好、关卡徽记和手动存档仅尝试写入浏览器的本地存储。

## 外部开发工具

以下工具在开发、生成或测试时由开发者自行安装。归档只包含本项目脚本、原创输出与可选依赖的版本清单，不包含下列软件本体及其依赖包。各工具的许可和版权说明以相应发行包所附文件为准。

| 工具 | 本次使用版本 | 用途与许可信息 |
| --- | --- | --- |
| Python | 3.12.14 | 标准库完成构建、打包及归档检查。Python Software Foundation License。 |
| Node.js | 24.22.3 | 运行内置测试框架与三星初值脚本。Node.js 本体使用 MIT 许可，另有自带依赖声明。 |
| Blender 与 Cycles | Blender 4.3.2 | 仅用于离线建模和渲染。Blender 主程序采用 GNU GPL。 |
| NumPy 和 SciPy | 2.3.5、1.17.0 | 生成星云时的数组和插值计算。两个项目均采用 BSD 类型许可，各自发行包另有依赖声明。 |
| Pillow | 13.0.0 | 生成和编码美术资源。安装包标明 MIT-CMU。 |
| Playwright Python | 1.62.0 | 自动化浏览器交互与截图。Apache-2.0。 |
| Chromium 和 Firefox | 测试版本见[测试记录](docs/测试记录.md) | 独立测试浏览器，不随游戏、源码或预览图交付。 |

## 资源指纹

以下 SHA-256 值对应随源码分发的两张 WebP，方便核对构建输入。

```text
c72415c67f3b177d6b1d649ae17459047d7aaf27f7dcf26f33c615c0f04eb1b2  art/comet.webp
5962447df7f541852ac1eb09da14fcbe35981431ef3255f4b0e09c91a56643c6  art/nebula.webp
```
