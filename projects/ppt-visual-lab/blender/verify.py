"""Check manifests against files and compare saved-scene silhouettes to finals."""
import hashlib,json
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
R=Path(__file__).resolve().parent
manifest=json.loads((R/"manifest.json").read_text(encoding="utf8"))
cfg=json.loads((R/"factory.json").read_text(encoding="utf8"))
reopen=json.loads((R/"work/reopened.json").read_text(encoding="utf8"))
assert {a["asset"] for a in manifest["assets"]}==set(cfg["assets"])
for entry in manifest["assets"]:
    key=entry["asset"]
    paths={k:R/entry[k] for k in ("png","jpg","blend","preview")}
    assert all(f.exists() for f in paths.values())
    assert hashlib.sha256(paths["png"].read_bytes()).hexdigest()==entry["sha256_png"]
    assert len(entry["anchors"])==5
    with Image.open(paths["png"]) as png, Image.open(paths["jpg"]) as jpg, Image.open(R/"work"/(key+"-reopen.png")) as test:
        assert png.size==jpg.size
        assert test.size==(png.width//4,png.height//4)
        ori=png.getchannel("A").resize(test.size,Image.Resampling.BOX)
        new=test.getchannel("A")
        diff=ImageStat.Stat(ImageChops.difference(ori,new)).mean[0]/255
        assert diff<.009,(key,diff)
        reopen[key].update(checked_anchors=len(entry["anchors"]),normalized_alpha_mae=round(diff,6),checked_png_sha256=entry["sha256_png"],png_bbox=entry["alpha_bbox"])
        print(key,"OK",round(diff,6))
(R/"verification.json").write_text(json.dumps(reopen,indent=2,ensure_ascii=False)+"\n",encoding="utf8")
