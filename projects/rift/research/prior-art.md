# 研究脉络与边界

检索于 2026-12-26 UTC。以下是选题时查阅的原始研究、综述与说明。非系统综述，也未开展专利检索。

1. [Gail & Simon, 1985, Testing for qualitative interactions](https://pubmed.ncbi.nlm.nih.gov/4027319/) 已把不同子组效应方向相反当作定性交互问题。这里做区间约束判断，不给交互检验的 p 值。
2. [Ballarini 等，A critical review of graphics for subgroup analyses](https://pmc.ncbi.nlm.nih.gov/articles/PMC8647927/) 对比森林图等多种亚组表达。区间刻度、子组及同向异向本身都有先例。另见 [Cochrane 手册第 10 章](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-10)，一个亚组显著另一个不显著并不能直接证明组间差异。
3. [Causalvis, 2023](https://gtvalab.github.io/assets/files/23-chi-causalvis.pdf) 的分面与零线支持异质效应探索。[CausalPrism](https://arxiv.org/abs/2407.01893) 已将子组、排序和不确定性结合。我们的行内区间是输入，不从观察数据辨识因果。
4. [Broderick 等，An Automatic Finite-Sample Robustness Metric](https://arxiv.org/abs/2011.14999) 已研究少量删除对结论的影响。这里删除整项工况、其余区间固定，不拟合模型，不等同于删除统计样本后重新估计。
5. [Boba](https://idl.uw.edu/papers/boba) 和 [Hall 等，2022，多重分析路径可视化综述](https://diglib.eg.org/items/30f2ec63-4df3-4612-9872-248ee63b7491) 讨论决策、假设和结论的敏感性。阶梯轮廓也已有多目标可视化先例，如 [Empirical Attainment Functions](https://onlinelibrary.wiley.com/doi/10.1155/2014/569346)。这里使用确定的容量边界，不是经验达成概率。
6. [UpSet](https://vcg.seas.harvard.edu/publications/20140101-upset-visualization-of-intersecting-sets) 已能显示集合交叠。这里把交叠转为两个互斥方向能否同时填满的限制。独占约束属于匹配问题，最小值与最大值表达合取、析取也有[定量逻辑](https://www.sciencedirect.com/science/article/pii/S0304397509004149)先例。
7. [Vega-Lite](https://vis.csail.mit.edu/pubs/vega-lite/) 已用声明式图形、组合和选择表达交互。[Draco](https://idl.uw.edu/draco/) 用约束表达可视化设计知识。我们尝试专用的短语法，将方向、互斥、删组预算、证据回溯编成同一个可解码对象。
8. [Heer & Bostock, 2010](https://idl.uw.edu/papers/crowdsourcing-graphical-perception) 提醒将感知判断和具体任务绑定。[Fernandes 等，2018](https://users.eecs.northwestern.edu/~jhullman/pn1957-fernandes.pdf) 通过公交决策比较不确定性显示。不能把这些人的收益转借给本研究，不能把点阵当概率，除非给出相应分布。

拟检验的设计贡献是把**相反方向的成员不能复用**做成一个能显露虚假余量的几何区间，并在同一标尺上支持任意阈值与整组剔除、最低代价的具名查验路径、回到原始点和区间。各数学部件和基本图形都有渊源，不主张首创性检索结论。

后续检索。最小位移的避让布局可参见 [Minimum-Displacement Overlap Removal](https://diglib.eg.org/items/f3657ad2-f42d-473b-b91b-de07f0d5d52e)。带最小间距的单调投影将每个理想位置减去序号乘间距后，调用经典 [PAVA 单调回归算法](https://www.jstatsoft.org/article/view/v102c01)。这里只把这一通用方法组合到需要保留阈值方向、保证值排名和可行性容量的折阶坐标中。

离线导出依据 [ECMA-376 Office Open XML](https://ecma-international.org/publications-and-standards/standards/ecma-376/) 与 [Microsoft PresentationML 文件结构](https://learn.microsoft.com/en-us/office/open-xml/presentation/how-to-create-a-presentation-document-by-providing-a-file-name) 实现。项目使用独立形状、线段与段落文字。尚未验证全部 Office 版本的字型布局，也未宣称完全覆盖标准。公开月度数据及对应文献见 [迁移试验记录](transfer.md)。
