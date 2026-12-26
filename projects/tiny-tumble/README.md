# 万物拆迁 · 玩具海湾

一款给手指放假的玩具物理沙盒。拿走钟楼左下角的跳跳星，看看花盆会翻几个跟头。也可以抓住钟面往旁边甩，让整座玩具城换一种散架方式。

![万物拆迁的桌面游戏实拍，咕咕钟楼与小咔鸭](docs/preview.webp)

七个随时可选的玩具关卡，另有自由搭建、撤销、清盘收纳章和慢镜回放。游戏没有人物受伤、付费、广告、联网或账号功能。所有玩法都遵循虚构的玩具规则。

## 开玩

在 GitHub 打开 [万物拆迁.html](https://github.com/Bwly999/astra-lab/blob/main/projects/tiny-tumble/dist/万物拆迁.html)，选择 **Download raw file**，然后用支持 JavaScript 的现代浏览器打开。下载整个仓库时，解压后直接打开本项目的 `dist/万物拆迁.html`。游戏图片、中文用字、代码和合成音效都在文件里。部分手机的文件预览器只显示静态内容，可改用支持本地 HTML 的浏览器或查看器。

- 轻点取走一块，或拖动后松手甩出。轻点和拖动各算一手。
- 每块玩具首次明显挪动、转动或被取走时得 100 分。达到目标即可过关，手数越少星星越多。
- 点关卡名选关，点左上角的小咔鸭查看玩法。横屏可从暂停菜单查看玩法。
- 点「搭建」自己拼一盘，或进「图纸盒」试试点心车。图纸码可以留在自己的备忘录里。

[中文玩法与全部关卡](docs/PLAY.md) · [发布说明](RELEASE_NOTES.md) · [验证记录](docs/TESTING.md)

<table>
<tr>
<td width="33%"><img src="docs/mobile.webp" alt="手机竖屏上的咕咕钟楼"></td>
<td width="33%"><img src="docs/replay.webp" alt="本局真实连锁的四分之一速回放"></td>
<td width="33%"><img src="docs/editor.webp" alt="点心车设计图和自由搭建工具"></td>
</tr>
</table>

## Tiny Tumble · Toy Bay

Download the [standalone game](https://github.com/Bwly999/astra-lab/raw/refs/heads/main/projects/tiny-tumble/dist/万物拆迁.html) and open it locally. Tap a toy to lift it out or drag and release to throw it. Try for three stars on each of seven stages, build a scene of your own and replay the last nine seconds in slow motion. The interface is in Chinese. All interactions use fictional toy physics. Touch checks used browser emulation. Physical phones remain untested.

## 合集版复核

从源码生成的 HTML 与交付版逐字节一致，共 405,012 字节。Chromium 158 在断网状态下直接打开本地文件，首关触屏模拟取得 1,600 分，重开后归零。另有 13 组 Chromium 检查和 12 组模拟测试通过，包含七关三星与 90 轮压力测试。Firefox 153 和 WebKit 26.5 使用成品 HTML 完成首关、回放及搭建试玩，未捕获外部请求或页面错误。未测试手机真机。开发阶段的版本及性能数据见[原始测试记录](docs/TESTING.md)。

## 从源码构建

在本项目目录下运行以下命令。常规构建只需要 Python 3.10 或更新版本及其标准库。

```sh
python3 tools/build.py
```

生成文件在 `dist/万物拆迁.html`。也可以指定文件名，例如 `python3 tools/build.py --out dist/index.html`。把生成的单个文件复制到其他设备即可运行。源码模板 `src/index.html` 需要先经过构建。

使用 `python3 tools/package.py` 生成源码压缩包，并在临时目录中解压重建，对比两个 HTML 的字节内容。压缩包只收录公开源码、原始授权信息、资源、开发工具、测试和文档。

## 开发与许可

- [开发说明](docs/DEVELOPMENT.md) 介绍了模块分工、物理规则、素材再生成和测试方法。
- 游戏代码、原创模型生成脚本、界面和原创美术使用 [MIT 许可](LICENSE)。
- 内嵌的中文字体子集单独采用 [SIL Open Font License 1.1](licenses/OFL-1.1.txt)。[第三方声明](THIRD_PARTY.md) 列出来源、修改和工具使用范围。
