# Codebase Atlas · 代码架构地图

[English](README.md) · [离线示例](examples/tidepool.atlas.html) · [示例数据](examples/tidepool.atlas.json) · [图谱格式](docs/graph.md)

**改动一个文件，哪些地方可能受影响？每一步的依据在哪一行？**

Codebase Atlas 把本地 Python、TypeScript、JavaScript 仓库转换成一份交互式 HTML。可以旋转 3D 地图、切换 2D 分层图、追踪符号和导入，也可以对比两次 Git 提交。直接在浏览器打开生成的文件即可，无需启动服务器或联网。

![中文界面中的变更前快照。右侧显示 chart.tsx 第 1 行导入 shared/units.ts，变更后该依赖消失。](docs/impact.zh-CN.jpg)

## 先试一个真实可复现的例子

在 [`tidepool.atlas.html`](examples/tidepool.atlas.html) 页面点 **Download raw file**，将 HTML 保存到本地后打开。点击右上角 **中文**。示例项目和两次提交均由本项目原创。

1. 搜索 `shared/units.ts`，点击 **追踪影响**。两次提交中依赖它的文件都是 4 个，但名单发生了变化。`chart.tsx` 只在变更前依赖它，`adjust.ts` 只在变更后依赖它。点击对应文件，即可查看该版本的导入行号。
2. 打开 **路径**，用 `app/dashboard.tsx` 作为起点，`shared/clock.js` 作为终点。最短路径有 4 步，依次经过 `forecast.ts`、`cache.js` 和 `keys.js`。
3. **对比** 显示 3 条新增依赖和 2 条移除依赖。**循环** 可以逐步查看 `currents.ts` 与 `swell.ts` 之间的循环导入。
4. 选中 `engine/forecast.ts`，打开 **符号** 并点击 `forecast`，沿着推测调用找到 `meters`。琥珀色虚线表示基于名称和绑定推测出的调用。这类边不计入路径、循环和影响范围。

## 安装与使用

准备 Python 3.10 或更高版本。对比提交还需要 Git。在可信的 Codebase Atlas 源码目录中运行以下命令。

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install .
codebase-atlas scan examples/tidepool -o map.html --json graph.json
```

Windows PowerShell 使用 `.venv\Scripts\Activate.ps1` 激活虚拟环境。打开 `map.html` 即可查看。要扫描其他项目，把目录传给已安装的命令。

```sh
codebase-atlas scan ../my-project -o project.html --name "示例项目"
codebase-atlas scan ../my-project --include 'src/*' --exclude '*.test.ts' -o core.html
codebase-atlas diff ../my-project HEAD~1 HEAD -o review.html --json review.json
```

- `scan` 读取工作目录，包含符合条件的未跟踪文件。`diff` 分别读取两棵 Git 提交树，不切换分支，也不计入未提交的修改。
- `--include` 可重复传入，满足任意一项即可。`--exclude` 优先排除。匹配使用相对路径并区分大小写，`*` 可跨目录，开头的 `**/` 也可匹配根目录。
- 默认输出 `atlas.html`。覆盖已有报告需显式使用 `--force`。用 `--name` 指定显示名称。
- 普通完整的本地 SHA-1 Git 仓库支持 `HEAD~1`、提交哈希、分支和标签。链接工作树、外部对象库及需要远程拉取的对象不在支持范围内。

## 导航与搜索

| 操作 | 方法 |
| --- | --- |
| 文件与模块 | 单击文件查看详情。切到 **模块** 可按目录聚合，查看模块间的依赖。 |
| 视角 | 3D 拖动旋转，按住 Shift 拖动平移。2D 直接拖动平移。滚轮、双指或 `+` / `-` 缩放，`F` 重置。 |
| 导入依据 | 点击文件名跳转，点击 `L#` 查看原始模块名、绑定关系和是否仅用于类型。 |
| 组合搜索 | 按 `/` 搜索。可试 `lang:ts -dir:tests`、`sym:forecast`、`is:cycle`、`is:changed`、`is:unavailable`。 |
| 精简地图 | 打开 **图层**，选择 **聚焦邻域**。切换仅类型导入会重新计算路径、循环和影响范围。 |
| 扫描覆盖 | 查看解析失败、跳过项目、未解析目标和外部模块。手机上可从左上角展开文件树。 |

## 结果如何解读

支持 `.py`、`.pyi`、`.ts`、`.tsx`、`.mts`、`.cts`、`.js`、`.jsx`、`.mjs`、`.cjs`。Python 使用标准库 `ast`，JavaScript 和 TypeScript 使用 Tree-sitter。

地图中的岛屿代表目录，塔楼高度按行数取对数。导入箭头从使用方指向依赖项。影响分析沿反方向追踪，并分别计算变更前和变更后的最短路径，避免把两个版本里不同时存在的边拼到一起。重命名按删除和新增处理。

自定义路径别名、动态分派、构建生成的代码及运行时导入可能无法识别。没有找到路径，只表示当前索引中没有这条路径。解析缺失也可能让依赖看起来消失，请先查看扫描覆盖。

## 安全边界与规模

扫描器不会安装或运行被分析仓库的代码，不加载其插件或跟随项目中的符号链接。Git 对比使用独立的控制目录。请使用稳定的本地副本和可信的 Git 工具。

**分享前请检查报告。** HTML 和 JSON 含相对路径、符号名、绑定名、导入信息及可能的提交哈希。虽然没有附上完整源码或提交者身份，这些元数据本身也可能敏感。公开前请核对项目许可和分享权限。

默认每个快照最多 3,000 个支持的文件，单文件 512 KiB，总计 32 MiB。大型项目默认显示模块，画布限制同时绘制的节点数。图分析仍在已建立的完整索引上运行。

## 验证与开发

```sh
python -m pip install -e '.[test]'
python scripts/demo.py
python -m unittest discover -s tests -v
node --test tests/graph.test.cjs
python scripts/check_schema.py
```

图算法测试需要 Node.js 18 或更高版本。浏览器测试、公开源码测试、基准数据与复现步骤见[验证说明](docs/validation.md)。示例源码、截图与项目代码使用 [MIT 许可证](LICENSE)。
