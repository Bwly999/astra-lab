"""Source obligations for the brief/1 contract. No model or subjective scoring."""
import math
import re
import unicodedata

WIDTH, HEIGHT = 960, 540
FONTS = ("Lato", "Inter", "DM Sans", "IBM Plex Sans", "Barlow Condensed",
         "DejaVu Sans", "DejaVu Sans Mono", "Liberation Sans", "Liberation Serif",
         "Noto Sans CJK SC", "Noto Serif CJK SC", "Noto Sans", "Manrope",
         "Montserrat", "Fraunces", "Lora", "Merriweather", "DM Mono", "Carlito")
COL = re.compile(r"[0-9A-Fa-f]{6}\Z")


def norm(value):
    return "".join(unicodedata.normalize("NFKC", value).split()).replace("\u00ad", "")


def obligations(case):
    """Return exact source spans, critical keys, and same-slide associations."""
    facts = {k: case[k] for k in ("title", "decision", "caveat", "source")}
    critical = {"title", "decision", "caveat"}
    links = []
    if case["kind"] == "evidence":
        for m in case["metrics"]:
            keys = [m["id"] + "." + k for k in ("name", "value", "comparison", "note")]
            facts.update(zip(keys, (m[k] for k in ("name", "value", "comparison", "note"))))
            critical.update(keys[:3])
            if m["priority"] == "alert":
                critical.add(keys[3])
            links.append(keys[:3])
    elif case["kind"] == "process":
        for n in case["nodes"]:
            keys = [n["id"] + "." + k for k in ("id", "name", "owner", "detail")]
            facts.update(zip(keys, (n[k] for k in ("id", "name", "owner", "detail"))))
            critical.update(keys[:2])
            links.append(keys[:3])
        for edge in case["edges"]:
            p = edge["id"] + "."
            facts[p+"pair"] = edge["from"] + " → " + edge["to"]
            facts[p+"when"] = edge["when"]
            critical.update((p+"pair", p+"when"))
            links.append([p+"pair", p+"when"])
    else:
        raise ValueError("Unknown brief kind")
    return facts, critical, links


def exact(s):
    return "".join(unicodedata.normalize("NFC",s).split())


def spans_match(text, refs, facts):
    """Match disjoint source spans. Preserve signs, units, superscripts and larger numerals."""
    remaining = exact(text)
    valid = set()
    for key in sorted(set(refs) & facts.keys(), key=lambda k: (-len(exact(facts[k])), k)):
        target = exact(facts[key])
        pos = remaining.find(target)
        while pos >= 0:
            end = pos+len(target)
            prev = remaining[pos-1] if pos else ""
            following = remaining[end:end+1]
            wrong = ((target[0].isdigit() and prev and prev in "0123456789−-+<>≤≥±$¥€£.,")
                     or (target[-1].isdigit() and following and following in "0123456789%‰")
                     or (target[-1].isdigit() and following in (".",",") and remaining[end+1:end+2].isdigit()))
            if not wrong:
                valid.add(key)
                remaining = remaining[:pos] + "\x00" + remaining[end:]
                break
            pos = remaining.find(target,pos+1)
    return valid


def validate(scene):
    def require(ok, msg):
        if not ok:
            raise ValueError(msg)

    def num(n, lo=-1500, hi=2500):
        return type(n) in (float, int) and math.isfinite(n) and lo <= n <= hi

    def color(v):
        return isinstance(v, str) and COL.fullmatch(v)

    require(isinstance(scene, dict) and set(scene) == {"schema", "slides"} and
            scene["schema"] == "scene/1", "Expected scene/1 with slides")
    require(isinstance(scene["slides"], list) and 1 <= len(scene["slides"]) <= 3,
            "One to three slides required")
    for slide in scene["slides"]:
        require(set(slide) == {"background", "items"} and color(slide["background"]),
                "Need a six-digit background and items")
        require(isinstance(slide["items"], list) and 1 <= len(slide["items"]) <= 450,
                "One to 450 items per slide")
        for i, it in enumerate(slide["items"]):
            k = it["kind"]
            loc = f"item {i} ({k})"
            require(k in {"text", "rect", "roundRect", "ellipse", "line", "polygon"}, loc)
            common = {"kind", "x", "y", "w", "h"}
            if k not in {"line", "polygon"}:
                require(all(num(it[key]) for key in ("x", "y", "w", "h"))
                        and min(it["w"], it["h"]) > 0, loc+" invalid box")
            if k == "text":
                require(set(it) <= common | {"text", "refs", "size", "color", "font", "bold",
                                             "align", "leading", "italic"}, loc+" unknown text attribute")
                require(isinstance(it["text"], str) and 0 < len(it["text"]) <= 1800
                        and it["text"].strip() and all(c.isprintable() or c == "\n" or c == "\u00a0"
                                                     for c in it["text"]), loc+" invalid text")
                require(num(it["size"], 5, 104) and num(it.get("leading", 1.16), 0.85, 2),
                        loc+" invalid font size or line spacing")
                require(it.get("font", "Lato") in FONTS and color(it.get("color", "182937"))
                        and it.get("align", "left") in ("left", "right", "center")
                        and all(isinstance(it.get(a, False), bool) for a in ("bold", "italic")), loc+" invalid styling")
                refs = it.get("refs", [])
                require(isinstance(refs, list) and len(refs) <= 128 and
                        all(isinstance(r,str) and len(r) <= 100 for r in refs), loc+" bad refs")
            else:
                attrs = {"fill","stroke","weight"}
                if k == "polygon":
                    pts = it["points"]
                    require(isinstance(pts,list) and 3 <= len(pts) <= 240 and
                            all(isinstance(p,list) and len(p)==2 and all(num(n) for n in p)
                                for p in pts), loc+" invalid vertices")
                    common = {"kind","points"}
                if k == "line":
                    common = {"kind","x","y","x2","y2"}
                    require(all(num(it[a]) for a in common-{"kind"}) and "stroke" in it, loc+" invalid line")
                    attrs = attrs - {"fill"}
                require(set(it) <= common | attrs and any(a in it for a in ("fill","stroke"))
                        and all(color(it[a]) for a in ("fill","stroke") if a in it)
                        and num(it.get("weight", 1), 0.1, 25), loc+" bad graphic")
