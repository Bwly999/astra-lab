"""Compile an offline, local navigable gallery of the actual baseline output."""
from html import escape
import pymupdf
from core import *


def main():
    reg=frozen()
    dev=RECORDS/"baseline-dev"
    final=read(dev/"final.json")
    run=dev/f"{final['call']:02d}"
    target=RECORDS/"BASELINE_PREVIEW.pdf"
    book=pymupdf.open()
    toc=[]
    cards=[]
    rows=[]
    sum_compose=0
    sum_export=0
    for case in final["cases"]:
        folder=run/case
        source=read(PROTO/"dev"/(case+".json"))
        info=read(folder/"metrics.json")
        check(info["source_sha256"]==reg["source_sha256"],"Mixed versions")
        sum_compose += info["compose_s"]
        sum_export += info["export_s"]
        title=source["title"]
        with pymupdf.open(folder/"brief.pdf") as doc:
            toc.append([1,title,len(book)+1])
            book.insert_pdf(doc)
        prefix=folder.relative_to(RECORDS)
        images="".join(f'<a href="{prefix}/{p.name}"><img src="{prefix}/{p.name}" alt="{escape(title)}"></a>'
                       for p in sorted(folder.glob("page-*.png")))
        links="".join(f'<a href="{prefix}/{f}">{label}</a>' for f,label in
                      [("brief.pptx","可编辑 PPTX"),("brief.pdf","PDF"),("metrics.json","机械检查"),("scene.json","场景")])
        cards.append(f'<article><small>{case} · {info["visible"]} / {info["required"]} 字段</small>'
                     f'<h2>{escape(title)}</h2><p>{escape(source["task"])}</p>{images}<nav>{links}</nav></article>')
        rows.append(f"|[{case}]({prefix}/brief.pptx)|{info['pages']}|{info['visible']}/{info['required']}|"
                    f"{info['min_pt']}|{info['compose_s']}|{info['total_s']}|[PNG]({prefix}/page-1.png) · [记录]({prefix}/metrics.json)|")
    book.set_toc(toc)
    book.set_metadata({"title":"CRUX · Development baseline","author":"CRUX"})
    book.save(target,garbage=4,deflate=True)
    book.close()
    s=final["summary"]
    with pymupdf.open(target) as doc:
        check(len(doc)==s["pages"] and len(doc.get_toc())==len(final["cases"]),"Preview incomplete")
    header=f'{s["completed"]} 份简报 · {s["pages"]} 页 · {s["visible"]}/{s["required"]} 可见字段 · {s["edit_probes"]} 份通过编辑探针'
    html='''<!DOCTYPE html><html lang="zh"><meta charset="utf-8"><title>CRUX · 开发集基线</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{font:16px/1.55 "Noto Sans CJK SC",sans-serif;color:#173248;background:#f1f4f4;margin:auto;max-width:1160px;padding:4vw}
h1{font-size:clamp(2rem,4vw,4rem);margin:0}h2{line-height:1.25;margin:.5rem 0}a{color:#006962;text-underline-offset:4px}
nav{display:flex;flex-wrap:wrap;gap:1.2rem;margin-top:1rem}article{margin:2rem 0;background:white;padding:3%;border:1px solid #d6e2e4}
img{width:100%;height:auto;outline:1px solid #e1e8e8}small{letter-spacing:.04em;color:#006962}p{max-width:88ch}</style>
<h1>CRUX · 开发集基线</h1>'''+f'<p>{header}</p><p>虚构任务。页面来自实际 Office 渲染。这里只显示机械验收证据，尚无独立审美评分。</p><nav><a href="BASELINE_PREVIEW.pdf">全部页面</a><a href="baseline-dev/reproduction.json">复现记录</a><a href="preregistration.json">冻结清单</a></nav>'+"".join(cards)+"</html>"
    (RECORDS/"index.html").write_text(html)
    desc=["# CRUX · 开发集基线实测","",header+"。",
          f"本次完整提交逐题总耗时 {s['total_s']} 秒，其中编排 {sum_compose:.3f} 秒，导出及去字对照 {sum_export:.3f} 秒。该时间受共享机器负载影响。",
          "两次独立入口调用的场景、标准化 PPTX 和每页 PNG 的 SHA-256 完全一致。PDF 元数据不参与字节判等。真实性限于本环境的 LibreOffice 和 python-pptx 编辑复测，未使用微软桌面 PowerPoint。","",
          "[离线预览](index.html) · [合并 PDF](BASELINE_PREVIEW.pdf) · [复现记录](baseline-dev/reproduction.json) · [冻结清单](preregistration.json)","",
          "|源题及原生 PPTX|页|可见字段|最小字号|编排秒|全程秒|证据|","|--|--:|--:|--:|--:|--:|--|",*rows,"",
          "## 已知限制","","密集证据仍主要靠表格逐行比较。流程列表把动作和转移条件分开，跨页例外需要回看。清楚可读不等于足以支持最佳决策。当前没有任何独立评分或 A/B/C 实验结果。"]
    (RECORDS/"BASELINE.md").write_text("\n".join(desc)+"\n")
    print(header)


if __name__=="__main__":
    main()
