/* Generate a standalone print report using the same library and actual run logs. */
'use strict'
const fs=require('node:fs'),R=require('../src/rift'),V=require('../src/view'),B=require('../src/branch')
const D=require('../src/draw'),S=require('../src/scale'),G=require('../src/generate')
const read=f=>fs.readFileSync(f,'utf8'),get=f=>JSON.parse(read('results/'+f+'.json')),css=read('research/report.css')
const {esc,palette:C}=D
const results=Object.fromEntries(['screen','precision','adaptive','branch','browser','webkit','slides','core','round2','ir','tokens','study','holdout','raster','extremes','transfer'].map(k=>[k,get(k)]))
const {screen,precision,adaptive,branch,browser,webkit,slides,core,round2,ir,tokens,study,holdout,raster,extremes,transfer}=results
const systems=G.builtins[0],publicIR=JSON.parse(read('data/months.json'))
const m=V.compile(systems)
const pageList=[]
const num=n=>n.toLocaleString('en-US')
function add(topic,title,lead,content,foot,hero=false){
  const n=String(pageList.length+1).padStart(2,'0')
  pageList.push(`<article class="page"><header><div class="mark"><i></i><b>RIFT</b>　反转尺</div><span class="code">VISUAL RESEARCH　/　2026.12　　V1.0</span></header>
  <main><div class="kicker">${n}　/　${topic}</div>${hero?'<h1>'+title+'</h1>':'<h2>'+title+'</h2>'}<p class="lead">${lead}</p>${content}</main>
  <footer><div>${foot}</div><span class="folio">${n}　/　__COUNT__</span></footer></article>`)
}
const legend='<div class="legend"><span><i></i>必有</span><span><i class="p"></i>可有</span><span><i class="x"></i>误配</span><span><i class="n"></i>未达</span><span>　粗层为当前预算　·　框内只读类别</span></div>'
const table=(headers,rows,good=[],cls='')=>`<table class="${cls}"><thead><tr>${headers.map(v=>'<th>'+v+'</th>').join('')}</tr></thead><tbody>${rows.map((row,i)=>'<tr class="'+(good.includes(i)?'good':'')+'">'+row.map(z=>'<td>'+z+'</td>').join('')+'</tr>').join('')}</tbody></table>`
const numbers=rows=>'<div class="numbers">'+rows.map(([n,txt])=>'<div><strong>'+n+'</strong><small>'+txt+'</small></div>').join('')+'</div>'
const chart=(view,indices,width=678,focus=-1,input=systems)=>V.render(input,{view,width,focus,indices}).svg()
const link=(url,name)=>'<a href="'+esc(url)+'">'+name+'</a>'
const mark=(v)=>'<b class="'+({C:'green',P:'blue',X:'rust'}[v]||'')+'">'+R.labels[v]+'</b>'
const b=precision.scores.all['112']
const area=screen.summaries
const find=id=>area.find(v=>v.id===id)
add('研究结论','一条宽区间，<br>能算作两份证据吗？',
 '同一项改动在不同工况下，有时变快，有时变慢。反转尺把三个问题放在同一行里看。效果要多大才算数？去掉几组后仍然成立？哪些复测能改变判断？',
 `<figure class="frame">${legend}${chart('fold',[0,1,2,3,4],678,2)}
 <figcaption>图 1　合成服务延迟，正数为变慢。门槛 ±4 ms，允许任意移除一组。框内粗层分别落在绿色、蓝色、橙色、绿色和灰色。右侧数字是保证界与可行界。</figcaption></figure>
 <p><b>看“提前预取”这一行。</b>要让任一工况缺席后仍有反转，至少需要两个正向和两个负向工况。正向候选 A、C，负向候选 B、C。C 只能算一次，三个工况无法填满四个位置。橙色专门标出这一段虚高的余量。</p>
 ${numbers([['57 / 2,374','常规合成数据中，分侧计数会误收的条目 / 放宽后通过的条目'],['83 → 0','112 px 小数样本中，线性到联合读窗的状态取整错误 / 3,456 行'],['35 → 0','相同面板下，最高保证界集合的取整错误 / 144 个面板']])}
 <div class="insight"><b>证据到这里为止。</b>结果证明了具体计算和窄屏几何解码的改进。同计算精确表同样可以零错。未招募参与者，暂时不能说人会读得更快或更准。</div>`,
 '贡献范围　/　组合型表达与实现　·　计算检验和程序代理　·　无人类实验',true)
add('语法与推导','先确定值，再承受任意删除',
 '一行是一项改动，每一列是可单独移除、单独核验的工况。输入为闭区间 [L, U]、点估计 x 和复测代价 c。要求 L ≤ x ≤ U，缺失完全跳过。所有输入使用同一单位。',
 `<h3>01　先指定要守住什么</h3>
 <p>给定门槛 d ≥ 0 与删除预算 r ≥ 0。先从每个区间各取一个值，再允许对手删除至多 r 组。余下集合中必须仍有一个值大于 d、另一个值小于 −d。等号不算。令 k = r + 1，原集合每侧至少要有 k 组，这是必要且充分条件。只要较少的一侧 ≤ r，对手就能把该侧全删掉。</p>
 <h3>02　什么时候能同时填满两边？</h3>
 <p>正向可选集合为 U &gt; d，负向可选集合为 L &lt; −d，大小分别是 p、n。两集合的并集大小记为 u。如果分开数，两侧达到 k 还不够。<b>完整条件是 p ≥ k、n ≥ k、u ≥ 2k。</b>先把只能放一边的项放好，缺口由共享项填。只有一侧缺时由该侧的总量保证，两侧都缺时由并集总量保证。于是最多能同时配成 min(p, n, ⌊u/2⌋) 对。</p>
 <h3>03　把判定编译成可画的边界</h3>
 <p>记 Qⱼ 为一组数中第 j 大的值。缺位或负值记为 0，各式都在可用工况上计算。</p>
 <div class="formula"><span class="green">G = min( Qₖ(L), Qₖ(−U) )</span>　　　　　 保证界<br><span class="rust">S = min( Qₖ(U), Qₖ(−L) )</span>　　　　　 放宽界<br><span class="blue">P = min( S, Q₂ₖ(max(U, −L)) )</span>　　 可行界</div>
 <p>保证要求每侧的确定工况就已够数。若某一侧不足，可以让所有未确定项都不贡献该侧。可行要求存在同一组取值，最大端点的第 2k 名就是并集条件。由此 G ≤ P ≤ S，增大删除预算后所有边界均不增加。</p>
 ${table(['当前门槛','判定','可核查的含义'],[
 ['0 ≤ d &lt; G',mark('C'),'所有允许取值都满足。'],['G ≤ d &lt; P',mark('P'),'至少一种联合取值满足，依然存在不成立的情况。'],['P ≤ d &lt; S',mark('X'),'分开计数够，必须重复使用同一工况才能配成。'],['d ≥ S',mark('N'),'至少有一侧连候选都不足。'],['没有可用工况',mark('M'),'优先于以上规则，不将缺失解释为零效应。']],[],'compact')}
 <div class="insight attn"><b>前提会改变解释。</b>区间按笛卡尔积允许自由组合，删除工况不重估其他区间。若共享参数限制哪些端点能同时出现，“可有”可能偏乐观。逐项置信区间不能直接推出等置信度的联合结论。</div>`,
 '推导与边界　/　research/protocol.md　·　src/rift.js　·　src/reference.js')
const notes={
 fold:'保留。界值、删除层与方向冲突共用一个标尺。',count:'保留。反过来看容量何时随门槛跌落。',rank:'五组排序列可反推边界，窄屏常溢出。',flow:'节点保留身份，读数与热图相同。',plan:'保留。显示一组最低代价分派，能点名复核。',matrix:'须排除共享端点，T1 平均要读 40.69 个标记。',world:'枚举可达的正负数对，具体工况身份丢失。',knockout:'删组组合增长快，只保留逐项移除交互。',path:'前缀路径受工况录入顺序影响。',cost:'按预算找代价直接，却缺少具名分配。',balance:'库存分池直观，换门槛必须重新分池。',mask:'每个门槛一列，T3 平均要读 29.51 个标记。',forest:'原始点、区间和费用齐全，作为明细对照。',heat:'标方向和费用，绝对端点丢失。',table:'独立预计算，精确数值和状态作为强对照。'}
add('实验设计','十二种机制，三种对照',
 '先在项目内冻结任务和选择规则，再编写首轮原型。筛选围绕能回答哪些问题、需要读多少个标记、320 px 是否超宽。各项单列。',
 `<div class="columns"><div><h3>单行判定与精确值</h3><p><b>T1</b> 判断五种状态。<b>T2</b> 求让原有保证失效所需的最少移除数，即确定正负两侧中较少的工况数。<b>T3</b> 求给定 r 时的精确 G、P。</p></div><div><h3>后续行动与跨行比较</h3><p><b>T4</b> 找补足方向的最低乐观代价。<b>T5</b> 读指定工况的原始三元组或缺失。<b>T6</b> 在多行中选出保证界最高的完整集合，留给深测。</p></div></div>
 ${table(['编号','首轮表达','已解码任务','超宽次数','保留与淘汰依据'],area.map((a,i)=>[i<12?String(i+1).padStart(2,'0'):'B'+(i-11),a.name,[...a.tasks].join(' · '),a.over+' / 156',notes[a.id]]),[0,1,4],'compact')}
 <p class="small">60 个不同的情境与参数组合，另有 96 个固定种子样本。每种机制在相同 156 例上运行。表内数字仅代表已实现的解码路径，缺失路径没有被记成成功。首轮候选用独立可打开的 SVG 保存。</p>
 <h3>筛选后实际改了什么</h3>
 <p>折阶加入固定读窗和保序避让。事件扫描直接画出容量何时失效。核验配额给出工况、方向和失败后的备选。初版形态和成品分别留档。</p>
 <div class="insight"><b>重看所有原型。</b>“原理与验证”内可重放全部候选和对照，改变样本、门槛与预算。</div>`,
 '原型档案　/　src/atlas.js　·　tests/decode.js　·　results/screen.csv　·　examples/phase-1')
const chosen=['fold','count','plan','forest','heat','table'].map(find)
add('计算与信息完整性','少读几个数，代价是什么？',
 '一个读数等于一个可见值或离散状态。解码器可以直接定位已给出的行、列、门槛和预算。它不模拟视线移动，也无法估计一个人第一次学会图例需要多久。',
 `<figure class="frame">${chart('forest',[1],678,-1)}<figcaption>图 2　森林图保留了每个工况的估计和两端。浅色带为 [−4, 4]，F 能向任一侧补位。</figcaption></figure>
 ${table(['首轮实现','T1 状态','T2 破坏','T3 两界','T4 费用','T5 原值','T1 判断操作'],chosen.map(a=>[a.name,...[1,2,3,4,5].map(t=>a.metrics[t]?.reads??'—'),a.metrics[1]?.tests??'—']),[0,5],'numeric compact')}
 <p class="small">平均读数，末列为 T1 判断操作。— 表示未实现。森林图与热图的 T4 另需平均枚举 2.70 个费用组合。</p>
 <h3>为什么读数下降</h3>
 <p>初版折阶靠预计算与标注，T1–T3 的 1 / 1 / 2 与精确表持平。成品窄屏将数字移到依据区，读原值需选行、开明细。原型读数无法替代成品点击或证明几何更快。</p>
 <figure class="frame">${chart('heat',[1],678,-1)}<figcaption>热图给方向和费用。F 的 ± 表示两边都可能，但不能双计。单看这张图已无法还原 F 的上下界。</figcaption></figure>`,
 '检验　/　tests/core.js　·　tests/oracle.js　·　tests/round2.js　·　results/screen.json')
function zoom(){
 const s=new D.Scene(678,166,'读窗及保序示意')
 const width=429,d=4,max=120,x=140
 const q1={G:4.01,P:4.03,S:12},q2={G:4.05,P:4.1,S:12}
 for(const [i,mode] of ['linear','window','auto'].entries()){
   const map=S.scale(width,d,max,mode,[],14,[4,4.01,4.05])
   const y=i*55+6
   s.text(4,y+22,['线性原轴','只加读窗','保序 + 读窗'][i],14,C.ink,'start',650)
   for(const [j,z] of [q1,q2].entries()){
     s.text(127,y+12+20*j,j?'乙':'甲',11,C.mid,'end')
     S.bands(s,z,map,x,y+j*20,16)
     s.text(585,y+12+20*j,'G = '+z.G,12,C.ink)
   }
   S.gate(s,map,x,y,36)
   if(i<2)s.line(4,y+45,674,y+45,C.line,1)
 }
 return s.svg()
}
const labels={linear:'线性原轴',log:'对数轴',rank:'端点等距',window:'只加读窗',pin:'只保序',elastic:'联合读窗'}
add('几何消融','边界相距不足一像素时',
 '拿掉数字和状态字，让程序只读取 SVG 上取整到最近 CSS 像素的横坐标。T1 看三条边界是否仍在门槛的正确一侧。T6 要求最高保证界的所有并列项一个不漏，也不能多选。',
 `<figure class="frame">${zoom()}<figcaption>图 3　为说明原理单设的紧邻反例。门槛 4，轴到 120。甲乙的保证界只差 0.04。固定窗让门槛落在正确分段，单靠它仍然很难分开两个绿色端点。图中框宽不计量。</figcaption></figure>
 <div class="columns">
 <div><h3>读窗保护阈值判断</h3><p>预留 14 px。界值 ≤ d 的端点留在左边，其余移到右边。窗口中央离两侧均约 7 px，消除了严格大于与恰好相等的坐标混淆。留出窗口会挤压其他端点。</p></div>
 <div><h3>保序保护局部名次</h3><p>把 0、最大值、d 和各行当前 G 的不同值设为锚点。先减去序号乘目标间距，再用单调回归求最小平方位移，最后加回间距。其余端点分段插值。</p></div>
 </div>
 <h3>探索样本　·　24 行 × 144 张面板，图宽 112 px</h3>
 ${table(['坐标映射','T1 错 / 3,456','T6 错 / 144','距框心 &lt; 2 px','平均位移'],Object.entries(labels).map(([k,n])=>[n,b[k].errors,b[k].rankErrors,b[k].crowded,b[k].meanDisplacementPct+'%']),[5],'numeric compact')}
 <p class="small">位移为非零 G、P、S 距原线性位置的平均绝对值，占图宽的百分比。相同数据下，两项均为零错的联合映射仍移动了平均 7.763% 图宽。需要比较距离时用线性原轴或精确表。</p>
 <div class="insight attn"><b>第一轮没有赢。</b>480 张常规整数面板，全部六种映射在 112–560 px 的 T1、T6 均零错。64 组刻意极端反例上，112 px 的线性 T1 错 376/512，端点等距和固定窗均零错。此后才追加小数样本，并进一步提出联合映射。</div>
 <p class="small">平滑、离群、聚集各 48 张面板，8、24、64 组交叉。分布与种子见 scripts/precision.js。</p>`,
 '探索与消融　/　scripts/study.js　·　scripts/precision.js　·　src/scale.js　·　tests/geometry.js')
const hr=holdout.stats['112']
add('失败与再验证','180 行时，整排保护失效',
 '把前一轮版本锁定后，用另一组种子构造 60 张新面板。每个行数各 12 张。112 px 图宽时，随着不同保证界越来越多，全部错开不再可行。',
 `${table(['每张行数','线性 T1 / T6','等距 T1 / T6','固定窗 T1 / T6','联合 T1 / T6','精确表 T1 / T6'],Object.entries(hr).map(([n,r])=>[n,...['linear','rank','window','elastic','table'].map(k=>r[k].T1+' / '+r[k].T6)]),[],'numeric compact')}
 <p class="small">每格先报状态错误行数，再报最高集合错误面板数。T1 分母为每张行数乘 12，T6 分母为 12。表格使用精确数直接求解，没有坐标误差。180 行时，联合映射在 T6 上反而输给原轴与等距轴。</p>
 <h3>成品的退让方式</h3>
 <p>目标间距 2 px。若可用的最小间距将低于 1.25 px，就只保护门槛和最高两档不同的 G，加上首尾边界。这个决定来自上述失败。后续验证另用直接构造的界值，不能把它算成原保留集的预先成功。</p>
 ${numbers([[num(adaptive.queries),'状态取整判断，零错误'],[String(adaptive.panels),'最高集合判断，零错误'],[num(adaptive.unprotectedTies),'未受保护的相邻名次仍重合']])}
 <p class="small">1–500 行，72–560 px。共 ${adaptive.limited} 张面板切入有限保护。只保护前两档时，图形不适合给所有项目排精确名次。候选中的并列项仍由原始数字保留。</p>
 <h3>为什么要保留精确表</h3>
 <figure class="frame">${density()}<figcaption>示意　180 个保证界挤在 4 到 5.79 之间，横轴到 14，门槛 3。底图按 112 px 取整后横向放大五倍。右侧给出可区分位置数与最高两档的像素差。</figcaption></figure>
`,
 '压力与复核　/　results/holdout.csv　·　results/adaptive.csv　·　tests/raster.py　·　results/raster.csv')
function density(){
 const q=Array.from({length:180},(_,i)=>(400+i)/100)
 const s=new D.Scene(678,184,'拥挤时的三种处理')
 for(const [i,mode] of ['linear','elastic','auto'].entries()){
    const scale=S.scale(112,3,14,mode,[],14,q)
    const y=8+60*i
    const cols=q.map(v=>Math.round(scale.x(v)))
    s.text(4,y+13,['线性原轴','全量保序','有限保序'][i],13,C.ink,'start',650)
    s.text(670,y+13,'不同位置 '+new Set(cols).size+' / 180　·　最高两档差 '+(cols.at(-1)-cols.at(-2))+' px',12,C.mid,'end')
    s.box(4,y+20,670,22,C.faint)
    for(const x of new Set(cols))s.box(57+5*x,y+21,3.4,20,C.C)
    s.box(57+5*cols.at(-1),y+18,3.4,26,C.X)
 }
 return s.svg()
}
function patches(){
 const s=new D.Scene(678,70,'读窗内的像素采样位置')
 const scale=S.scale(112,4,12,'auto',[],14,[6,3,1,0])
 for(const [j,[G,P,Smax]] of [[6,9,10],[3,8,9],[1,3,11],[0,2,4]].entries()){
    const x=j*170+26
    S.bands(s,{G,P,S:Smax},scale,x,10,23)
    S.gate(s,scale,x,10,23)
    const a=x+scale.probe
    for(const f of [-3.5,3.5]){s.line(a+f,18,a+f,25,C.ink,1);s.line(a-3.5,21.5+f,a+3.5,21.5+f,C.ink,1)}
    s.text(x+56,55,['必有','可有','误配','未达'][j],13,C.ink,'middle',650)
 }
 return s.svg()
}
add('交叉检验','从区间输入到截图，逐层回读',
 '独立检查数学结果、源图元和像素。只核对模型内部字段会漏掉文字截断与绘制错误。只看截图又很难知道错误来自算法还是显示。',
 ` ${numbers([[num(core.queries),'独立参考查询均通过'],[num(core.worlds),'小样本取值组合'],[num(core.deletionSubsetsChecked),'逐世界检查的删除子集']])}
 <p><b>怎样避免自证。</b>主算法按端点排序，独立参考按事件扫描并把宽区间分给较少一侧。小规模 4,950 次查询枚举所有符号取值，至多 6 组时还枚举删除。较大规模 6,463 次另用增广路匹配核对可行性。首轮 6,708 次已声明的 SVG 解码均与独立计算一致。</p>
 <p class="small">第二轮双宽度测试另验 ${num(round2.exactSummaryFields)} 个摘要字段、${num(round2.firstFailures)} 个失效阶跃及 ${num(round2.planEntries)} 个分配条目。一次发现 −4.03 的窄屏截断，调整数值列后通过回归。</p>
 <h3>再从浏览器截图读取色块</h3><figure>${patches()}<figcaption>采样位置示意　每个内框中的小正方形表示取样区域。实际测量来自浏览器生成的 PNG。</figcaption></figure>
 ${table(['实际图宽','方法','T1 内窗错误 / 3,456','T6 扫描线错误 / 144'],[112,320].flatMap(w=>['linear','window','auto'].map(k=>[w+' px',k==='auto'?'成品读窗':labels[k],raster.scores[w][k].t1??'无内部窗口',raster.scores[w][k].t6])),[2,5],'numeric compact')}
 <p>在 Chromium 的 1 倍像素比下重画同一批 144 张小数面板，保留纹理和游标。程序在已知窗心采样 7 × 7 像素的通道中位数，以最近底色解码 T1。另沿一条水平线寻找最右绿色像素，解码 T6。两种实验的读数不同，坐标误差和抗锯齿误差也不一样。</p>
 <div class="insight"><b>可验证的增益。</b>相同输入和分段，仅改变坐标，成品有助于这两个特定的几何解码器。它们知道位置和颜色。色觉、图例学习、触摸寻找和读图速度仍要单独做人的实验。</div>`,
 '交叉验证　/　tests/oracle.js　·　tests/round2.js　·　tests/raster.py　·　results/raster.csv')
const aa=systems.rows[1].slice(1),branches=B.walk(aa,4,1)
const displays=branches.rows.map(row=>[V.id(row.i)+'　'+systems.g[row.i],row.fee,...['+','0','-'].map(k=>{
 const v=row.outcomes.find(a=>a.side===k)
 return v?'<span class="br '+v.state+'">'+R.labels[v.state]+'　'+(v.cost===null?'无解':'余 '+v.cost)+'</span>':'—'
})])
add('工程决策','便宜的第一步失败了，下一步查谁？',
 '合成场景“请求合并”。正数表示延迟增加，负数表示延迟降低。门槛 4 ms，容许任意缺失一组。已有 A 确定为正，C、D 确定为负。还需再确认一个正向工况。',
 `<figure class="frame">${chart('plan',[1,2],678,1)}<figcaption>图 4　绿色已满足，蓝色待核验。第一行 F 与 A 填正向两个位置，C、D 填负向。第二行有复用冲突，无法靠三个工况填满四格。</figcaption></figure>
 <h3>把下一个结果分成三个互斥分支</h3>
 ${table(['工况','本次费用','正向 &gt; 4','中间 [−4, 4]','负向 &lt; −4'],displays,[],'branch')}
 <p class="small">每格显示该结果成立后的判定及后续最低费用。“—”表示输入范围不允许。按假设，确认一次支出一次费用。单位为机时，费用可加，不估计任何结果的概率。</p>
 <div class="insight"><b>沿一条不利分支试走。</b>先查 F 花 1。若 F 没有超过 +4，改查 G 再花 2。若 G 超过 +4，总共花 3 就能补足。若 G 仍不够，B 还可能补位。对 E 的任何结果都无法减少当前正向缺口。</div>
 <div class="columns"><div><h3>求最低费用</h3><p>已知确定项优先填槽。其余工况按顺序进入两个配额的动态规划，每一项只可跳过、用于正向、用于负向三选一。反向更新防止复用，回溯给出一条可复核的最低代价路径。</p></div>
 <div><h3>用穷举反查分支</h3><p>在 ${branch.undecided} 个未决输入中，逐一检验 ${num(branch.choices)} 个选择与 ${num(branch.branches)} 个可能分支。另一套程序枚举 ${num(branch.assignments)} 个符号组合，状态及后续最低费用一致。没有推出最优期望策略。</p></div></div>`,
 '逐次复测　/　src/branch.js　·　tests/branch.js　·　results/branch.csv　·　费用仅为有利下界')
const aggregateMistakes=Object.entries(study.misuse).filter(([k])=>k!=='needle')
const sumMetric=k=>aggregateMistakes.reduce((n,[,v])=>n+v[k],0)
const familyNames=['对称','偏态','重尾','双峰','并列','宽区间','高缺失','同向']
add('分布与数据迁移','哪些数据会触发复用错误？',
 '常规合成样本共 3,840 行，覆盖 8 类分布、2 至 64 个工况、0 至 2.8 倍的区间噪声。每类 480 行。下面只改算法是否要求工况互斥，数据和任务均相同。',
 `${table(['分布族',...familyNames,'合计'],[['放宽后通过',...aggregateMistakes.map(([,v])=>v.accepted),num(sumMetric('accepted'))],['其中误配',...aggregateMistakes.map(([,v])=>v.invalid),sumMetric('invalid')],['无数据',...aggregateMistakes.map(([,v])=>v.missing),sumMetric('missing')]],[],'numeric compact')}
 <p>如果直接分别数正、负两侧，${num(sumMetric('accepted'))} 项会被接受，其中 ${sumMetric('invalid')} 项无法同时满足。高缺失族贡献 36 项。这检验了一个错误简化的后果，不能推断人看森林图时会犯同样的错。</p>
 <h3>把月份当作可区分的工况</h3>
 <p>另取 NASA GISTEMP v4 在 2012–2024 年公布的 156 个全球月度距平数值。对 2013–2024 年的每月计算本年减上年同月，得到 12 行 × 12 个月。每个差值人为增加 ±0.01℃ 容差，核验代价统一设为 1，均为演示假设。</p>
 <figure class="frame">${chart('fold',[0,1,2,3],678,2,publicIR)}
 <figcaption>图 5　示出前四年，单位 0.01℃。门槛 5，容许任意移除 1 个月。各月份的时间相关性未建模。这里的“可有”只说明直积条件下存在可行组合，不代表观测置信度。</figcaption></figure>
 <div class="insight"><b>没有显示额外优势。</b>门槛取 0、5、10、20，剔除预算取 0、1、2、4。192 项判定中，65 必有、10 可有、117 未达。112 和 320 px 上，线性与成品读窗的 T1、T6 均无取整错误。这个例子未出现误配。</div>
 <p class="small">公开数值来源为 ${link('https://data.giss.nasa.gov/gistemp/','GISTEMP Team (2026)')} 的 ${link('https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts%2BdSST.txt','全球 LOTI 月表')}，访问于 2026-12-26。方法背景见 ${link('https://doi.org/10.1029/2023JD040179','Lenssen 等 (2024)')}。人工容差没有取自该论文。本实验不研究气候趋势或归因。</p>`,
 '数据迁移　/　research/transfer.md　·　data/gistemp-2012-2024.csv　·　results/transfer.csv')
const tokenTable=tokens.data.map(a=>[a.name,num(a.cells),...['longObjects','flatTuples','ir','packed'].map(k=>num(a.o200k_base[k])),a.o200k_base.savedVsFlatPct+'%'])
add('复用与编辑','同一份短语法，编译成两种矢量格式',
 'RIFT v1 用行首放名称，工况名只写一次。每格为 [下界, 估计, 上界, 费用]，费用缺省为 1，缺失写 null。下面的最小例子可直接粘贴到实验台的“数据”窗口。',
 `<pre>${esc(read('examples/mini.json').trim().replace(',"rows"',',\n "rows"'))}</pre>
 <figure class="frame">${chart('fold',[0,1],678,1,JSON.parse(read('examples/mini.json')))}
 <figcaption>图 6　由上面原文直接生成。X 有两组方向确定，Y 只靠一条宽区间，不能算出正负两份证据。</figcaption></figure>
 <h3>更短的数据传输写法</h3>
 <p>无损短码增加一个四整数键 p = [f, o, b, k]。f 是十进放大倍数，o 是放大后的最小下界，b 大于所有半区间宽度，k 是最大费用。将放大后的 L、x、U 与费用 c 合在一个非负整数内。</p>
 <pre>code = (((L − o) × b + (x − L)) × b + (U − x)) × k + c − 1</pre>
 <p class="small">按 k、b、b 依次取余并整除即可还原。不能按 10⁶ 以内的十进倍率精确转换、超出安全整数、往返不一致或长度不降时自动保留可读版。${num(ir.scenes)} 个场景中 ${ir.packed} 个使用短码，${ir.fallback} 个回退，核对 ${num(ir.cells)} 个单元。</p>
 ${table(['场景','单元','逐条对象','扁平数组','可读 IR','短码输出','较扁平少'],tokenTable,[],'numeric compact')}
 <p class="small">本地 gpt-tokenizer 4.1.2 的 o200k_base 参考计数，另附 cl100k_base。逐条对象重复名称，扁平数组每格固定四位，缺失也保留四个位置。边界反例回退可读版。未计一次性解码器或格式说明，不能据此预测特定模型账单。</p>
 <div class="insight"><b>编辑工作流。</b>导出 SVG 可编辑独立线、点、色块和文字。PPTX 使用 16∶9 原生形状与文本框。五页示例含 ${slides.nativeShapes} 个原生对象，其中 ${slides.nonemptyText} 个有文字，没有嵌入整页截图。图元可改，编辑后不会自动重算公式。</div>`,
 '实现　/　src/rift.js　·　src/draw.js　·　src/export.js　·　src/pptx.js　·　results/tokens.json')
const sizes=browser.screens.map(v=>[v.viewport.join(' × '),v.dataWidth,Math.round(v.activeLayerHeight*10)/10,v.fullRowsInFirstViewport,...['fold','forest','heat','table'].map(k=>v.rowsWithoutVerticalScroll[k])])
add('可用性与个人实验','从离线入口检查到个人结果下载',
 '把最终 HTML 当作用户拿到的本地文件打开。每个内核测试 4 种宽度、6 个数据情境和 6 个正式视图。内置 15 个初版原型也逐一切换。测试点击只用于检验流程。',
 `${table(['视口','轴宽','粗层高','首屏行','尺','森林','热图','表'],sizes,[],'numeric compact')}
 <p class="small">尺寸均为 CSS px，来自 Chromium 默认服务延迟例。首屏行数从页面最上方计，右四列是图版内部无需滚动就完整呈现的行数。默认共七行。图版比森林图显示更多行，但精确表同样能容纳七行。</p>
 <h3>程序覆盖到的行为</h3>
 <ul>
 <li>两个引擎共 ${browser.renderedBoards+webkit.renderedBoards} 个正式图版，逐个检查 SVG 文字外框、裁切和横向溢出。390 px 下分别点按 40 个项目，验证分页后选中项及追查联动。</li>
 <li>导出并回读 SVG、PPTX、CSV、可读与短码 JSON，重载后核对当前行和横轴。另查临时移除、模拟复测、推演路径、摘要与盲测导出。两个引擎共 80 份文件，结果只记汇总。</li>
 <li>另用 Chromium 检查 ${extremes.runs} 组极端布局。包含全缺失、240 行、64 组、长名称和科学计数法。图中允许以省略号或约等号缩写，读原数须用明细或 JSON。</li>
 </ul>
 <div class="insight attn"><b>测试边界。</b>${browser.engine} 与 ${webkit.engine} 是桌面环境中的自动化浏览器，未在实体手机、系统文件预览器或 Microsoft PowerPoint 中测试。WebKit 的断网模拟连本地读取也会拦截，故全程拦截 HTTP(S)，仅在本地导航与文件读取时暂停该模拟。</div>
 <h3>个人盲测怎样使用</h3>
 <div class="columns"><div><h3 class="sm-head">实际使用组</h3><p>比较带数字的折阶、森林图和精确表。三者都隐藏最终判定，两种汇总与原始区间需要的计算不同，衡量的是整体使用体验。</p></div><div><h3 class="sm-head">几何组</h3><p>保持分段相同，隐藏界值数字，比较保序读窗、线性轴与等序轴。题图外观可辨。练习不计分，正式题隐藏方法名和答案。</p></div></div>
 <p class="top-space">每轮 9 或 18 题，T1、T2、T6 与三种方法在每个九题块均衡交叉。题目实例不同，难度未严格匹配。计时从呈现到选择，跳过按未答对计，正确题且未失焦或改变视口时才计入中位秒。题目、种子与完整答案可下载。没有把自动操作汇成参与者成绩。</p>
 <p class="small">下一步若招募参与者，应事先指定学习阶段、反平衡顺序、主要任务及排除规则，控制题目难度，用独立新样本记录速度与错误率的共同变化。</p>`,
 '交互核验　/　tests/browser.py　·　results/browser.json　·　results/webkit.json　·　src/trial.js')
const refs=[
 ['https://pubmed.ncbi.nlm.nih.gov/4027319/','Gail & Simon (1985)','定性交互已有统计定义。这里检验给定区间的可满足性。'],
 ['https://pmc.ncbi.nlm.nih.gov/articles/PMC8647927/','Ballarini 等，亚组图形综述','森林图与其他亚组显示已有丰富比较。独立保留森林图。'],
 ['https://gtvalab.github.io/assets/files/23-chi-causalvis.pdf','Causalvis (2023)','异质效应分面与零线已有先例。输入区间本身不识别因果。'],
 ['https://arxiv.org/abs/2011.14999','Broderick 等，有限样本稳健性','删除少量样本如何影响结论已有研究。这里固定其他区间。'],
 ['https://idl.uw.edu/papers/boba','Boba，分析路径敏感性','已有工具呈现多种分析选择下的结果。这里专注删组与阈值。'],
 ['https://vcg.seas.harvard.edu/publications/20140101-upset-visualization-of-intersecting-sets','UpSet，集合交叠','交集可视化已有成熟方案。此处将重复占用变成可行性差额。'],
 ['https://courses.ischool.berkeley.edu/i247/f05/readings/Rao_TableLens94.pdf','Rao & Card，Table Lens','焦点与上下文的局部放大有先例。窗内只保留严格判断。'],
 ['https://www.jstatsoft.org/article/view/v102c01','单调回归与 PAVA','带最小间距的坐标投影使用已有的单调回归算法。'],
 ['https://vis.csail.mit.edu/pubs/vega-lite/','Vega-Lite，声明式图形','表达与选择可按语法组合。这里使用针对该条件问题的短 IR。'],
 ['https://idl.uw.edu/papers/crowdsourcing-graphical-perception','Heer & Bostock (2010)','图形感知需要真实读者和受控任务。几何解码只是一种代理。']]
add('研究来源与复现','如何复查，如何推翻',
 '本研究的设计主张限于一组可执行的组合。将方向独占、删除层与阈值边界编译到同一行，再把误配区、局部读窗和具名复测连接起来。各组成部分均有既有研究背景。未作系统综述或全球首创认定。',
 `${table(['可点击的文献与原始材料','本项目与已有工作的关系'],refs.map(([url,n,d])=>[link(url,n),d]),[],'refs')}
 <p class="small">更多来源见 research/prior-art.md。公开数据的版本与日期见第 9 页。演示稿结构参考 ${link('https://ecma-international.org/publications-and-standards/standards/ecma-376/','ECMA-376')} 与 ${link('https://learn.microsoft.com/en-us/office/open-xml/presentation/how-to-create-a-presentation-document-by-providing-a-file-name','Microsoft PresentationML 文档')}。</p>
 <h3>最短复现路径</h3>
 <pre>npm test
npm run study
npm run build
python3 tests/browser.py
python3 tests/raster.py</pre>
 <p class="small">前三步使用 Node.js 内置模块。浏览器、分词器、演示稿和 PDF 核验需要可选测试依赖，按源码包 README 安装。内置实验室本身无需安装。检查版本可运行 sha256sum -c research/protocol.sha256。</p>
 <div class="insight"><b>可反驳的结论。</b>替换为新来源、靠近零的长尾、强关联、接近饱和的锚点或更多并列值。若几何错误增加、变形损失不可接受，或真实读者没有获益，保留精确表和线性轴。证据尚不足以推荐用一种显示取代全部基线。</div>`,
 '复现入口　/　README.md　·　research/selection.md　·　research/protocol.md　·　results/')
const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>RIFT 反转尺 · 设计与验证</title><style>${css}</style></head><body>${pageList.join('\n').replaceAll('__COUNT__',String(pageList.length).padStart(2,'0'))}</body></html>`
fs.writeFileSync('research/report.html',html)
console.log(pageList.length+' report pages, '+Buffer.byteLength(html)+' bytes')
