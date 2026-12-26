"""Generate the standalone local gallery from unmodified slide rasters and ratings."""
from base64 import b64encode
import json
from pathlib import Path
import sys
from supplement import R, P, ROOT, ARMS, read, results

raw=read(R/"report.json")
reviews={(r["case"],r["source"]):{k:r[k] for k in ["first_read","why","grade","critical"]}
         for path in sorted((P/"ratings").glob("*.json")) for r in read(path)["ratings"]}
assert len(reviews)==64
names={
 "main":["流动服务台增援","步道翻修预算","团体出行审批","东区工单调度","翻译权审批","码头增援","场地预订审批","西展厅增援","录音项目预算","临时调车审批","书展布置预算","跨馆借展审批","新闻转载审批","展览资助审批","布景巡演预算","港口许可审批"],
 "stress":["装配区积压","露天放映许可","装卸区升级预算","科研出行审批","托管场地预订","地图室服务增援","赛事报名审批","科普展厅改造"]}

def inline(path):
    return "data:image/png;base64,"+b64encode(path.read_bytes()).decode("ascii")

items={}
for group in names:
    items[group]=[]
    for n,label in enumerate(names[group],1):
        key="q%02d"%n
        source=read(P/"inputs"/group/(key+".json"))
        pages={}
        for m in ARMS:
            deck=R/"scored"/group/key/m
            metrics=read(deck/"metrics.json")
            images=[inline(p) for p in sorted(deck.glob("page-*.png"))]
            assert len(images)==metrics["pages"]
            pages[m]=dict(images=images,rating=reviews.get((key,m)) if group=="main" else None,
                          meta={k:metrics[k] for k in ("visible","editable","required","pages","compose_s","total_s","min_pt")})
        items[group].append(dict(id=key,label=label,source=source,decks=pages))
assert sum(len(d["images"]) for group in items.values() for q in group for d in q["decks"].values())==122
payload=dict(items=items,subsets=raw["sets"]["main"]["blind"]["model"]["subsets"],supplement=results()[0])
encoded=json.dumps(payload,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c").replace(">","\\u003e")
template=(ROOT/"templates"/"gallery.html").read_text()
assert template.count("%%DATA%%")==1
destination=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT.parent/"CRUX-Gallery.html"
destination.parent.mkdir(parents=True,exist_ok=True)
destination.write_text(template.replace("%%DATA%%",encoded),encoding="utf-8")
print(destination.name,destination.stat().st_size,"bytes")

