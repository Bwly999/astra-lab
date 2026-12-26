"""Build a portable, reference-only exhibit from a complete trusted demonstration.

Use a fresh directory. Only release-owned executable files enter the kit.
The candidate submission interface is deliberately separate.
"""

import argparse
from html import escape
from pathlib import Path
import sys
from zipfile import ZIP_DEFLATED, ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from astra import __version__
from astra.gallery import publish
from astra.reports import audit, check_csv
from astra.scoring import passed
from astra.submissions import EXAMPLES, prepare, references, safe_read, write_json
from astra.suite import IDS, load, parse, read, require, sha

ROOT = Path(__file__).resolve().parents[1]

# Short descriptions are navigation aids. The actual English prompts stay verbatim.
EXHIBITS = {
    "ferry": (
        "Last ferry",
        "末班渡船",
        "Rescue the passengers and test the undo button.",
        "避开礁石，接回乘客，再试试撤销。",
    ),
    "afterlight": (
        "After Light",
        "夜场海报",
        "Count the arches and check the closing time.",
        "数一数拱门，核对跨午夜的时间。",
    ),
    "vessel": (
        "Turned forms",
        "旋转器物",
        "Rotate the mesh and inspect its silhouette.",
        "旋转网格模型，查看器物轮廓。",
    ),
    "briefing": (
        "The Shortlist",
        "场地决策",
        "Walk through a three-slide recommendation.",
        "翻阅三页演示，检查场地选择依据。",
    ),
    "loom": (
        "Repeat mill",
        "织物图案",
        "Change the seed and look across tile boundaries.",
        "更换种子，观察图案拼接是否自然。",
    ),
    "press": (
        "Pocket press",
        "印刷排版",
        "Order another print and watch the ink budget.",
        "增加印数，观察版面和油墨余量。",
    ),
    "marks": (
        "Reserve signs",
        "湿地导视",
        "Compare the signs at reading size and in miniature.",
        "比较原始尺寸和缩略尺寸下的图标。",
    ),
    "relay": (
        "Relay Room",
        "工序依赖",
        "Trace the path that determines the deadline.",
        "沿着箭头找出影响工期的关键路径。",
    ),
    "tide": (
        "Sounding Line",
        "潮位简报",
        "Distinguish a missing reading from a zero.",
        "区分缺测和零值，对照图表与数据。",
    ),
    "salvage": (
        "Seed ledger",
        "种子台账",
        "Filter lots and recover from a failed import.",
        "筛选批次，观察导入失败后的恢复。",
    ),
}


def two(en, zh):
    return f'<span lang="en">{escape(en)}</span><span lang="zh-CN">{escape(zh)}</span>'


def catalogue():
    require(set(EXHIBITS) == set(IDS), "Update the exhibit order")
    cards = []
    for i, (key, (en, zh, hint, hint_zh)) in enumerate(EXHIBITS.items(), 1):
        require(load(key).spec["title"] == en, "Check the title in the exhibit")
        cards.append(
            f'<a class="work" href="artifacts/{key}.html">'
            f'<img src="report/frames/{key}-main-initial.webp" width="1280" height="900" alt="">'
            f'<span class="name"><small>{i:02d}</small><strong>{two(en, zh)}</strong>'
            f'<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20 20 4M4 4H20V20"/></svg></span>'
            f'<span class="hint">{two(hint, hint_zh)}</span></a>'
        )
    template = (ROOT / "tools" / "start.html").read_text(encoding="utf-8")
    return template.replace("@@EXHIBITS@@", "\n".join(cards)).replace("@@VERSION@@", __version__)


def copy_frames(origin, target, result):
    (target / "frames").mkdir(parents=True, exist_ok=True)
    for name, case in result["cases"].items():
        for label, frame in case["frames"].items():
            file = f"{result['id']}-{name}-{label}.webp"
            data = safe_read(origin, ("frames", file), 3_000_000)
            require(sha(data) == frame["sha256"], "Evidence changed during packaging")
            (target / "frames" / file).write_bytes(data)


def build(source, dest):
    report = audit(source / "report.json")
    require(
        report["run"]["kind"] == "reference"
        and tuple(report["run"]["tasks"]) == IDS
        and report["challenge_seed"] is None
        and passed(report["results"])
        and len(report["controls"]) == len(IDS)
        and all(c["detected"] for c in report["controls"]),
        "Use a full, unseeded and successful demo --controls run",
    )
    sources, _ = references(IDS)
    alternate = safe_read(EXAMPLES, ("alternate", "afterlight", "index.html"))
    require(
        sha(alternate) == read(EXAMPLES / "alternate" / "sha256.json")["afterlight"],
        "Check the alternate poster",
    )
    dest.mkdir(parents=True, exist_ok=False)
    (dest / "artifacts").mkdir()
    for key, html in sources.items():
        (dest / "artifacts" / (key + ".html")).write_bytes(html.encode())
    (dest / "artifacts" / "garden.html").write_bytes(alternate)
    target = dest / "report"
    for result in report["results"]:
        copy_frames(source, target, result)
        filename = result["id"] + ".json"
        control = parse(safe_read(source, ("controls", filename), 500_000))
        require(control["id"] == result["id"], "Control changed during packaging")
        copy_frames(source / "controls", target / "controls", control)
        write_json(target / "controls" / filename, control)
    write_json(target / "report.json", report)
    (target / "checks.csv").write_bytes(check_csv(report["results"]).encode())
    checked = audit(target / "report.json")
    publish(target, checked)
    prepare(dest / "entry", IDS, report["run"]["suite_sha256"])
    with ZipFile(dest / "prompts.zip", "x", compression=ZIP_DEFLATED) as prompts:
        for task in IDS:
            prompts.writestr(f"{task}/prompt.md", load(task).brief().encode())
    (dest / "LICENSE").write_bytes((ROOT / "LICENSE").read_bytes())
    (dest / "START-HERE.html").write_bytes(catalogue().encode())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("demo", type=Path, help="Directory of a full reviewed reference demo --controls")
    parser.add_argument("-o", "--out", required=True, type=Path)
    args = parser.parse_args()
    build(args.demo, args.out)
    print(f"Open {args.out / 'START-HERE.html'}")


if __name__ == "__main__":
    main()
