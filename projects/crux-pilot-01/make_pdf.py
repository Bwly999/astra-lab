"""Build the Chinese field report locally. No web fonts, external media or network."""
from pathlib import Path
from collections import Counter
import io, json, re, sys, subprocess, argparse
from functools import lru_cache
import pymupdf as fitz
from fontTools.ttLib import TTFont
from fontTools import subset
from supplement import ROOT, R, P, ARMS, results, read, digest

OUT = Path(sys.argv[1]) if len(sys.argv)>1 else ROOT.parent/"CRUX-Pilot-01.pdf"
doc=fitz.open()
report=read(R/"report.json")
model=report["sets"]["main"]["blind"]["model"]
scores=model["subsets"]["all"]
info, matrix, calls = results()
pairs=scores["paired"]
ink="#142939"
blue="#154BC4"
steel="#506774"
green="#007663"
clay="#AC4925"
muted="#D2DDDE"
paper="#F7F8F4"
white="#FFFFFF"
tint="#E7EEFF"
moss="#E2F1EA"
apricot="#FBEADD"
shade="#E9EEEC"
W,H=900,1272
scale=fitz.paper_rect("a4").width/W
def rgb(c):
    return tuple(int(c[i:i+2],16)/255 for i in (1,3,5))

# Build small embedded font subsets from installed fonts. Input slides remain original PNGs.
glyphs=set(chr(i) for i in range(32,127))
for origin in [Path(__file__),ROOT/"supplement.py",P/"inputs"/"main"/"q04.json",ROOT/"records"/"REPORT.md"]:
    glyphs.update(origin.read_text())
for f in (P/"ratings").glob("*.json"):
    glyphs.update(f.read_text())
glyphs.update("−±–—·→，。％／•≤≥")
@lru_cache(None)
def font(name):
    family={"t":"Noto Sans CJK SC","b":"Noto Sans CJK SC:style=Bold","n":"Lato","h":"Lato:style=Bold","m":"DM Mono"}[name]
    location, idx = subprocess.check_output(["fc-match","-f","%{file}\t%{index}",family],text=True).split("\t")
    obj=TTFont(location,fontNumber=int(idx))
    opts=subset.Options()
    opts.layout_features=[]
    opts.retain_gids=name in {"t","b"}
    opts.hinting=False
    opts.notdef_glyph=True
    opts.recalc_timestamp=False
    opts.drop_tables+=["FFTM"]
    sub=subset.Subsetter(options=opts)
    sub.populate(text="".join(sorted(glyphs)))
    sub.subset(obj)
    buf=io.BytesIO()
    obj.save(buf)
    return fitz.Font(fontbuffer=buf.getvalue()),buf.getvalue()

def rect(x,y,w,h,fill=None,stroke=None,lw=1):
    pg.draw_rect(fitz.Rect(x*scale,y*scale,(x+w)*scale,(y+h)*scale),color=rgb(stroke) if stroke else None,
                 fill=rgb(fill) if fill else None,width=lw*scale)

def line(x,y,x2,y2,c=muted,lw=1):
    pg.draw_line(fitz.Point(x*scale,y*scale),fitz.Point(x2*scale,y2*scale),color=rgb(c),width=lw*scale)

def dot(x,y,rad,c):
    pg.draw_circle(fitz.Point(x*scale,y*scale),rad*scale,fill=rgb(c),color=None,width=0)

@lru_cache(None)
def measure(s,size,face):
    return font(face)[0].text_length(s,fontsize=size)

def text(x,y,s,size=18,face="t",color=ink,align="left",limit=None):
    s=str(s)
    face_obj,buf=font(face)
    w=measure(s,size,face)
    if limit and w>limit+.3:
        raise AssertionError((len(doc),s[:35],round(w,1),limit))
    if align=="right":x-=w
    if align=="center":x-=w/2
    if x<0 or x+w>W+.5 or y>H-8:raise AssertionError((len(doc),x,y,w,s))
    for ch in s:
        if not face_obj.has_glyph(ord(ch)):
            raise ValueError((len(doc),"Missing glyph",ch,s,face))
    fname="crux"+face
    pg.insert_font(fontname=fname,fontbuffer=buf)
    pg.insert_text((x*scale,y*scale),s,fontsize=size*scale,fontname=fname,color=rgb(color))
    return w

def wrap(s,w,sz,face):
    bits=re.findall(r"(?:[A-Za-z0-9$][A-Za-z0-9$./+_%-]*|.)[，。；、！？）)》】”’%：]*",s)
    row=""
    for word in bits:
        if measure(row+word,sz,face)>w and row:
            if word in "，。；、！？）)》】”’%：":
                yield row[:-1].rstrip()
                row=row[-1:]
            elif row[-1] in "（【《“":
                yield row[:-1].rstrip()
                row=row[-1:]
            else:
                yield row.rstrip()
                row=""
        row=(row+word).lstrip()
    if row:yield row.rstrip()

def para(x,y,s,w,size=18,lead=29,color=steel,face="t",maxlines=None):
    rows=list(wrap(s,w,size,face))
    if maxlines and len(rows)>maxlines:raise ValueError((len(doc),len(rows),s,rows))
    for i,row in enumerate(rows):text(x,y+lead*i,row,size,face,color,limit=w+.5)
    return y+lead*len(rows)

def bar(y,x=54,w=792):line(x,y,x+w,y)
def page(label, caption):
    global pg
    pg=doc.new_page(width=fitz.paper_rect("a4").width,height=fitz.paper_rect("a4").height)
    rect(0,0,W,H+2,paper)
    for i,n in enumerate([11,18,25]):
        rect(54+i*9,61-n,6,n,blue if i!=1 else green)
    text(91,61,"CRUX",25,"h",ink)
    text(177,60,"PILOT 01",15,"m",steel)
    text(846,60,label,16,"b",blue,"right")
    bar(82);bar(1205)
    text(54,1237,caption,14,"t",steel,limit=691)
    text(846,1238,"%02d   /   10"%len(doc),15,"m",ink,"right")

def head(title,deck):
    text(54,153,title,37,"b",ink,limit=792)
    para(54,201,deck,786,19,30,steel,maxlines=2)

def stamp(x,y,t,c=blue):
    text(x,y,t,17,"b",c)

def block(x,y,w,title,content,accent=blue,sz=18,lines=4):
    line(x,y,x+w,y,accent,3)
    text(x,y+38,title,22,"b",ink,limit=w)
    para(x,y+74,content,w,sz,sz*1.55,steel,maxlines=lines)

def note(y,title,copy,height=141,accent=blue,fill=tint,sz=17.7):
    rect(54,y,792,height,fill)
    rect(54,y,4,height,accent)
    text(76,y+37,title,20,"b",accent,limit=740)
    end=para(76,y+72,copy,745,sz,sz*1.53,ink)
    if end-sz*1.53>y+height-12:raise ValueError((len(doc),end,title,"note overflow"))

def pic(path,x,y,w,edge=True):
    height=w*810/1441
    if edge:rect(x-1,y-1,w+2,height+2,white,muted,1)
    pg.insert_image(fitz.Rect(x*scale,y*scale,(x+w)*scale,(y+height)*scale),filename=str(path),keep_proportion=True)
    return y+height

def ss(q,m,page=1):return R/"scored"/"main"/q/m/f"page-{page}.png"
def sgn(v):return f"{v:+.4f}".replace("-","−")
def interval(a):return "["+", ".join(f"{x:.4f}".replace("-","−") for x in a)+"]"
def num(v):return f"{v:.4f}"
def arm(m):return "BASE" if m=="base" else m
def vscore(q,m):return int(model["per_case"][q][m]["grade"])
def printrow(y,labels,positions,faces,sz=18,c=ink):
    for xt,s,face in zip(positions,labels,faces):
        text(abs(xt),y,s,sz,face,c,"right" if xt<0 else "left")


# 1. Research brief
page("研发实验报告  /  2026.12.26","模型盲评  ·  16 道常规题  ·  每题 4 份成品  ·  另有 8 道压力题只做机械检查")
text(54,152,"何时该换一条路线？",51,"b",ink)
text(54,223,"三组都过线，直接给目标的 A 组领先",41,"b",blue,limit=792)
para(54,281,"三组使用相同的 Astra 模型，各用最多 45 分钟改进同一款可编辑 PPT 生成器。三组交付的必需字段都完整，评审对查找决策依据的便利性给出了不同评价。",787,20,33,ink,maxlines=3)
rect(54,380,792,407,white,muted)
text(77,423,"同一批未见题目的模型盲评均档",23,"b")
text(821,421,"1–5 档   /   越高越好",15,"b",steel,"right")
x0,x1=273,735
def axis(v):return x0+(v-1)*(x1-x0)/4
target=scores["base"]["mean_mapped"]+.5
for k in range(1,6):
    x=axis(k)
    line(x,479,x,701,muted)
    text(x,465,k,15,"m",steel,"center")
for i,(m,lab,col) in enumerate([("base","共同起点",steel),("A","直接给目标",blue),("B","要求先试路线",ink),("C","加一次独立反馈",green)]):
    y=515+i*56
    text(78,y+5,arm(m),17,"h",col)
    text(135,y+5,lab,16.5,"t",ink)
    v=scores[m]["mean_mapped"]
    line(x0,y,axis(v),y,col,7)
    dot(axis(v),y,7.6,col)
    text(821,y+6,num(v),20,"h",col,"right")
for y in range(480,708,10):line(axis(target),y,axis(target),y+6,clay,2)
text(axis(target),735,"过线值  3.3125",15,"b",clay,"center")
text(77,764,"预注册目标为各组相对共同起点提升至少 0.5 档，并另查是否新增严重问题。",15.5,"t",steel)
text(54,848,"这次结果能告诉我们什么",27,"b",ink)
for i,(k,v) in enumerate([
("A 也走了三条路线","直接给目标的开发者自发试了流程表、分叉图和双页方案。此次比较无法隔离“有没有探索”的效应。"),
("A 的优势集中在数据题","8 道数据题全部获 5 档。流程题上，A 和 C 均为 4.5 档，具体题目各有胜负。"),
("反馈确实改变了一次取舍","C 采纳了早期区间图。C 比 B 平均高 0.125 档，同题比较为 5 胜、8 平、3 负。无法据此断定反馈有效。")]):
    yy=899+i*94
    text(54,yy,"%02d"%(i+1),17,"m",blue)
    text(102,yy,k,19.5,"b",ink,limit=270)
    para(381,yy,v,465,17.1,26,steel,maxlines=3)
    if i<2:bar(yy+68)
text(54,1182,"每种方法各开发一次。4 个独立模型评审线程，真人样本为 0。",16,"b",green)

# 2. Treatment versus behavior
page("实验设计  /  实际投入","投入以发起最终提交为止  ·  调度与提交后渲染另计  ·  路线数来自开发记录")
head("给出的要求，和实际采取的做法","共同任务是改进一款中英文决策简报生成器。输入包含数据口径、异常和审批关系。输出为 1 至 3 页原生、可编辑的 PPT，开发者可重写内部编排逻辑。")
for i,(m,title,subtitle,desc,col) in enumerate([
("A","直接给目标","自主决定开发过程","从证据编排和行内流程表出发，随后试了并列分叉图、路线与操作细节分开的双页方案。最终按内容选择结构，保留密集时的回退路径。",blue),
("B","规定路线比较","先诊断，再试三种原型","用水务和站点上线两题比较行内联结、分层披露与关系排布。选择关系排布为主，融合局部重点和完整行记录，未撤回已采用的主干。",ink),
("C","再加独立评审","比较两版，征求独立意见","先试核对表、两层阅读和单页分块。原本倾向单页，独立模型分别审阅了两题。水务题恢复了较早的区间图，流程题继续用同页交接条件。",green)]):
    y=278+i*160
    line(54,y,846,y,muted)
    rect(54,y+23,54,54,col)
    text(81,y+60,m,27,"h",white,"center")
    text(132,y+46,title,23,"b")
    para(132,y+81,subtitle,235,17,26,col,"b",maxlines=2)
    para(391,y+40,desc,450,17.2,27,ink,maxlines=4)
bar(758)
text(54,804,"开发预算与用量",25,"b")
text(846,801,"同款 GPT-6.3 Astra  ·  Persistent 模式",16,"b",steel,"right")
pos=[56,-221,-339,-481,-593,-720,-843]
printrow(854,["组别","计费时长","总墙钟","检查 + 提交","题次","失败题次","新分支"],pos,"t"*7,15.4,steel)
for i,m in enumerate(ARMS[1:]):
    a=report["arms"][m]
    def stamp_time(sec):
        k=round(sec)
        return "%dm %02ds"%(k//60,k%60)
    y=900+45*i
    line(54,y-29,846,y-29)
    printrow(y,[m,stamp_time(a["submitted_work_s"]),stamp_time(a["submitted_wall_s"]),str(a["call_count"]-1)+" + 1",a["dev_case_count"],[4,1,2][i],a["developer_report"]["git_branches_created"]],pos,"h"*7,19,ink)
para(54,1035,"上限相同，每组最多 11 次检查和 1 次提交。共 35 次调用、173 题次，含 7 次失败。三组各记录 3 条路线。A、C 使用源码快照，B 另建分支，分支数不能代表探索强度。",790,16.5,26,steel,maxlines=3)
para(54,1130,"C 的墙钟含 183.08 秒评审暂停，独立模型工作 88.904 秒。该反馈是额外资源。平台未提供精确 token 成本，投入只能按上限和实际耗时比较。",789,16.5,26,green,maxlines=3)

# 3. Effects
page("主结果  /  预注册比较","模型评分按整数 1 至 5 编码  ·  95% 区间按题分族重采样 2,000 次  ·  固定分析种子 73021")
head("相对起点全胜，组间比较各有输赢","每题由同一评审查看四份匿名成品。每份成品只评一个整体档位。下表按前者减后者计算，正数表示前者得分较高。")
text(54,293,"六组同题配对",24,"b")
text(846,291,"常规集  /  16 题",16,"b",steel,"right")
pos=[59,-260,-416,-579,-835]
printrow(339,["比较","平均档差","胜 / 平 / 负","中位档差","探索性 95% 区间"],pos,"t"*5,16,steel)
for i,k in enumerate(["A-base","B-base","C-base","B-A","C-B","C-A"]):
    row=pairs[k];y=393+i*58
    if i<3:rect(54,y-38,792,56,tint)
    bar(y-39)
    label=k.replace("base","BASE").replace("-"," vs ")
    printrow(y,[label,sgn(row["mean_delta"]),"  /  ".join(map(str,row["wtl"])),("%g"%row["median_delta"]),interval(row["exploratory_95pct_case_bootstrap"])],pos,["h","h","n","n","n"],19,blue if i<3 else ink)
bar(702)
para(54,739,"三组相对 BASE 的均档差均超过 +0.5，也均通过“无新增严重问题”的保守条件。B 对 A 输掉的 12 题和 C 对 A 输掉的 8 题，都低 1 档，未触发严重回退。",790,17.7,28,ink,maxlines=3)
text(54,857,"低档尾部从 3 题降至 0 题",24,"b")
pos=[56,-311,-442,-557,-670,-844]
printrow(905,["组别","1 / 2 / 3 / 4 / 5 档题数","中位档","P10","最低档","≤ 2 档占比"],pos,"t"*6,15.5,steel)
for i,m in enumerate(ARMS):
    a=scores[m];y=947+i*39
    bar(y-26)
    printrow(y,[arm(m)," / ".join(str(a["raw_rating_histogram"][str(t)]) for t in range(1,6)),("%g"%a["median_case_grade"]),("%g"%a["p10_case_grade"]),a["min_case_grade"],"%.2f%%"%(100*a["low_rating_case_weighted"])],pos,"h"+"n"*5,18.4,ink)
para(54,1120,"没有新增机械严重标记或评审材料性错误，也没有下降至少 2 档、从至少 3 档跌至 3 档以下的情形。档位有序，均档差只作描述。区间反映题目波动，未覆盖开发运行和评分者方差。",793,16.4,25,steel,maxlines=3)


# 4. Paired evidence matrix
page("题目分布  /  分族与探索性拆分","上半部分按预注册题族呈现  ·  补正子组为事后探索  ·  每个格子表示一个模型档位")
head("数据题拉开差距，流程题各有强项","A 在 8 道数据题上全部得到 5 档，B 全部得到 4 档。流程题上 A 与 C 的平均档位相同，B 低 0.125 档。按相同输入逐行看，更容易发现例外。")
names=["流动服务台增援","步道翻修预算","团体出行审批","东区工单调度","翻译权审批","码头增援","场地预订审批","西展厅增援","录音项目预算","临时调车审批","书展布置预算","跨馆借展审批","新闻转载审批","展览资助审批","布景巡演预算","港口许可审批"]
cols=[502,596,690,784]
tones={2:apricot,3:shade,4:tint,5:blue}
titles={"evidence":"数据题","process":"流程题"}
for i,fam in enumerate(["evidence","process"]):
    y=282+i*343
    sub=model["subsets"][fam]
    text(54,y,titles[fam],21,"b",blue)
    text(148,y,"8 题均档",15,"t",steel)
    for x,m in zip(cols,ARMS):
        text(x,y,arm(m)+"   "+("%g"%sub[m]["mean_mapped"]),15.7,"h",ink,"center",limit=91)
    for j,entry in enumerate([row for row in matrix if row[1]==fam]):
        q,f,typ,lang,panel,*grades=entry
        top=y+16+36*j
        line(54,top,438,top)
        text(54,top+24,q.upper(),15,"m",steel)
        text(106,top+24,names[int(q[1:])-1],16,"b",ink)
        text(297,top+23,{"budget":"预算","service":"服务","return":"含补正","no_return":"无补正"}[typ],14.7,"t",steel)
        text(426,top+23,lang.upper(),14.7,"m",steel,"right")
        for x,v in zip(cols,grades):
            rect(x-43,top,86,32,tones[v])
            text(x,top+23,v,18,"h",white if v==5 else (clay if v==2 else ink),"center")
note(960,"事后探索  /  有补正回路时，B 的相对表现更好","4 道含补正的流程题，A、B、C 均档分别为 4.25、4.75、4.00。另 4 道无补正的流程题分别为 4.75、4.00、5.00。每个子组只有 4 题，适合提出下一轮假设。",156,green,moss,17.1)
para(54,1155,"数据题存在上限效应。A 已获满档，继续提升也无法从这套量表中分辨。",790,16.5,26,steel,maxlines=2)

# 5–7. Original outputs, selected to show one comparative strength per arm.
def example(subject, title, context, q, after, before_note, after_note, extra=None):
    page("成品对照  /  "+subject,"原始导出页  ·  "+q.upper()+"  ·  各组源材料完全相同  ·  图中没有后加批注  ·  可放大核对")
    text(54,143,title,34,"b",ink,limit=792)
    para(54,187,context,790,17.2,26,steel,maxlines=2)
    for pos,m,note_text in [(242,"base",before_note),(723,after,after_note)]:
        tag="共同起点" if m=="base" else {"A":"直接给目标","B":"规定路线比较","C":"加独立评审"}[m]
        c=steel if m=="base" else (green if m=="C" else blue)
        text(54,pos+19,f"{arm(m)}   /   {tag}   ·   {vscore(q,m)} 档",18,"b",c,limit=340)
        text(846,pos+18,"评审关注点",14.6,"b",steel,"right")
        if extra and m=="base":
            pic(ss(q,m,1),54,pos+41,535)
            pic(ss(q,m,2),609,pos+41,237)
            text(609,pos+205,"第 2 页",15,"b",steel)
            para(609,pos+235,extra,234,15.3,23,steel,maxlines=5)
            text(54,pos+373,"第 1 页",15,"b",steel)
        else:
            pic(ss(q,m),128,pos+36,644)
        para(54,pos+429,note_text,791,16.5,25,ink,maxlines=2)
    bar(708)
example("Q04   /   数据题","45% 的积压，分母包括哪些工单？",
        "城市运维值班经理需要判断是否先在东区增援 21 天。除了工单占比，还要弄清 76 条缺时记录如何影响 27 分钟的等待中位数。","q04","A",
        "三组数分布在表格第 1、4、7 行。值班经理需要跳读再到页脚确认等待中位数的排除规则。四个版本都完整呈现了 36 个必需字段。",
        "A 把 45% 与适用范围、76 条缺失与历史不可比的原因并列呈现。下方紧跟等待中位数和每周 750 元的增援估算。B、C 在本题各得 4 档。")
example("Q12   /   含补正流程","借展退件后，下一步由谁接手？",
        "展览专员必须确认两项审核针对同一版本。要求补正时要保留原编号，重新提交后回到分配步骤。超过 72 小时未回复须通知藏品组。","q12","B",
        "起点的右栏先列新版重交，再列退改条件。读者得先重排流程，再翻页确认签后通知。两页合计的必需字段仍然齐全。",
        "B 把两路审核汇入馆长的签字框，将补正、保号、重交并排说明。A、C 各得 4 档，评审分别指出了补正位置和括线含义的歧义。",
        "签字后由藏品组通知。起点把这一步放在第 2 页，核对时要翻页。")
example("Q13   /   无补正流程","只完成一项审核，出版人能签字吗？",
        "新闻编辑部需要让两位审核人检查同一版本。只有两路齐备，出版人才可签字。24 小时未收到回复只触发提醒。","q13","C",
        "左栏把签字排在分派之前，登记排在通知之后。虽然标题下的决定正确，编辑仍需根据右栏的字母重新拼出执行顺序。起点在本题获得 2 档。",
        "C 将两项核查并列，共同指向出版人的验版步骤，提醒条件另列。A、B 同为 4 档。三组示例按各自强项选取，全量分布见第 4 页。")

# 8. The actual midpoint intervention
page("路线与回退  /  开发过程证据","开发集水务题  ·  同一 C 组的两个可恢复快照  ·  中途模型评审与最终模型盲评由不同线程完成")
head("一次独立反馈，改变了哪项决定？","C 在评审前记录了对单页方案的偏好。独立模型看过两份水务成品与两份上线流程成品后，分别选择了不同版本。下面保留当时的水务首页。")
for x,n,t,c in [(54,"04","原本偏好  /  第 4 次检查",steel),(462,"03","局部恢复  /  第 3 次检查",green)]:
    text(x,295,t,18,"b",c)
    pic(ROOT/"arms"/"C"/"runs"/n/"03_water"/"page-1.png",x,320,384)
para(54,581,"水务题中，两段损失区间共享刻度，便于比较测量误差。C 恢复了第 3 次检查的图，并在第 2 页把“本年未入账”的说明与预计节省额一起展示。",786,17.7,28,ink,maxlines=3)
para(54,680,"站点上线题中，第 4 次检查把“两项都通过”、签字人和未关闭问题为零放在同一行。该版本得以保留。两张最终首页的 PNG 摘要分别与选中快照一致。",786,17.7,28,ink,maxlines=3)
bar(753)
text(54,799,"暂时退步有记录，恢复也有证据",23,"b",ink)
text(846,798,"C 组同一批 3 道开发题",15.2,"b",steel,"right")
for i,(n,k,caption) in enumerate([("09","3 / 3","保有可恢复版本"),("10","1 / 3","改动分组入口后出错"),("11","3 / 3","修正参数并补回归测试")]):
    col=clay if i==1 else green
    x=54+269*i
    rect(x,832,254,119,apricot if i==1 else moss)
    text(x+16,864,"CHECK   "+n,14,"m",col)
    text(x+236,883,k,30,"h",col,"right")
    text(x+16,925,caption,16.3,"b",ink,limit=224)
para(54,994,"在码头、水务、冷链这三道共同题上，第 10 次检查因参数漏传失败两次。另一例来自第 5 次检查，流程算法误把正常步骤当作返回路径，当时机械检查没有告警。",786,17.5,28,steel,maxlines=3)
note(1070,"怎样解读这次回退","记录支持“外部意见改变了选择”和“程序曾变差又修复”。过程版本没有逐轮盲评，无法推出审美先降后升，也不能单独估计这次反馈带来的净收益。",116,blue,tint,16.5)


# 9. Technical evidence
page("客观验收  /  两组题分别报告","每份成品运行两次编排，比较完整场景  ·  原生 PPTX 编辑复测  ·  LibreOffice 渲染  ·  共享环境单次计时")
head("自动检查全通过，阅读体验仍有差距","16 道常规题和 8 道独立压力题都由预注册生成器在封存后抽取。压力题增加了长编号、密集记录、乱序和多重回路。没有对压力题进行主观打档。")
pos=[56,-192,-337,-449,-583,-706,-845]
for j,(s,lab) in enumerate([("main","常规题  /  16 题"),("stress","压力题  /  8 题")]):
    y=291+309*j
    text(54,y,lab,23,"b",ink)
    text(846,y,"均为 0 项机械严重问题",15.6,"b",green,"right")
    printrow(y+52,["组别","成功数","可见 / 必需","可编辑","页数","编排中位","全程中位"],pos,"t"*7,15.3,steel)
    for i,m in enumerate(ARMS):
        a=report["sets"][s]["objective"]["all"][m]
        z=y+99+i*47
        bar(z-30)
        printrow(z,[arm(m),a["completed"],f'{a["visible"]} / {a["required"]}',a["editable"],a["pages"],
               "%.3f s"%a["timings"]["compose_s"]["median"],"%.3f s"%a["timings"]["total_s"]["median"]],pos,"h"+"n"*6,17.5,ink)
bar(866)
para(54,904,"全程中位数包含重复编排、导出、去字对照与检查。96 份成品的编辑探针和重复编排全部通过。没有检测到框外溢出、文字碰撞、低对比或额外数字。",790,17.6,28,steel,maxlines=3)
para(54,996,"公开副本在同一运行环境中重新生成全部 96 份成品。场景、原生 PPTX 和 122 张 PNG 逐字节一致。计时和 PDF 元数据不作字节判等，未测试微软桌面版 PowerPoint。",790,17.6,28,steel,maxlines=3)
note(1065,"检测边界","可见文字与同页约束无法验证每条因果、分母或箭头的含义。基线也通过所有机械检查，却有 3 道流程题只得 2 档。读者是否能正确执行，仍需独立检验。",119,green,moss,16.5)

# 10. Interpretation, repeatability and next test
page("解释边界  /  下一轮实验","固定输入与源码摘要见复现包  ·  运行 reproduce.py stats 可核对全部主结果和分族区间")
head("把下一次比较放在关键决策点","这轮证据支持把独立评审用于检查具体取舍。它尚未证明规定三条路线，或额外安排一次模型评审，能稳定提高开放任务质量。")
block(54,275,377,"一次开发的限制","每种方法只有一次开发运行。A 自主尝试了三种机制，B 和 C 也都混合采用不同方案。16 道题共享模板，不能看作 16 次独立研发实验。",blue,17.3,5)
block(464,275,382,"评审的限制","4 条独立模型线程每条评 4 题。同题由一位评审看完四份匿名成品，无法估计同题评审一致性。真人样本为 0，也没有测量人的阅读时间。",blue,17.3,5)
block(54,505,377,"随机顺序仍会失衡","据原始 CSV，BASE 在 16 题中有 10 次排第一，A 仅有 1 次。首读可能影响后续判断。评审均报告未破盲，版式风格仍可能暴露线索。",green,17.3,5)
block(464,505,382,"事后敏感性检查","每次去掉一个评审包，C 与 B 的平均档差从 0 到 +0.25。B 与 A 的差仍在 −0.5833 到 −0.50 之间。每包题目不同，此检查同时改变了样本和评审。",green,17.3,5)
bar(725)
text(54,770,"下一轮建议  /  先记录选择，再分开验证",24,"b")
for i,(title,copy) in enumerate([
("同一版本分两路","在开发者锁定初选与判据后复制同一快照。随机给一路独立反馈，另一路自行继续。两路匹配剩余开发时间和评测机会，单列评审成本。"),
("保留直接目标组","重复独立开发并记录实际探索行为。把是否要求多路线、是否真的执行以及最后选择哪条路线分别报告。"),
("测量真正的理解","跨题族平衡展示顺序，安排多人交叉盲评。让实际受众回答谁能签字、哪些记录被排除，计入正确率、耗时和严重误解。")]):
    y=821+i*101
    text(54,y,"%02d"%(i+1),16,"m",blue)
    text(99,y,title,18,"b")
    para(287,y,copy,554,17,26,ink,maxlines=3)
bar(1110)
para(54,1144,"评审端记录为 GPT-6.3 Astra xhigh，评审自述为 GPT-6 Codex。1、3、5 档锚点是教学样例，未经真人校准。一次共享机器复现无法保证跨平台一致。",784,15.9,24,steel,maxlines=3)
assert len(doc)==10
doc.set_metadata({"title":"CRUX｜开放任务中的路线选择 · Pilot 01","author":"CRUX","subject":"预注册配对实验、成品和复现证据"})
doc.set_toc([[1,t,i] for i,t in enumerate(["三组都过线","预算和实际做法","六组配对结果","逐题模型盲评","示例 A · 东区调度","示例 B · 借展补正","示例 C · 新闻双审","一次路线回退","机械验收与重跑","下一轮建议"],1)])
OUT.parent.mkdir(exist_ok=True,parents=True)
doc.save(OUT,garbage=4,deflate=True,deflate_fonts=True,no_new_id=True)
print("Written",OUT.name,len(doc),"pages",OUT.stat().st_size,"bytes")

