# Fold 语言参考

## 文档与两种写法

每个文档含一页、若干具名表格和可选组件定义。文档只描述有限的图形操作，不执行脚本。默认画布为 1440 × 810，原点在左上，向右为正 x，向下为正 y。1 单位对应宽屏 PPT 中的 2/3 磅。

缩进形式每层两个空格，行首 `//` 表示整行注释。参数按位置排列，选项使用 `key=value`。包含空白、双引号、等号或竖线的字符串使用 JSON 双引号与转义。数字在表格中先保留原字符串，绘图时再转数值。表格只允许放在顶层。竖线分行，空格分列。

```text
@a A 12 | B 18 | C 7
page linen LAB "A short trial" "Synthetic figures"
  row 3:2
    plot bar @a hot={a.imax.2}
    stat {a.max.2} {a.argmax.2}
```

```xml
<data name="a" rows="A 12 | B 18 | C 7"/>
<page theme="linen" section="LAB" title="A short trial" source="Synthetic figures">
  <row weights="3:2">
    <plot marks="bar" data="@a" hot="{a.imax.2}"/>
    <stat value="{a.max.2}" label="{a.argmax.2}"/>
  </row>
</page>
```

标签形式采用类似 JSX 的元素与双引号属性。支持自闭合、嵌套、XML 实体和显式参数。只接受这里定义的子集。多顶层元素构成片段。没有任意 JS 表达式、事件属性、HTML、外部引用或通用 XML 解析。命令行输出 `.tags` 和 `.fold` 可互转。转换会标准化空白与引号，并移除注释。

## 容器

| 写法 | 行为 |
|---|---|
| `page theme section title source` | 带页眉、标题和来源的页面。可选 `style=top/side/band/quiet` 中的一种。一个子节点 |
| `canvas theme` | 全画布，一个子节点 |
| `row 3:2`、`col 2:1` | 水平或垂直分配余量，权重可省略，默认为等分。可设 `gap=38` |
| `grid 3` | 按行填充固定列数 |
| `auto` | 枚举均匀网格列数，先减小最小尺寸缺口，再比较宽高比与空位损失 |
| `panel deep` | 子树配色局部变化。支持 `deep`、`soft`、`plain` 和 `pad=34`。一个子节点 |

六套主题为 `linen`、`press`、`iris`、`rust`、`dusk`、`grove`。调色板使用 `paper ink sub rule soft accent warn deep` 或六位 `#RRGGBB`。拉丁字形按 Arial / Times New Roman 的度量兼容字体估算，东亚字体使用 Noto Sans CJK SC 和系统后备。主题由页面指定，面板只影响自己的子树。

## 图表、图解与文字

| 元素 | 一行数据 | 关键约束 |
|---|---|---|
| `plot bar @a`、`bar+dot` | 分类 数值 | 数轴强制包含零，负值向左 |
| `plot line @a`、`line+dot` | 分类 数值 | 缺测写 `?`，断线且保留 n/a 标签，横轴按顺序等距 |
| `plot range @a`、`range+dot` | 分类 下界 中心 上界 | 上下界必须包含中心 |
| `plot pair @a` | 分类 之前 之后 | 空心起点，实心终点，数值始终按输入顺序显示 |
| `matrix @a` | 行名 数值… | 首行为表头，按全表最小最大值着色，格内标数 |
| `table @a` | 左对齐列 文本或数字… | 首行为表头，其余列右对齐 |
| `flow @a` | 来源 目的 | 有向无环图。拒绝循环和重复边。长边可用 `route=roof` 从顶边进入 |
| `steps @a` | 标题 正文 | 2–12 个编号步骤 |
| `time @a` | 日期 标题 正文 | 2–12 个序数里程碑，位置不按实际时间差缩放 |
| `stat value label [body]` | 直接写文本 | 指标、标签和可选说明，支持 `ink=warn` |
| `note label body` | 直接写文本 | 局部标题和说明 |

图表和图解可用 `caption="..."`。除 matrix 外可设 `hot=2` 选择从 1 开始的数据行，flow 使用节点名。plot 支持 `min`、`max` 和 `unit`。matrix 也支持 `unit`。单位按原样拼接，带空格的后缀可写成 `unit=" min"`。要求完整显示数据，拒绝截断数域。pair 与 range 宜在题注中注明字段顺序。

## 绑定、组件与转义

`{a.2.1}` 引用表格 a 的第 2 行第 1 列。聚合使用 `{a.max.2}`，操作可为 `max min imax imin argmax argmin span sum diff`。i 前缀给出行号，arg 前缀返回对应首列。span 为最大值减最小值，diff 为最后一个有效值减第一个有效值。忽略 `?`，并列极值取第一个。带非数字表头的列不适用数值聚合。正文中的绑定会随数据更新，手写的自然语言主张仍需作者核对。

```text
@a M 3 | T 7 | W 5
@b M 2 | T 5 | W 6
def trend source title
  plot line+dot $source caption=$title min=0 max=10
page dusk STUDY "Two locations" Simulation
  row
    use trend @a West
    use trend @b East
```

形参替代整个值。字面美元符号开头的参数写成 `$$`。绑定发生在解析之后，单元格不会重新解析为程序。调用位置保留在 Scene 的来源索引中。

## 局部绘图

`draw width height` 在分配的区域中等比居中。局部单位由该元素声明，矩形与椭圆使用外接框。

```text
canvas linen
  draw 1440 810
    repeat 8 150 0
      poly accent 108 164 235 230 235 595 108 525
    wire ink 3 108 632 1290 632
    text 108 650 1120 80 42 left ink Study bold=yes
```

| 语法 | 行为 |
|---|---|
| `rect x y w h color`、`oval x y w h color` | 填充几何 |
| `poly color x1 y1 x2 y2 x3 y3 ...` | 闭合多边形 |
| `wire color stroke x1 y1 x2 y2 ...` | 开放折线 |
| `text x y w h size align color value` | 文字。对齐为 left、center、right，可用 `font=serif` 和 `bold=yes` |
| `repeat count dx dy` | 按索引平移复制子图元。可嵌套，受展开上限约束 |

这些图元均能直接输出到 DrawingML。暂不支持照片、贝塞尔曲线、渐变、任意变换、分栏正文、像素级字形匹配或任意 SVG 导入。反向搜索只接受一组已知画布背景与受支持的可见对象，并要求调用方复核解码结果。

## 多页书稿

`.book` 文件中，每个独占一行的 `---` 开启下一页。第一条分隔线之前可定义共享表和组件。每页可增加局部表或组件，不能重定义共享名称。每页重新编译，可复用同一个表名放置不同页面的局部数据。标签片段也能用分隔线组合，含共享定义时各段必须采用相同表面语法。

```foldbook
def summary data metric
  row 7:4
    plot bar $data
    stat $metric 最大值
---
@a A 12 | B 6
page linen FIELD 第一场 Simulation
  use summary @a {a.max.2}
---
@a A 14 | B 7
page linen FIELD 第二场 Simulation
  use summary @a {a.max.2}
```

命令行运行 `node bin/fold.mjs examples/research.book -o briefing.pptx --strict`。JavaScript 的 `compileBook(text)` 返回按顺序排列的 `{source, scene, first, locate}`。其中 `source` 是附带共享定义的单页文本，`first` 为正文首行，`locate(n)` 将单页行号转换为整份书稿中的行号。交互工作台导出的单页源码包括所有共享定义与数据，分享前应检查是否只保留了预计公开的内容。

`node bin/factor.mjs examples/research.book -o inferred.book bytes` 先将组件调用内联，再搜索可复用子树。使用 `tokens` 代替 `bytes` 时需安装研究依赖。为避免无声改稿，输出路径应另选新文件。算法只处理缩进语法与页内数据，保留表格和事实表达式，去掉注释并归一化引号。务必比较原稿长度、提取结果和维护成本，生成的组件名缺少业务语义。

每份书稿最多 64 页、300,000 个 UTF-16 单元与 40,000 个可见对象。网页实时预览最多 32 页、5,000 个对象。自动提取接受不超过 80,000 个 UTF-16 单元的源稿，搜索预算见 [实现](../src/factor.mjs)。

## 约束与失败模式

编译器会拒绝未知元素与属性、无效数值、缺失引用、错误行列数、循环图和越界局部点。输入最多 100,000 个 UTF-16 单元，语法嵌套上限约 20 层，组件展开上限 512 个节点，单表最多 128 行、每行 32 格。每页最多 8,000 个可见图元。不同图表有更严格的可读性边界。

空间不足时，优先保留内容并在 `scene.issues` 给出最小尺寸、溢出或碰撞诊断。命令行 `--strict` 会在有诊断时阻止写入。检查器只能近似估计字形与色彩，任意多边形遮挡、交叉连线和自然语言含义应由作者检查。
