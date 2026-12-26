"""Verify rendered plates and derive the PPT manifest plus dark-background proofs."""
from pathlib import Path
import hashlib, json, shutil, subprocess
from PIL import Image,ImageDraw,ImageFont
R=Path(__file__).resolve().parent
cfg=json.loads((R/"factory.json").read_text(encoding="utf8"))
out=cfg["render"]; preview=R/"previews"
preview.mkdir(exist_ok=True)
anchors={
    "fold":[("柔性显示层",.492,.287),("摄像模组",.276,.645),("双轴铰链",.468,.743),("感应线圈",.616,.725),("后盖",.531,.914)],
    "compute":[("计算阵列",.494,.401),("堆叠存储",.593,.558),("互连桥",.378,.378),("外部数据通路",.844,.449),("封装基板",.51,.741)],
    "drive":[("转子磁极",.181,.245),("铜绕组",.391,.541),("定子铁芯",.54,.31),("转子背面",.821,.506),("花键输出轴",.874,.675)]
}
manifest={"collection":cfg["collection"],"notice":cfg["notice"],"aspect_ratio":"4:3","alpha":"straight RGBA","unit":"px","anchor_space":"Normalized [x,y] from the top left of the original, uncropped PNG. Points are curated for the supplied camera and configuration.","assets":[]}
for key in cfg["assets"]:
    src=R/"renders"/(key+".png")
    if not src.is_file():continue
    scene=R/"scenes"/(key+".blend")
    assert scene.stat().st_size>4096
    record=json.loads((R/"work"/(key+".json")).read_text(encoding="utf8"))
    with Image.open(src) as im:
        im.load()
        assert im.mode=="RGBA" and im.size==(out["width"],out["height"])
        alpha=im.getchannel("A")
        x0,y0,x1,y1=alpha.getbbox()
        assert min(x0,y0,im.width-x1,im.height-y1)>8
        assert alpha.getextrema()==(0,255)
        ratio=round(sum(alpha.histogram()[128:])/(im.width*im.height),5)
        assert .12<ratio<.87
        dark=Image.new("RGB",im.size,out["backdrop"])
        dark.paste(im,mask=alpha)
        jpg=R/"renders"/(key+".jpg")
        dark.save(jpg,quality=96,subsampling=0,optimize=True)
        p=preview/(key+".jpg")
        dark.resize((1000,750),Image.Resampling.LANCZOS).save(p,quality=94,subsampling=0)
        mark=[]
        for title,x,y in anchors.get(key,[]):
            assert alpha.getpixel((round(x*im.width),round(y*im.height)))>120, (key,title)
            mark.append(dict(label=title,x=x,y=y))
        record.update(png=src.relative_to(R).as_posix(),jpg=jpg.relative_to(R).as_posix(),preview=p.relative_to(R).as_posix(),blend=scene.relative_to(R).as_posix(),width=im.width,height=im.height,alpha_bbox=[x0,y0,x1,y1],opacity_coverage=ratio,anchors=mark,sha256_png=hashlib.sha256(src.read_bytes()).hexdigest())
        manifest["assets"].append(record)
        print(key,im.size,record["alpha_bbox"],ratio,"OK")
path=R/"manifest.json"
path.with_suffix(".tmp").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
path.with_suffix(".tmp").replace(path)


def contact():
    # Fonts are only needed for this optional proof sheet.
    page=Image.new("RGB",(2400,994),out["backdrop"])
    draw=ImageDraw.Draw(page)
    def typeface(pt,bold=False,mono=False):
        family = "DejaVu Sans Mono" if mono else "Noto Sans CJK SC"
        style = "Bold" if bold else "Regular"
        if not shutil.which("fc-match"):
            raise OSError("fontconfig unavailable")
        font = subprocess.check_output(
            ["fc-match", "-f", "%{family}\n%{file}\n%{index}", f"{family}:style={style}"], text=True)
        name, path, index = font.splitlines()
        if family not in name:
            raise OSError(f"Missing font: {family}")
        return ImageFont.truetype(path, pt, index=int(index or 0))
    cyan="#7CE8EF"; white="#EEF6FF"; muted="#A4B5CD"; line="#35465C"
    draw.text((72,47),"工业结构图解",fill=white,font=typeface(52,True))
    draw.text((437,79),"A X I S    /    E N G I N E E R I N G   S T U D I E S",fill=cyan,font=typeface(21,True,True))
    draw.text((2327,62),"原创概念模型    /    非实物规格",fill=muted,font=typeface(25),anchor="ra")
    draw.line((72,151,2328,151),line,2)
    labels=[
        ("fold","FOLDABLE","折叠手机","柔性屏与双轴铰链"),
        ("compute","COMPUTE","异构计算封装","计算阵列、堆叠存储与互连通路"),
        ("drive","DRIVE","轴向磁通电驱","转子磁极、定子铜绕组与输出轴")]
    for j,(key,code,title,body) in enumerate(labels):
        x=72+768*j
        with Image.open(preview/(key+".jpg")) as img:
            page.paste(img.resize((760,570),Image.Resampling.LANCZOS),(x-20,172))
        draw.line((x,759,x+719,759),line,2)
        draw.line((x,759,x+69,759),cyan,4)
        draw.text((x,786),f"0{j+1}   /   {code}",fill=cyan,font=typeface(22,True,True))
        draw.text((x,820),title,fill=white,font=typeface(42,True))
        draw.text((x,894),body,fill=muted,font=typeface(28))
    page.save(preview/"overview.jpg",quality=95,subsampling=0)
if len(manifest["assets"])==3:
    try:contact()
    except OSError as error: print("Optional contact sheet skipped",error)
