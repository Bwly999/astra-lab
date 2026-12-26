# 回到五分钟前 · BEFORE THE BELL

![雨夜的雾港第七邮厅，北墙钟楼俯视中央燕台](preview/hall.jpg)

> 1936 年 11 月 17 日，雾港。旧邮局今夜封馆。<br>
> 九点钟响，机械燕的玻璃罩还扣着，北墙的钟巢却空了。<br>
> 你是最后一班验信员。时钟退回八点五十五分，别人的五分钟总会重演，只有你的手记会留下来。

一部可以倒放的中文 3D 推理短片。三个人，五分钟，十三次取景。拆开同一段时间，从不同的角度查验动作、机械和旧信。到了钟声之后，最后一枚邮戳由你来盖。

## 直接玩

1. 下载 [index.html](index.html) 的原始文件。如果下载了整个仓库，请解压后打开 `projects/time-loop-detective/index.html`。也可以先看 [32 秒预告片](https://github.com/Bwly999/astra-lab/blob/main/projects/time-loop-detective/preview/Before-the-Bell-trailer.mp4)。
2. 用支持 WebGL 2 的浏览器打开本地文件。手机可以竖屏玩。文件管理器只显示预览或源码时，请在允许执行本地网页脚本的浏览器里打开。无需安装游戏、注册、联网、运行服务器或另外加载模型。
3. 点「倒回五分钟」。看完片头后，先点铜燕胸前的取景框，拍下它的模样。把时间向前推半分钟，再去看看西侧柜台发生了什么。

雨声、快门、发条、气阀和钟声都是程序生成的环境音效。人物对话有字幕。对闪光敏感时，可在片名右上方的设置里关闭「镁闪与片头动态」。设备发热时可把画质调为「省电」。

<p align="center">
  <img src="preview/phone.jpg" width="222" alt="手机片名画面">
  <img src="preview/field.jpg" width="222" alt="中央燕台取景与时间轴">
  <img src="preview/map.jpg" width="222" alt="俯瞰模式的人物足迹">
</p>

## 怎么查案

| 目的 | 手机或鼠标 | 键盘 |
| --- | --- | --- |
| 播放与回看 | 中间播放键暂停，双箭头切换方向并播放，点倍速选 0.25× 至 32× | 空格、R |
| 定位 | 拖动时间轴，点两侧的五秒键。时钟可按声迹跳转或按 0.1 秒微调 | ←、→，按住 Shift 微调 |
| 换个角度 | 单指或鼠标拖动绕看，双指或滚轮缩放，准星复位 | +、- |
| 查房间和人物 | 「切镜头」有十个机位。「跟拍」锁定人物，俯瞰图有最近十二秒的足迹 | C、P |
| 取证 | 点金框。青色表示已收录。在设置中关掉取景框后，可直接点实物 |  |
| 留下片段 | 书签保留原机位和前后各五秒，最多 24 个。时间边界处自动截断 | B |
| 整理 | 「手记」里可慢放原片、并排对照照片、翻看书签和重看证词字幕 | N |
| 提交 | 「推理」里填结论、时刻和照片。点「查看站位」查人能否够着设备 | D |
| 卡住了 | 分章提示逐层展开。最后一级只对准参考帧，取证仍由你完成 | H，Esc 返回 |

**现场与试验**　在「推理 → Ⅱ 邮路 → 机务图纸」上，试着一次只换一个条件，再拖动最后四十秒。可以拿自己的照片检验假设。试验不改写现场，也不会增添任何证据。

**进度**　重新倒回去会保留手记。浏览器允许时，进度保存在当前设备的本地存储。移动或更名 HTML 后，某些浏览器会为它分配新的存储空间。出发前可在设置里「导出手记」，在另一台设备「导入手记」。先预览，再确认替换。私密浏览或存储受限时尤其建议备份。

**钟声之后**　三段推理都通过即可还原现场、选择结局，并解锁自动切镜头的五分钟整卷回放。集齐 13 张照片还有一封附信。完整路线和答案放在单独的 [剧透手册](docs/CASE.md)。

![七号燕的翼纹和琉璃胸针](preview/seven.jpg)

## 制作与复现

仓库中的 HTML 已可直接运行。下面的工具只在修改、重建或跑测试时使用。所有命令从此项目目录执行。

- Node.js 22 或更高版本与 npm。首次运行 `npm ci` 安装锁定版本的依赖。
- 重建原生三维工程用 Blender 4.3.2，命令行需能找到 `blender`。
- 浏览器测试和预告片使用 Python 3.11+、Playwright 和 Chromium。先运行 `python3 -m pip install -r requirements.txt` 和 `python3 -m playwright install chromium`。也可将环境变量 `CHROMIUM_EXECUTABLE` 指向已有的兼容 Chromium。
- 生成预告片还需要带 libx264 与 AAC 编码器的 FFmpeg。

```sh
npm ci
npm run build       # 由 src 和已提交的压缩 GLB 生成两份独立 HTML
npm test            # 运行时间、场景、摄影、机构和证据检查
npm run check       # 断网浏览器走完最少照片的破案路径
python3 tests/touch.py
```

```sh
npm run model       # 在 Blender 建模、烘焙遮蔽并导出原始 GLB 与压缩副本
npm run plates      # 可选。修改了铭牌时，重新导出六张贴牌
npm run animate     # 将实际运动和导演机位烘焙进可编辑 Blender 文件
npm run release     # 重建网页，打包离线游戏及制作源文件
npm run trailer     # 另行输出 32 秒 MP4 预告片及场景剧照
```

开发仓保留生成模型的 Python 源码和 `assets/hall.glb.gz`。运行 `npm run model`、`npm run animate` 和 `npm run release` 后，本地生成的 `dist/Before-the-Bell-Source.zip` 包含未压缩的 `assets/hall.glb` 和已烘焙的 `art/Before-the-Bell.blend`，可直接在 Blender 打开。压缩包根目录的 `CHECKSUMS.sha256` 可用 `sha256sum -c CHECKSUMS.sha256` 检验。仓库预告片为 720p、24 帧每秒的压缩预览，保留原始 AAC 拟音。可用 `npm run trailer` 在本地渲染高码率版本。

[场景、时序与制作说明](docs/PRODUCTION.md) · [验收方法与限制](docs/VERIFICATION.md) · [原作 MIT 许可](LICENSE) · [第三方组件和字体授权](vendor/README.md)
