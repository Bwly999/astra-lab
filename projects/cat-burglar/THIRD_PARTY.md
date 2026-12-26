# 资源与许可声明

## 随游戏发布的内容

《猫猫大盗》的游戏代码、关卡、图形和音效程序由本项目原创，随 [MIT 许可](LICENSE) 发布。独立 HTML 内嵌许可全文，源码包保留同一份许可。

| 内容 | 来源与制作过程 |
| --- | --- |
| 猫、主人、玩具与纸箱 | `art/marmalade.py`、`art/roommate.py`、`art/toys.py` 创建几何、颜色和材质。`art/actors.py` 渲染各视角，`art/pack.py` 排成三张图集，记录各部件定位数据。 |
| 六间房和两种封面构图 | `art/studio.py`、`art/interior.py`、`art/sets.py`、`art/rooms.py`、`art/cover.py` 创建场景、家具、灯光和相机。木纹、织物、植物、装饰画和窗外造景均由几何或程序材质生成。 |
| 图集与房间成品 | `assets/` 内的 WebP 与 JSON 由上述脚本和 `art/finish.py`、`art/export.py` 生成。 |
| 标题、猫脸图标和操作图标 | `src/title.svg`、`src/favicon.svg`、`src/icons.svg` 为项目内绘制的矢量路径。 |
| 交互音效 | `src/sound.mjs` 通过 Web Audio 的振荡器、噪声、滤波和音量包络合成短音效，包括猫叫、纸张、碰撞与按钮反馈。无音乐、采样录音或外部音频。 |
| 预览图与说明截图 | 由实际运行的本游戏界面截取。说明中的 WebP 仅作缩放与编码。 |

**第三方游戏资源清单为空。** 游戏没有打包第三方模型、插画、照片、贴图、音频、游戏引擎、脚本库、外部字体文件或广告与分析组件。界面文字由玩家设备已安装的系统字体显示。浏览器提供 Canvas 2D、Web Audio、Pointer Events 与本地存储等标准功能。

## 仅在开发时使用的工具

以下软件均由开发者在本机单独安装。此项目没有复制其可执行文件、库、扩展、示例资产或安装缓存。相关工具及依赖的许可仍分别适用于这些工具本身。

- Python 标准库构建 HTML 和 ZIP。Node.js 的内置测试运行器验证游戏逻辑。
- Blender 与 Cycles 执行原创建模及渲染脚本。Pillow、NumPy、OIDN 的 Python 绑定用于后处理和图集导出。重新渲染时所需版本列于 `art/requirements.txt`。
- Playwright、Chromium 与 WebKit 用于浏览器验证及截图。ImageMagick 用于将文档截图缩放为 WebP。Ruff 与 Prettier 仅用于整理代码。

项目无需安装或下载上述开发工具即可游玩。若要再发布本项目的原始内容，请按 [LICENSE](LICENSE) 保留版权与许可声明。
