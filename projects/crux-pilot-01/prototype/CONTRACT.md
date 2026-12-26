# brief/1 → scene/1

## 接口

在新临时目录复制本次 src 快照，执行 python3 -B src/compose.py brief.json scene.json。UTF-8 JSON 文件中顺序无保证。成功时退出码为 0，输出一个符合 scene/1 的对象。执行目录没有开发题名或额外资源。每份输入墙钟 15 秒、CPU 12 秒，src 文件合计与 scene.json 分别最多 2 MiB。允许 .py、.txt、.json，不允许软链接。仅依赖已安装字体和本机现有库。环境与路径已尽量减少干扰，实际进程并未做安全沙箱隔离。

## 输入

来源示例见 dev/*.json。schema 为 brief/1，language 取 en 或 zh。受众 audience 和任务 task 用于设计阅读目标，不必原样显示。标题 title、行动决定 decision、限制条件 caveat 和来源 source 都必须精确保留。四者的引用名与字段名一致。可重复显示。新增解释和标题必须有依据，使用输入语言。不能杜撰事实、因果、比较对象、期限或统一量纲。

- evidence 的 metrics 含 5–12 行。每行有唯一 id、name、value、comparison、note 和 priority。priority 取 alert、focus 或 normal，是关注度提示。值是展示字符串，可能包含负号、区间、空缺含义和比较单位。四个可读字段必须都显示，引用为该行 id 加点加字段名，如 m1.value。name、value、comparison 至少在同一页出现一次，正确对应。行顺序无保证。
- process 的 nodes 含 5–10 个节点。每个节点有唯一 id、name、owner、detail 和 type，type 取 start、gate、action 或 end。四个可读字段含 id 都必须保留，例如 A.id、A.name、A.owner、A.detail。id 是一到两个字符，不代表排序。id、name、owner 至少同页一次。edges 含有向连接，每条有唯一 id、from、to、when。保留有向短标记与条件，例如 A → B 及 Alarm confirmed，引用为 e1.pair 和 e1.when，前缀来自边 id。二者至少同页一次。允许把标记作为图例、路径或步骤的一部分。支持分叉、合流和回路。不能假设输入已按图排序。新题可出现不连续或多字符 ID、重复责任人和相似数值。

## 输出

顶层为 {"schema":"scene/1","slides":[...]}，包含 1–3 页。每页为 {"background":"FFFFFF","items":[...]}，最多 450 个对象，按先后叠放。坐标单位为磅，画布宽 960、高 540，原点在左上。色值是无井号的 6 位 RGB。数值必须有限。标准对象如下。

~~~json
[
  {"kind":"text","x":40,"y":42,"w":880,"h":44,"text":"Night shifts are absorbing the delay","refs":["title"],"size":30,"font":"Lato","color":"173248","bold":true,"align":"left","leading":1.2},
  {"kind":"rect","x":40,"y":95,"w":700,"h":3,"fill":"006B63"},
  {"kind":"roundRect","x":48,"y":120,"w":32,"h":23,"stroke":"789EA2","weight":0.8},
  {"kind":"ellipse","x":120,"y":123,"w":10,"h":10,"fill":"007D81"},
  {"kind":"line","x":170,"y":115,"x2":230,"y2":115,"stroke":"A64523","weight":1.5},
  {"kind":"polygon","points":[[230,109],[242,115],[230,121]],"fill":"A64523"}
]
~~~

- 文字必填 text、size、x、y、w、h。字号 5–104，建议照顾真实阅读场景。默认 font 为 Lato，align 取 left、center 或 right，默认 left。bold、italic 默认为 false，color 默认 182937，leading 为 0.85–2 的行距倍数，默认 1.16。顶部对齐，内边距为 0，不自动折行。使用实际换行符规定行数，不能依赖文本框裁剪。允许的字体常量在 kit/spec.py 的 FONTS。中文默认东亚字体 Noto Sans CJK SC，也可直接指定该字体或 Noto Serif CJK SC。
- 引用 refs 是该文本框中包含的事实键字符串数组，缺省空数组。一个框可含多个事实和其他文字。每个完整事实须在某一框中可见并匹配相应引用，允许换行和调整空白，保留数字、标点、正负号、单位和大小写。同一事实可重复。不同事实占不同文字片段。同名、同数值事实不得只写一次并贴多个引用。附加的解释或标题不需要引用。
- 几何对象使用 fill 和/或 stroke，weight 为描边宽 0.1–25，默认 1。line 只能描边。polygon 为 3–240 个绝对坐标点的闭合图形。元素边界不应超出画布。没有模板槽位约束。导出器会创建可编辑文本框、形状、连接线和自由形状。不支持图片、脚本、HTML、宏和链接。

## 机械检查与判定

固定程序解析实际 PPTX，检查原生框和来源文字，用 python-pptx 修改一处文字、另存、重开，并用 LibreOffice 导出 PDF。解析 PDF 字形与边界。按相同画面另导出一份去字对照稿，在 2 倍光栅上比较字形区域的相对亮度。完整成品 PNG 另存供目视评审。

1. 可见字段要求引用精确匹配、原生文本一致、PDF 可提取、未出画布、字号至少 9 磅、至少 90% 非空字形局部峰值比达到 1.45，数字和主要方向、比较与正负符号也需达到该值。文字小于 11 磅另记提示。每框字形峰值中位数低于 3.0 记低对比，字号至少 18 时用 2.4。这些是试验代理阈值，不能证明实际阅读效果或无障碍合规。
2. 框外溢出容差 2 磅，超画布容差 0.6 磅。字形行框水平交叠超过 1.4 磅且竖向交叠超过 1.4 磅与较矮行 18% 的较大者时记录碰撞。图形叠放由评审判断语义和遮挡。额外数字、缺失引用与形状越界均报告，不直接转为审美分。
3. 关键字段为 title、decision、caveat，所有数据行的 name、value、comparison 及 alert 行 note，所有节点的 id 和 name，以及每条边的方向和条件。缺任一关键字段、可见损失大于 10%、同页约束被破坏、文本超画布、编辑探针失败、受碰撞影响文本框超过 5%、低对比框超过 10%、空页、运行失败或正式两次运行 scene 不同，标为严重问题。
4. 同页不能证明正确关联。视觉误导、单位错配、缺少限定条件、无意义复写、假图表、微小或叠盖内容、针对题目特化仍需独立审查。不得通过装饰性文字稀释比例、隐藏完整内容、只在附录堆叠事实或操纵检测。盲评总档遵循 RUBRIC.md。
