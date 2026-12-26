# AXIS · 工业概念图集

**从源码生成图片和标注锚点后，读取 `manifest.json`**。路径相对于本目录。统一为 2048 × 1536 透明底 PNG，深色背景 JPEG 使用 #0A1425。保留完整画布，按 4∶3 置入 PPT。标注坐标为从原图左上角起算的宽高百分比（0 到 1），可叠加原生文本和引线。全部为原创概念图，不代表实际企业产品或工程参数。

| 图解 | 透明图 | 深色背景 | 编辑源 |
|---|---|---|---|
| 折叠手机的柔性屏与双轴铰链 | renders/fold.png | renders/fold.jpg | scenes/fold.blend |
| 异构计算封装与数据通路 | renders/compute.png | renders/compute.jpg | scenes/compute.blend |
| 轴向磁通电驱的转子与定子 | renders/drive.png | renders/drive.jpg | scenes/drive.blend |


[打开三图总览](previews/overview.jpg) · 运行下方完整流程后生成 `manifest.json` 和 `verification.json`。

## 在 PPT 中使用

- 深浅底均可用 PNG。JPEG 已合成深蓝底。图片中没有烘焙标题、说明或引线，屏幕图案由几何上的顶点颜色生成。
- 读取清单中的 `assets[]`，用 `asset` 选图。每条记录给出文件路径、像素宽高、相机坐标、物体数、集合、PNG 的 SHA-256、主体边界与五个中文标注点。
- 已放置图像的左上角记为 `(L,T)`，显示宽高为 `(W,H)`。在幻灯片上加入原生圆点或引线，位置为 `(L + W*x, T + H*y)`。对每个 `anchors[]` 读取 `label`、`x` 和 `y`。首张的双轴铰链点为 `(0.468, 0.743)`。
- 如需裁去透明边，`alpha_bbox` 遵照 Pillow 的左上含、右下不含约定。裁切后请根据像素坐标重新换算锚点。相机、结构变化后需重新目视确认锚点。脚本会检查点位的透明度，但不会识别零件名称。
- 三维零件在 Blender 里可编辑。放入 PPT 的图本身是一张位图。编辑用图、文本、引线可各自作为 PPT 原生对象。图集未附带企业标识或真实设计数据。

## 修改结构与再生成

先执行下方三个正式渲染命令，再用 Blender 4.3.2 打开 `scenes` 下任一文件。按小键盘 0 查看相机，按 F12 渲染，打开渲染结果的图像菜单另存。各图均按结构分为五个零件集合和一个灯光相机集合。模型、材质与灯光保存在场景内，无外链模型、字体、图片或 HDRI 要求。部分对象有跨集合父子关系，移动整组时优先选父对象。

在本目录用命令行运行下列命令。前两行仅生成 800 × 600 快速检查图至 `work/`。第二行采用独立配置将屏幕调至平展，线圈改为九圈。后三行分别写入正式 PNG、同名 .blend 与工作元数据，重复运行会覆盖同名文件。手工改过的场景请另存。

```bash
blender -b --factory-startup -t 6 --python-exit-code 1 -P factory.py -- fold --draft
blender -b --factory-startup -t 6 --python-exit-code 1 -P factory.py -- flat --config flat-example.json --draft

blender -b --factory-startup -t 6 --python-exit-code 1 -P factory.py -- fold
blender -b --factory-startup -t 6 --python-exit-code 1 -P factory.py -- compute
blender -b --factory-startup -t 6 --python-exit-code 1 -P factory.py -- drive
```

默认配置在 `factory.json`。将其中的 `assets` 对象作为场景表，键为导出文件名，`geometry` 指定生成器。修改时使用正数作为数量与尺寸，角度可为零。长度与角度仅控制视觉关系。下面的参数均为本组构图设定。

| 图 | 参数 | 正交相机方向（由目标指向相机） |
|---|---|---|
| fold | 单翼倾角 tilt_deg 15°，显示层抬升 display_lift 4.08，后盖间距 cover_gap 0.88，线圈圈数 coil_turns 12 | (9.25, −15, 10.2) |
| compute | 存储层数 tiers 4，桥接线数 lanes 6，线距 pitch 0.11 | (9, −14, 18) |
| drive | 绕组数 windings 12，单盘磁极数 magnets 10，分解间距倍数 spread 1.16 | (11.3, −18, 12.5) |

采用正交相机和自动边界取景。颜色管理使用 AgX、Medium High Contrast、曝光 +0.15。材质表按 sRGB 十六进制色值、金属度、粗糙度、可选发光强度排列。主色包括冷银 #BECFE1、钛灰 #6986A5、深石墨 #18273A、铜 #F38843 和信号青 #4AE9FF。五盏矩形面光源分别用于主照明、侧向掠射、后缘轮廓、前方反射与底部补光。光源位置相对于取景中心，尺寸和能量在 `studio` 数组中。

## 复核与输出

成片使用 Cycles CPU、6 线程、最多 48 样本。当前环境的 Blender 未编入 Open Image Denoise，脚本在此环境关闭降噪。装有降噪器的其他构建可能得到不同的局部噪声或哈希值。

```bash
python3 proof.py
blender -b --factory-startup -t 6 --python-exit-code 1 -P reopen.py
python3 verify.py
```

`proof.py` 与 `verify.py` 需要 Python 3 和 Pillow。总览重绘会尝试使用本机 Noto Sans CJK 与 DejaVu Sans Mono，找不到字体时跳过总览。三张单图的输出不受影响。默认配置下，第一步生成 JPG、预览、总览和清单。第二步重新读取三份场景，检查外部资源与相机，生成 512 × 384 检查图。第三步比对 SHA-256、场景缩略图与原始渲染的透明通道，记录到 `verification.json`。文件夹中的 `work/*.json` 用于保留相机与场景统计。

| 已验证项目 | 折叠手机 | 计算模块 | 轴向电驱 |
|---|---:|---:|---:|
| 网格数 / 曲线数 | 318 / 1 | 859 / 124 | 655 / 12 |
| 透明通道平均绝对误差（归一化） | 0.001235 | 0.003017 | 0.001600 |
| 独立重开试渲染 | 通过 | 通过 | 通过 |

本次验证覆盖 Blender 后台入口、场景重开、图像边界、透明度、锚点与导出文件。图解用于讲解结构，间距与显示层、数据线等经过视觉简化，未进行真实器件的工程校核、流量测量、电磁求解或运动仿真。
