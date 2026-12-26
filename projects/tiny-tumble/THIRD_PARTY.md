# 第三方资源与授权

## 成品包含的第三方素材

| 资源 | 来源与版本 | 分发形式 | 许可 |
| --- | --- | --- | --- |
| 中文字体 | [Noto Sans CJK SC Bold](https://github.com/notofonts/noto-cjk) 2.004，简体中文字体面 | 重命名的 `assets/toy-bay-sc.woff2` 子集与 HTML 内嵌副本 | [SIL Open Font License 1.1](licenses/OFL-1.1.txt) |

原字体元数据标注 © 2014–2021 Adobe。Noto CJK 的 Debian 软件包另列 2010–2012 Google Corporation。两项声明和完整的 OFL 文本随源码及独立 HTML 一同分发。修改版主名称为 Toy Bay SC，保留原授权。仅提取游戏使用的字符，移除不需要的布局与提示信息，并转换为 WOFF2。字体及其修改版继续适用 OFL，不在项目 MIT 许可范围内。

## 原创内容

- 玩具碰撞、拖拽、交互、计分、回放、编辑器、两套绘制代码及着色器均由本项目实现。运行时没有打包第三方 JavaScript 库或引擎。
- 积木、窗户、时钟、风车、火箭、甜品等玩具由 `src/models.mjs` 和 `src/mesh.mjs` 生成。海湾、小咔鸭、气球由 `tools/art.py` 在 Blender 空场景中用几何体、程序化材质和灯光生成。没有下载外部网格、环境贴图、品牌图案或人物素材。
- 标题字和界面图标为本项目绘制的 SVG 路径。关卡缩略图及文档截图来自本游戏。图形中呈现的字体按上方说明处理。
- 游戏没有配乐或歌曲。短促的咔嗒、弹跳和碎屑音效由 Web Audio 在本地合成，不含录音采样。

## 仅用于开发的工具

Blender、Python、Node.js、Playwright、Chromium、Firefox、WebKit、Pillow、fontTools、Brotli、Prettier 和 Ruff 分别用于建模、构建、测试、素材加工或格式化。它们的可执行文件、源代码、包缓存及浏览器配置均不在发布包内。可选的 Python 开发依赖列于 `requirements-dev.txt`。
