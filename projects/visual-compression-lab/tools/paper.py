"""Typeset REPORT.md into a standalone, illustrated A4 reading copy.

This renderer supports exactly the local report's short Markdown subset.
Block ranges deliberately pin illustrations to their corresponding evidence.
Run from the project root with Node, Chromium, Playwright and Poppler installed.
"""
import base64
import html
import json
import os
import re
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

OUT = Path("artifacts/report")
OUT.mkdir(exist_ok=True, parents=True)
PDF = OUT / "Fold-Research.pdf"
BLOCKS = Path("REPORT.md").read_text().strip().split("\n\n")
assert len(BLOCKS) == 92, "Re-check pagination after restructuring REPORT.md"
COSTS = json.loads(Path("results/sensitivity.json").read_text())
DATA = json.loads(Path("results/subgroups.json").read_text())["results"]
RUNS = json.loads(Path("results/runs.json").read_text())["cases"]
ESC = html.escape


def picture(path):
    enc = base64.b64encode(Path(path).read_bytes()).decode("ascii")
    return f'<img alt="{ESC(Path(path).stem)}" src="data:image/svg+xml;base64,{enc}">'


def inline(text):
    chunks = []
    token = re.compile(r"\[!\[.*?\]\((.*?)\)\]\(.*?\)|!\[.*?\]\((.*?)\)|"
                       r"\[([^\]]+)\]\(([^)]+)\)|`(.+?)`|\*\*(.+?)\*\*")
    at = 0
    for m in token.finditer(text):
        chunks.append(ESC(text[at:m.start()]))
        outer, img, name, target, code, strong = m.groups()
        if outer or img:
            chunks.append(picture(outer or img))
        elif name and target.startswith("https://"):
            chunks.append(f'<a href="{ESC(target)}">{ESC(name)}</a>')
        elif name:
            assert Path(target).exists(), target
            chunks.append('<span class="local">'+ESC(name)+'</span>')
        elif code:
            chunks.append("<code>"+ESC(code)+"</code>")
        elif strong:
            chunks.append("<b>"+ESC(strong)+"</b>")
        at = m.end()
    chunks.append(ESC(text[at:]))
    return "".join(chunks)


def block(i):
    s = BLOCKS[i]
    if s.startswith("```"):
        return '<pre>'+ESC("\n".join(s.splitlines()[1:-1]))+'</pre>'
    if s.startswith("#"):
        title = re.sub(r"^#+\s*(?:\d+　)?", "", s)
        return "<h2>"+ESC(title)+"</h2>" if s.startswith("## ") else "<h3>"+ESC(title)+"</h3>"
    if s.startswith("- "):
        return "<ul>"+"".join("<li>"+inline(t[2:])+"</li>" for t in s.splitlines())+"</ul>"
    if s.startswith("|"):
        rows = s.splitlines()
        # These two tables contain gallery images. Keep their columns equal.
        cls = "art" if i in (7, 44) else "data"
        parts = [f'<table class="{cls} t{i}">']
        for n, row in enumerate(rows):
            if n == 1:
                continue
            tag = "th" if n == 0 else "td"
            parts.append("<tr>")
            for cell in row.strip("|").split("|"):
                parts.append(f"<{tag}>{inline(cell.strip())}</{tag}>")
            parts.append("</tr>")
        parts.append("</table>")
        return "".join(parts)
    return '<p>'+inline(s)+'</p>'


def blocks(first, last):
    return "".join(block(i) for i in range(first, last+1))


def revised(code):
    target = OUT / (code+"-revision.svg")
    subprocess.run(["node", "bin/fold.mjs", "examples/revisions/"+code+".fold",
                    "-o", str(target), "--strict"], check=True, capture_output=True)
    return target


def pair(*items):
    parts = ['<div class="pair">']
    for filename, legend in items:
        path = "examples/svg/"+filename+".svg" if re.fullmatch(r"[A-Z]\d\d", str(filename)) else filename
        parts.append(f'<figure>{picture(path)}<figcaption>{ESC(legend)}</figcaption></figure>')
    parts.append('</div>')
    return "".join(parts)


def bars(rows, title, hue=""):
    maximum = max(value for _, value, _ in rows)
    lines = [f'<div class="bars {hue}"><div class="chart-title">{ESC(title)}</div>']
    for label, value, highlight in rows:
        color = "#bf502b" if highlight else "#007466"
        lines.append(f'<div class="bar"><span>{ESC(label)}</span><div>'
                     f'<i style="width:{100*value/maximum:.3f}%;background:{color}"></i>'
                     f'</div><strong>{value:,}</strong></div>')
    return "".join(lines)+"</div>"


def comparison(field, caption):
    labels = ["坐标对象", "紧凑元组", "重复模式", "语义标签", "Fold"]
    codes = ["objects", "tuples", "repeat", "tags", "fold"]
    return bars([(name, COSTS["cases"][key][field]["tokens"], key == "fold")
                 for name, key in zip(labels, codes)], caption)


def quote(head, text):
    return '<aside><b>'+ESC(head)+'</b><span>'+ESC(text)+'</span></aside>'


def histogram():
    values = [(r["id"], r["exact"]["repeat"]["output"]["tokens"] / r["exact"]["fold"]["output"]["tokens"])
              for r in RUNS if r["id"].startswith("H")]
    bars = "".join(f'<div><b>{v:.1f}</b><i style="height:{v*7:.2f}px"></i><small>{name}</small></div>'
                   for name, v in values)
    return ('<div class="hist"><div class="chart-title">重复模式与 Fold 的输出比　/　逐页，单位为倍</div>'
            f'<div class="columns">{bars}</div></div>')


def scaling():
    rows = []
    for key in ["scale1", "scale2", "scale4", "scale8", "scale16"]:
        row = DATA[key]
        flat, factored = row["inline"]["tokens"], row["tokens"]["tokens"]
        rows.append(f'<div class="bar"><span>{row["pages"]} 页</span>'
                    f'<div style="width:{100*flat/2512:.3f}%;background:#b5c8bf">'
                    f'<i style="width:{100*factored/flat:.3f}%;background:#006d60"></i>'
                    f'</div><strong>{factored:,}</strong></div>')
    return ('<div class="bars scale"><div class="chart-title">'
            '同构变体　/　浅色为内联长度，深色与数字为抽取后的估算 token</div>'+"".join(rows)+"</div>")


def page(kicker, title, body, cls=""):
    top = f'<header><b>FOLD</b><span>VISUAL COMPRESSION LAB</span><em>{ESC(kicker)}</em></header>'
    main = (f'<h2>{ESC(title)}</h2>' if title else "") + body
    return (f'<section class="page {cls}">'+top+f'<main><div class="flow">{main}</div></main>'
            '<footer><span>视觉程序与原生幻灯片　 /　 工程研究</span><span class="number"></span></footer></section>')


def cover():
    # This original folded motif matches the one used in research.book.
    stripes = "".join(f'<g transform="translate({n*80} 0)">'
                      '<polygon fill="#d1ed7a" points="0,98 40,10 40,250 0,338"/>'
                      '<polygon fill="#69ac87" points="40,10 80,98 80,338 40,250"/></g>'
                      for n in range(8))
    return (f'<section class="page cover"><header><b>FOLD</b><span>VISUAL COMPRESSION LAB</span>'
            '<em>RESEARCH　/　01</em></header><div class="coverBody">'
            '<h1>画出同一页，<br>能少写多少代码？</h1>'
            '<p>视觉程序长度、表达能力与原生可编辑性的工程研究</p>'
            f'<svg viewBox="0 0 640 348">{stripes}</svg>'
            '<div class="coverNote">同一语义树的两种写法　 /　 31 个视觉目标　 /　 两个导出后端</div></div>'
            '<footer><span>FOLD　 /　 工程研究</span><span class="number"></span></footer></section>')


def manuscript():
    return [
        cover(),
        page("01　 /　 判断", "", blocks(3, 6)+comparison("output", "留出组 12 页　/　保持相同图元，估算输出 token")+block(7)),
        page("02　 /　 先验", "", blocks(8, 11)
             +pair(("H12", "H12　同一页组合三种尺度"), ("D14", "D14　同一场景保留局部坐标"))),
        page("03　 /　 研究设计", "", blocks(12, 19)),
        page("04　 /　 语言与编译", "", blocks(20, 27)),
        page("05　 /　 计量方法", "", blocks(28, 34)
             +quote("同一画面的最低门槛", "按顺序核对每个可见图元，再用同一个 SVG 后端检查输出字符串。"), "methods"),
        page("05　 /　 聚合结果", "换一套成本口径，结论会改变", blocks(35, 36)
             +comparison("cold", "每页附上指南和任务　/　留出组 12 页，输入与输出合计")
             +blocks(37, 38)),
        page("05　 /　 留出实例", "逐题查看差异", blocks(40, 41)+histogram()+block(42)),
        page("06　 /　 反向检验", "", blocks(43, 47)
             +quote("观察 R03 后再加的能力", "从相邻坐标图元中寻找重复平移。这个解法不需要事先知道何为编织图案。")
             +'<h3>R03 的第一行图案</h3><pre>'
             +ESC("\n".join(Path("examples/source/R03.fold").read_text().splitlines()[4:7]))
             +'</pre><p>两个多边形组成一个折面。程序沿水平方向每次平移 80 单位，重复 16 次。</p>'),
        page("07　 /　 不同外观", "", blocks(48, 50)
             +pair(("H06", "H06　Fold"), ("results/other/H06.svg", "同一组有向边　/　Graphviz DOT"))
             +blocks(51, 52), "engines"),
        page("08　 /　 质量检查", "", blocks(53, 60)
             +pair(("H06", "初稿　/　捷径进入左侧"), (revised("H06"), "修改稿　/　从顶边进入"))),
        page("08　 /　 原生编辑", "可编辑性要在导出后检验", blocks(62, 63)
             +pair(("D01", "D01　修改站名所在的组合"), ("H09", "H09　移动自定义挡板并改变填色"))
             +blocks(64, 65)),
        page("09　 /　 局部修改", "", blocks(66, 70)
             +pair(("D01", "修改前　/　18 分钟，差值 14"), (revised("D01"), "修改后　/　22 分钟，差值 18"))
             +blocks(71, 72)),
        page("09　 /　 组件提取", "哪些结构值得共享？", blocks(73, 75)+scaling()+block(76)),
        page("10　 /　 适用边界", "", blocks(77, 86)),
        page("10　 /　 下一步", "怎样判断模型真的省了工作？", blocks(88, 90)
             +'<h3>从源码包复现</h3><pre>node bin/fold.mjs examples/research.book -o brief.pptx --strict\n'
              'node --test test/*.test.mjs\nnpm ci --ignore-scripts\nnpm run verify\nnpm run replay</pre>'
              '<p>离线运行时直接打开 lab.html。命令行使用 Node.js 22 或更高版本。原始实验还需要本地 Graphviz 和 patch。'
              '编译器、全部样例与测量数据随源码包分发。</p>'
             +quote("查看证据", "仓库内的 REPORT.md 提供所有本地文件链接。论文与标准等外部资料可在本 PDF 中点击。")
             +'<div class="end">FOLD　/　VISUAL COMPRESSION LAB</div>'),
    ]


def build(pw):
    sheets = manuscript()
    css = Path("tools/paper.css").read_text()
    content = ('<!doctype html><html lang="zh-CN"><meta charset="utf-8">'
               '<title>Fold · 画出同一页，能少写多少代码？</title><style>'+css+
               '</style><body>'+"".join(sheets)+'</body></html>')
    browser = pw.chromium.launch(executable_path=os.getenv("FOLD_CHROMIUM"))
    tab = browser.new_page()
    requests = []
    tab.on("request", lambda r: requests.append(r.url) if r.url.startswith(("http:", "https:")) else None)
    tab.emulate_media(media="print")
    tab.set_content(content)
    tab.evaluate("document.fonts.ready")
    tab.evaluate("Promise.all([...document.images].map(i=>i.decode()))")
    # Choose the largest comfortable size that fits every full block on its page.
    metrics = tab.evaluate("""() => Array.from(document.querySelectorAll('section.page'),(page,i)=>{
      page.querySelector('.number').textContent=String(i+1).padStart(2,'0')+'    /    16'
      const flow=page.querySelector('.flow'), main=page.querySelector('main')
      if (!flow) return null
      for (let z=16.8;z>=12.7;z-=.2) {
        flow.style.fontSize=z+'px'
        if (flow.offsetHeight+10<=main.offsetHeight) break
      }
      const right=page.getBoundingClientRect().right
      const bad=[...page.querySelectorAll('td,th,pre,p,h2,h3,figcaption,li')].filter(e=>
        e.scrollWidth>e.clientWidth+1 || e.getBoundingClientRect().right>right-20)
      return {page:i+1,size:+parseFloat(flow.style.fontSize).toFixed(2),fill:+(flow.offsetHeight/main.offsetHeight).toFixed(3),
        overflow:bad.map(e=>e.innerText.slice(0,35))}
    })""")
    for entry in metrics[1:]:
        print(entry)
    assert not requests
    assert all(m["fill"] <= 1 and not m["overflow"] for m in metrics[1:])
    tab.pdf(path=PDF, print_background=True, prefer_css_page_size=True, tagged=True, outline=True)
    browser.close()
    texts = subprocess.check_output(["pdftotext", "-raw", str(PDF), "-"]).decode().split("\f")
    assert len(texts) == len(sheets)+1
    assert all(str(i+1).zfill(2) in texts[i] and len(texts[i]) > 60 for i in range(len(sheets)))
    assert "repeat 16 80 0" in texts[8]
    assert "5.98" in texts[1] and "1,769" in texts[6] and "2,174" in texts[13]
    print("Verified all", len(sheets), "pages.")


if __name__ == "__main__":
    with sync_playwright() as api:
        build(api)
