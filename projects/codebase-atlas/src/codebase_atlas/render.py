"""Package the viewer and metadata in one offline document."""

import json
from base64 import b64encode
from hashlib import sha256
from html import escape
from importlib.resources import files


def serialize(graph: dict) -> str:
    return json.dumps(graph, ensure_ascii=True, allow_nan=False, separators=(",", ":"))


def _hash(content):
    return "sha256-" + b64encode(sha256(content.encode()).digest()).decode()


def render(graph: dict) -> str:
    root = files("codebase_atlas").joinpath("viewer")

    def read(name):
        return root.joinpath(name).read_text(encoding="utf-8")

    css = read("atlas.css")
    js = "\n".join(read(name + ".js") for name in ("graph", "strings", "scene", "app"))
    js = "(() => {\n'use strict';\n" + js + "\n})();"
    metadata = (
        serialize(graph).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    )
    # Data is inserted last so tokens in paths or specifiers cannot affect the template.
    return (
        read("index.html")
        .replace("{{JS_HASH}}", _hash(js))
        .replace("{{CSS_HASH}}", _hash(css))
        .replace("{{CSS}}", css)
        .replace("{{JS}}", js)
        .replace("{{TITLE}}", escape(graph["name"]).replace("{", "&#123;"))
        .replace("{{DATA}}", metadata)
    )
