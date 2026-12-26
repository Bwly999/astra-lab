# 展柜与遗址的制作记录

## 工程入口

发行版使用 Blender 4.3.2。下方命令会在 `art/scenes/` 生成四份独立的可编辑工程。仓库直接提供游戏所需的 GLB、场景图和建模源码。各工程有独立相机、材质节点和场景灯光，不需要链接外部模型、字体或纹理。工程中未嵌入 Python 文本，渲染路径为工程旁的 `renders` 子目录。

从本项目目录运行。以下命令跳过耗时的图片渲染，并重新生成六件 GLB。手工修改过的同名文件请先另存。

```sh
blender -b -t 2 --factory-startup --disable-autoexec --python-exit-code 1 -P art/expedition.py -- arrival 1920 44 save no-render
blender -b -t 2 --factory-startup --disable-autoexec --python-exit-code 1 -P art/expedition.py -- survey 1560 34 save no-render
blender -b -t 2 --factory-startup --disable-autoexec --python-exit-code 1 -P art/expedition.py -- wake 1560 36 save no-render
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 -P art/relics.py -- save
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 -P art/pack.py
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 -P tests/reopen.py
```

| 工程 | 内容 | 画幅 | Cycles 采样上限 |
| --- | --- | --- | --- |
| `arrival.blend` | 黑日、环台、披风考古员和退潮栈桥 | 1920 × 1200 | 44 |
| `survey.blend` | 六个现场所在的遗址，正交取景 | 1560 × 1123 | 34 |
| `wake.blend` | 同一片湾区的历史复原图，含结局信息 | 1560 × 975 | 36 |
| `relics.blend` | 六件立体器物，可单独选择编辑 | 1160 × 760 | 32 |

[forge.py](../art/forge.py) 提供分组网格、切角盒、杆件、嵌条、环带、曲面、相机和材质节点工具。[expedition.py](../art/expedition.py) 用这些部件生成不同时间和视角的海湾，包含海面、石柱群、仪器、索具、人物、鸟群、屋船和天空。地图使用实景投影。脚本将六处三维坐标投影到相机，输出 `LANDMARKS`，与 [site.json](../src/site.json) 中 `locations` 的百分比相对应。更换相机后需要同步这些值。

[relics.py](../art/relics.py) 同时写出展台工程与六个 glTF 2.0 二进制文件。在 Blender 网格上构造 BVH，用短程射线估计凹处遮蔽，保存到顶点颜色。每个材质保留颜色、金属度和粗糙度。没有尺寸庞大的法线图或环境图。

| 文件 | 顶点 | 导出三角面 |
| --- | ---: | ---: |
| [tally.glb](../assets/models/tally.glb) | 8,704 | 16,064 |
| [tablet.glb](../assets/models/tablet.glb) | 5,124 | 8,724 |
| [transit.glb](../assets/models/transit.glb) | 9,276 | 16,852 |
| [fresco.glb](../assets/models/fresco.glb) | 3,388 | 5,664 |
| [valve.glb](../assets/models/valve.glb) | 4,234 | 7,836 |
| [register.glb](../assets/models/register.glb) | 1,846 | 3,246 |
| 合计 | 32,572 | 58,386 |

导出时会跳过零面积三角面。双月仪的球体极点因此与建模过程中的三角面数有差异。壁画与闸机在标准 `extras` 中保存运动轴心、部件类型和各材质内部的顶点区间。通用 glTF 阅读器可显示出土原状。[viewer.js](../src/viewer.js) 从同一组顶点复现玩家的排砖和转芯操作。砖片先沿厚度方向分层抽出，再横移归位。转芯绕自身轴线转动。每次操作都从原坐标重新计算，避免累积误差。

## 离线绘制

查看单件器物时才解析对应的 GLB，离开后释放绘图资源。WebGL2 片元着色器在器物坐标中计算铜绿、磨痕、亮边和侧光。运动中降低输出分辨率，停止后恢复完整材质。没有 WebGL2 时由 CPU 投影相同的三角形，以深度缓冲处理遮挡。该模式保留旋转、缩放、翻面和复原结果，简化光照与过渡动画。遗址全景、地图底图与终场为三张预渲染 WebP。文档里的器物展台图不随游戏加载。

纸面颗粒由打包器生成 96 × 96 的小型索引色图块。罗盘、燕纹、数记、叠字、水路图、星历、拼砖和证据图都由项目中的 SVG 绘图函数构成。

## 从建模脚本重新出图

以下命令在项目根目录运行。它们会重写相应生成物。一般改文字、玩法和样式只需执行 `tools/build.py`。

```sh
blender -b -t 2 --factory-startup --disable-autoexec --python-exit-code 1 -P art/expedition.py -- arrival 1920 44 save
blender -b -t 2 --factory-startup --disable-autoexec --python-exit-code 1 -P art/expedition.py -- survey 1560 34 save
blender -b -t 2 --factory-startup --disable-autoexec --python-exit-code 1 -P art/expedition.py -- wake 1560 36 save
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 -P art/relics.py -- save render
blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 -P art/pack.py
cp .work/renders/arrival-1920.webp assets/plates/arrival.webp
cp .work/renders/survey-1560.webp assets/plates/survey.webp
cp .work/renders/wake-1560.webp assets/plates/wake.webp
cp .work/renders/relics.webp docs/relics.webp
python3 -X utf8 tools/build.py
```

仅想更新器物 GLB 时，运行 `blender -b -t 1 --factory-startup --disable-autoexec --python-exit-code 1 -P art/relics.py` 即可。[pack.py](../art/pack.py) 需要先按上面带 `save` 的命令生成四份临时工程，随后它会重设相对路径并保存可移动的工程副本。快速预览可将场景宽度与采样降低到 960 和 6。相同输入采用固定造型种子，跨 Blender 版本和平台的渲染结果可能有细微差异。离线 HTML 打包用的是已包含的资源。

## 字体与声音

- 三套字体均已裁剪并重命名。中文标题与引文用 Noto Serif CJK SC 的 LT Tide 子集，斜体英文用 Cormorant Garamond Italic 的 LT Voyage 子集，数字与标注用 DM Mono 的 LT Measure 子集。正文优先使用系统中文无衬线字体。著作权与许可见 [OFL.txt](../assets/fonts/OFL.txt)。
- 如需扩大字集，[subset_fonts.py](../tools/subset_fonts.py) 需要 fontTools、Brotli 和对应的原始字体文件。执行 `python3 tools/subset_fonts.py --help` 查看字体与授权文件的路径参数。仓库内自带的 WOFF2 已可直接离线打包。
- 环境声和机关声采用本作专门生成的两段 OpenAI Sound 非音乐素材。前者为海水、港风和金属轻响，交叠剪辑成短循环。后者切为刻度、棘轮和落销三种一次性反馈。成品是 32 kHz 单声道 MP3，约 109 KiB，默认静音，切到后台时暂停环境声。没有音乐、对白录音或联网音频流。
- 代码、故事、模型和渲染为本项目创作。没有使用现成游戏模型、角色、商业音效库或外部贴图库。原始字体不在库内，发行的子集保留单独的字体授权。
