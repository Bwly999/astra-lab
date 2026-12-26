"""Optional reproducible display font subsets. Original font licenses in assets/FONTS.txt."""

import argparse
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

parser = argparse.ArgumentParser()
parser.add_argument("serif", help="NotoSerifCJK-Bold.ttc, SC face at index 2")
parser.add_argument("latin", help="CormorantGaramond_700Bold.ttf")
parser.add_argument("license", help="SIL OFL text from Cormorant Garamond")
args = parser.parse_args()
out = Path(__file__).resolve().parents[1] / "assets"
titles = """咒语工坊 星图 自由沙盒 施法 咒典 下一庭 星海重奏 圆满 继续 进入 查看 读懂 星笺 复原 暂停 同步 天地 造物 风磁 连锁 实验 关卡 重新开始 生成 配方 帮助 旅途 动物 访客 发现 收集 光影法则 时钟 观星塔 唤醒 选择 设置 与 玩法 提示 本庭 种子 分享 保存 记录 回放 我的 遇见 浏览 更多 余响 开放 抄入 应用 把带回 关闭 读取 重播 常用 说明 规则 笔记 今日 教程 星灵 调整 触摸 控制 声音 画质 效果 幻想 简单 试炼 创作 步 键盘 小 技巧 投掷 镜头 进度 无尽星庭 云上春庭 琥珀晚钟 紫夜星湾 倒悬的晨星 玻璃云层 风的染坊 镜湖双生 日晷的影子 月落时变蓝 相遇即是金 钟摆往返 穿越夜海 影子推手 一息四季 星海重奏 完成 下一片天空 点亮 通关 传送 写下咒语 入门 星庭苏醒中 音效 档案 成就 灵感 日记 手册 一 二 三 四 五 六 七 八 九 十 里 晴 画面 素材 世界 后 恢复 清除 再来 自制 星力 调速 云游 新开 回到选择 我的藏书 锦囊 当前 星环 重来 请先 沉浸 直达 召唤 星辰 星空 挑战 交流 体验 进阶 书签 密语 旅行 小小 影集 隐藏 秘密 轮 图鉴 问答 收藏 专注 送出 再玩 传说 图谱 解开 宇宙 输入 展示 答案 藏品 获得 探索 物理 小贴士 编辑 创建 保存 开始 演示 飞行 如何 连接 实时 入场 规则 物体 再次 谜题 特别 朋友 复制 载入 重演 轻触 纸绘 召回 分身 改写 命运 最后 通往 编辑模式 工具 完整 准备 记录 取消"""


def subset_face(path, index, text, name, ext):
    font = TTFont(path, fontNumber=index, recalcTimestamp=False)
    opts = subset.Options()
    opts.hinting = False
    opts.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    sub = subset.Subsetter(options=opts)
    sub.populate(text=text)
    sub.subset(font)
    names = font["name"]
    for n in names.names:
        if n.nameID in [1, 3, 4, 6]:
            family = "Forge" + name
            n.string = family.encode(n.getEncoding())
    if "CFF " in font:
        cff = font["CFF "].cff
        cff.fontNames[0] = "Forge" + name
        cff.topDictIndex[0].FullName = "Forge" + name
        cff.topDictIndex[0].FamilyName = "Forge" + name
    font.save(out / (name + "." + ext))


subset_face(args.serif, 2, "".join(c for c in titles if ord(c) > 255), "Cloud", "otf")
subset_face(args.latin, 0, "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ", "Ember", "ttf")
license = "\n".join(line.rstrip() for line in Path(args.license).read_text().splitlines()) + "\n"
(out / "FONTS.txt").write_text(
    """The two embedded display fonts are subsets, renamed for this game.
ForgeCloud — Noto Serif CJK SC Bold, © 2017-2024 Adobe (http://www.adobe.com/).
ForgeEmber — Cormorant Garamond Bold, Copyright 2015 the Cormorant Project Authors.
Both subsets are distributed under the SIL Open Font License, version 1.1.

"""
    + license
)
