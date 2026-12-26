"""Build a verified, portable release from three local components."""
from __future__ import annotations
import argparse
import base64
import html
import json
import os
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path
from string import Template

from preference import winner
from check_deck import CASE, DOCS, check, digest, edit_roundtrip, inspect_deck, preview

ROOT = DOCS.parent
COMPILER, STUDIO, ARENA, DEST = (ROOT / d for d in ("compiler", "blender", "arena", "deliverables"))
SLUG = "Astra-Review"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def verify_arena(manifest):
    designs = manifest["designs"]
    keys = [d["layout"] + "-" + d["styleId"] for d in designs]
    check(len(set(keys)) == len(designs) == 20, "Arena 应为 20 个唯一方案")
    expected = [dict(name=r["name"], before=r["before"], after=r["after"], delta=r["display"])
                for r in CASE["rows"]]
    for d in [manifest["case"], *designs]:
        check(d["synthetic"] and d["unit"] == CASE["unit"] and d["series"] == expected
              and d["next"] + "，" + d["decision"] == CASE["decision"],
              f"Arena 内容不一致 {d.get('name', 'case')}")
    return keys


def data_uri(path):
    content = {".png": "image/png", ".jpg": "image/jpeg",
               ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation"}[path.suffix]
    return f"data:{content};base64," + base64.b64encode(path.read_bytes()).decode("ascii")


def portal(path, deck, previews, art, arena, standalone):
    def link(path):
        return data_uri(path) if standalone else path.name
    metrics = "".join(
        f'<div class="metric"><span>{r["name"]}</span>'
        f'<span class="mono">{r["before"]} → {r["after"]} ms</span>'
        f'<strong>{r["display"]}</strong></div>' for r in CASE["rows"])
    pages = len(previews)
    slides = "".join(
        f'<figure><img decoding="async" src="{data_uri(p) if standalone else "preview/" + p.name}" '
        f'alt="评审幻灯片第 {i} 页" width="1600" height="900"></figure>'
        for i, p in enumerate(previews, 1))
    gallery = "".join(
        f'<figure><img src="{data_uri(STUDIO / d["preview"])}" alt="{html.escape(d["title"])}">'
        f'<figcaption>{html.escape(d["title"])}</figcaption></figure>'
        for d in art if d["asset"] != "compute")
    if gallery:
        gallery = ('<section class="wrap studio"><div class="bar"><div>'
                   '<div class="label">02　/　BLENDER</div><h2>更多原创拆解图</h2></div></div>'
                   f'<div class="gallery">{gallery}</div></section>')
    machine = next(d for d in art if d["asset"] == "compute")
    template = Template((DOCS / "portal.html").read_text(encoding="utf-8"))
    result = template.substitute(
        metrics=metrics, pages=pages, total=f"{pages:02}", slides=slides,
        hero=data_uri(STUDIO / machine["preview"]), gallery=gallery, gallery_count=max(1, len(art)-1),
        download=f'<a class="cta" download="{deck.name}" href="{link(deck)}">下载 PPTX ↓</a>',
        pdf="" if standalone else f'<a href="{deck.stem}.pdf" download>下载 PDF ↓</a>',
        arena=html.escape(arena, quote=False))
    path.write_text(result, encoding="utf-8")


def compile_deck(tmp, asset, theme, design):
    subprocess.run(["node", "cli.js", "--input", str(DOCS / "review.js"), "--theme", theme,
                    "--asset", "hero=" + str(asset), "--out", str(tmp)],
                   check=True, cwd=COMPILER, timeout=180,
                   env={**os.environ, "ASTRA_ARENA_STYLE": design.split("-")[-1]})


def package(out):
    code = set()
    for root in (DOCS, ARENA, COMPILER, STUDIO):
        for p in root.rglob("*"):
            rel = p.relative_to(root)
            if any(x.startswith(".") for x in rel.parts) or not p.is_file() or p.is_symlink():
                continue
            if len(rel.parts) > 1 and rel.parts[0] not in ("lib", "src", "tests", "scripts"):
                continue
            if p.suffix == ".json" and p.name not in {
                "case.json", "manifest.json", "package.json", "package-lock.json", "integration.json",
                "factory.json", "verification.json", "flat-example.json"}:
                continue
            if p.suffix in (".py", ".js", ".json", ".html", ".css", ".txt", ".md", ".sh", ".mjs"):
                code.add(p)
    expected = {DOCS / "review.js", ARENA / "index.html", COMPILER / "cli.js",
                STUDIO / "renders/compute.png", STUDIO / "factory.py"}
    for d in read(STUDIO / "manifest.json")["assets"]:
        for key in ("preview", "png", "jpg", "blend"):
            code.add(STUDIO / d[key])
        code.add(STUDIO / "work" / (d["asset"] + ".json"))
    for p in [STUDIO / "previews/overview.jpg", STUDIO / "work/reopened.json",
              *sorted((ARENA / "proof").glob("*.png")), ARENA / "proof/checks.json",
              *sorted((STUDIO / "work").glob("*-reopen.png"))]:
        if p.is_file():
            code.add(p)
    code.add(STUDIO / "renders/compute.png")
    if (ROOT / ".gitignore").is_file():
        code.add(ROOT / ".gitignore")
    check(expected <= code, f"源码缺失 {expected - code}")
    name = out / "Astra-Lab.zip"
    with zipfile.ZipFile(name, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        for p in sorted(code):
            z.write(p, p.relative_to(ROOT).as_posix())
        z.write(ROOT / "README.md", "README.md")
        z.write(ROOT / "LICENSE", "LICENSE")
        for p in sorted(out.rglob("*")):
            if not p.is_file() or p.suffix == ".zip" or p.name == "Astra-Lab.html":
                continue
            z.write(p, "deliverables/" + p.relative_to(out).as_posix())
    with zipfile.ZipFile(name) as z:
        check(z.testzip() is None, "交付包 CRC 错误")
        check(all(not n.startswith("/") and ".." not in Path(n).parts for n in z.namelist()),
              "ZIP 文件路径异常")


def build(args, out):
    manifest = read(ARENA / "manifest.json")
    keys = verify_arena(manifest)
    arena = (ARENA / manifest["entry"]).read_bytes()
    check(digest(arena) == manifest["entry_sha256"], "竞技场入口和清单不匹配")
    art = read(STUDIO / "manifest.json")["assets"]
    machine = next((a for a in art if a["asset"] == "compute"), None)
    check(machine, "请先准备 blender/renders/compute.png 和对应 manifest.json")
    hero = STUDIO / machine["png"]
    for asset in art:
        check(digest((STUDIO / asset["png"]).read_bytes()) == asset["sha256_png"],
              "Blender 图像清单不匹配")
        with (STUDIO / asset["preview"]).open("rb") as thumbnail:
            check(thumbnail.read(3) == b"\xff\xd8\xff", "手机预览必须是 JPEG")
    check(digest(hero.read_bytes()) == machine["sha256_png"], "Blender 资产校验失败")
    design = winner(read(args.votes), manifest, keys) if args.votes else args.design
    check(design in keys, "支持的方案 ID 为 " + ", ".join(keys))
    theme = "paper" if design.endswith("-folio") else "signal"
    with tempfile.TemporaryDirectory(prefix="build-", dir=out.parent) as raw:
        tmp = Path(raw)
        compile_deck(tmp, hero, theme, design)
        deck = out / f"{SLUG}.pptx"
        pdf = out / f"{SLUG}.pdf"
        product = read(tmp / "manifest.json")
        check(product["status"] == "passed", "编译器未通过检查")
        replacements = {"deck.pptx": deck.name, "deck.pdf": pdf.name}
        for entry in product["files"]:
            source = tmp / entry["path"]
            check(digest(source.read_bytes()) == entry["sha256"], f"编译输出与清单不一致 {source.name}")
            entry["path"] = replacements.get(entry["path"], entry["path"])
            target = out / entry["path"]
            target.parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(source, target)
        product.update(pptx=deck.name, pdf=pdf.name)
        save(out / "manifest.json", product)
        style = next(s for s in manifest["styles"] if design.endswith("-" + s["id"]))
        palette = read(out / "scene.json")["slides"][0]["theme"]
        token = "active" if style["id"] in ("speed", "scope") else "accent"
        color = style["bg"] if style["id"] == "speed" else style["a"]
        check(palette[token] == color.lstrip("#").upper(), "选中的色板未传入输出主题")
    report = {
        "case": CASE,
        "arena": {"ids": keys, "selected": design, "via": "votes" if args.votes else "preset", "theme": theme, "sha256": digest(arena)},
        "asset": {"source": machine["png"], "sha256": machine["sha256_png"],
                  "blender": machine["version"], "size": [machine["width"], machine["height"]]},
        "pptx": inspect_deck(deck, [hero]),
        "edits_on_copy": edit_roundtrip(deck),
        "pdf": preview(deck, pdf, out / "preview"),
        "limitations": ["LibreOffice PDF 导出，未在 PowerPoint 实机打开",
                        "浏览器模拟手机视口，未用 Android 实机验证"]
    }
    pages = [out / "preview" / p["file"] for p in report["pdf"]["pages"]]
    for standalone in [False, True]:
        target = out / ("Astra-Lab.html" if standalone else "index.html")
        portal(target, deck, pages, art, arena.decode("utf-8"), standalone)
    if not args.no_browser:
        from check_portal import exercise
        report["browser"] = exercise(out, deck, len(pages))
    save(out / "checks.json", report)
    if not args.no_zip:
        package(out)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    choice = p.add_mutually_exclusive_group()
    choice.add_argument("--votes", type=Path, help="读取 Arena 导出的个人偏好 JSON")
    choice.add_argument("--design", default="bars-scope", help="Arena 的布局与风格 ID，如 bars-folio")
    p.add_argument("--no-browser", action="store_true", help="跳过 Chromium 入口测试")
    p.add_argument("--no-zip", action="store_true", help="跳过压缩打包")
    args = p.parse_args()
    DEST.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".stage-", dir=DEST) as d:
        out = Path(d) / "release"
        out.mkdir()
        build(args, out)
        for item in sorted(out.rglob("*")):
            if item.is_file():
                dest = DEST / item.relative_to(out)
                dest.parent.mkdir(parents=True, exist_ok=True)
                os.replace(item, dest)
    print(f"交付文件已保存至 {DEST}")


if __name__ == "__main__":
    main()
