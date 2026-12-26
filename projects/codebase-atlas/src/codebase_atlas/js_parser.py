"""JS, JSX, TS and TSX syntax. External grammars are installed with the scanner."""

from functools import lru_cache
from pathlib import PurePosixPath

import tree_sitter_javascript
import tree_sitter_typescript
from tree_sitter import Language, Parser

from .model import SYNTAX_LIMIT, Unit, binding

DECLARATIONS = {
    "function_declaration": "function",
    "generator_function_declaration": "function",
    "class_declaration": "class",
    "abstract_class_declaration": "class",
    "method_definition": "method",
    "abstract_method_signature": "method",
    "interface_declaration": "interface",
    "type_alias_declaration": "type",
    "enum_declaration": "enum",
    "function_signature": "signature",
}
FUNCTIONS = {"arrow_function", "function_expression", "generator_function"}
VARIABLES = {"lexical_declaration", "variable_declaration", "ambient_declaration"}


@lru_cache(maxsize=3)
def _parser(grammar):
    factories = {
        "ts": tree_sitter_typescript.language_typescript,
        "tsx": tree_sitter_typescript.language_tsx,
        "js": tree_sitter_javascript.language,
    }
    return Parser(Language(factories[grammar]()))


def _text(node):
    return node.text.decode("utf-8") if node else ""


def _field(node, key):
    return node.child_by_field_name(key)


def _child(node, kind):
    return next((child for child in node.named_children if child.type == kind), None)


def _has(node, token):
    return any(child.type == token for child in node.children)


def _line(node):
    return node.start_point.row + 1


def _literal(node):
    if node is None or node.type not in ("string", "template_string"):
        return None
    if any(n.type in ("escape_sequence", "template_substitution") for n in node.named_children):
        return None
    return _text(node)[1:-1]


def _import(unit, node):
    explicit_type = _has(node, "type")
    clause = _child(node, "import_clause")
    require = _child(node, "import_require_clause")
    names = []
    if require:
        names.append(binding("*", _text(_child(require, "identifier")), explicit_type))
    if clause:
        for child in clause.named_children:
            if child.type == "identifier":
                names.append(binding("default", _text(child), explicit_type))
            elif child.type == "namespace_import":
                names.append(binding("*", _text(_child(child, "identifier")), explicit_type))
            elif child.type == "named_imports":
                for item in child.named_children:
                    if item.type == "import_specifier":
                        name = _text(_field(item, "name")).strip("'\"")
                        local = _text(_field(item, "alias")) or name
                        names.append(binding(name, local, explicit_type or _has(item, "type")))
    unit.dependency(
        _literal(_field(require or node, "source")),
        "require" if require else "import",
        _line(node),
        names,
        explicit_type or (names and all(x["typeOnly"] for x in names)),
    )


def _export(unit, node):
    source = _field(node, "source")
    clause = _child(node, "export_clause")
    explicit_type = _has(node, "type")
    names = []
    if clause:
        for item in clause.named_children:
            if item.type == "export_specifier":
                name = _text(_field(item, "name"))
                exported = _text(_field(item, "alias")) or name
                if not source:
                    unit.aliases.append((name, exported))
                names.append(binding(name, exported, explicit_type or _has(item, "type")))
    if source:
        unit.dependency(
            _literal(source),
            "re-export",
            _line(node),
            names,
            explicit_type or (names and all(x["typeOnly"] for x in names)),
        )
    elif _has(node, "default") and (value := _field(node, "value")) and value.type == "identifier":
        unit.aliases.append((_text(value), "default"))


def _require_bindings(node):
    parent = node.parent
    if parent.type != "variable_declarator":
        return []
    name = _field(parent, "name")
    if name.type == "identifier":
        return [binding("*", _text(name))]
    result = []
    if name.type == "object_pattern":
        for field in name.named_children:
            if field.type == "shorthand_property_identifier_pattern":
                result.append(binding(_text(field), _text(field)))
            if field.type == "pair_pattern" and _field(field, "value").type == "identifier":
                result.append(binding(_text(_field(field, "key")), _text(_field(field, "value"))))
    return result


def _callee(node):
    parts = []
    while node and node.type == "member_expression" and len(parts) < 3:
        parts.append(_text(_field(node, "property")))
        node = _field(node, "object")
    if node and node.type == "identifier":
        return ".".join([_text(node), *reversed(parts)])
    return None


def _call(unit, node, scope, types):
    fn = _field(node, "function") or _field(node, "constructor")
    name = _callee(fn)
    if fn and (fn.type == "import" or name == "require"):
        args = _field(node, "arguments")
        arg = next((n for n in args.named_children if n.type != "comment"), None) if args else None
        unit.dependency(
            _literal(arg),
            "dynamic" if fn.type == "import" else "require",
            _line(node),
            _require_bindings(node) if name == "require" else [],
            types,
        )
    else:
        unit.sites.append((scope, name, _line(node)))


def _commonjs(unit, node, scope):
    lhs = _field(node, "left")
    rhs = _field(node, "right")
    if not lhs or not rhs or lhs.type != "member_expression":
        return scope
    target = _callee(lhs)
    if not target:
        return scope
    if target == "module.exports":
        exported = "default"
    elif target.startswith(("module.exports.", "exports.")):
        exported = target.split(".")[-1]
    else:
        return scope
    if rhs.type == "identifier":
        unit.aliases.append((_text(rhs), exported))
    elif rhs.type == "object" and exported == "default":
        for item in rhs.named_children:
            if item.type == "shorthand_property_identifier":
                unit.aliases.append((_text(item), _text(item)))
            elif item.type == "pair" and _field(item, "value").type == "identifier":
                unit.aliases.append((_text(_field(item, "value")), _text(_field(item, "key"))))
    elif rhs.type in FUNCTIONS:
        return unit.define(
            exported, "function", _line(node), node.end_point.row + 1, scope, [exported]
        )
    return scope


def _declare(unit, node, scope):
    kind = DECLARATIONS.get(node.type)
    name = _field(node, "name")
    parent = node.parent
    if node.type in ("variable_declarator", "public_field_definition", "field_definition"):
        name = name or _field(node, "property")
        if not name or name.type not in (
            "identifier",
            "property_identifier",
            "private_property_identifier",
        ):
            return scope
        value = _field(node, "value")
        if value and value.type in FUNCTIONS:
            kind = "function" if node.type == "variable_declarator" else "method"
        elif scope is None and node.type == "variable_declarator":
            kind = "variable"
        else:
            unit.shadowed.add(_text(name))
            return scope
    if not kind or not name:
        return scope
    while parent and parent.type in VARIABLES:
        parent = parent.parent
    text = _text(name)
    exported = []
    if parent and parent.type == "export_statement":
        exported = ["default" if _has(parent, "default") else text]
    if scope is not None and kind != "method":
        unit.shadowed.add(text)
    idx = unit.define(text, kind, _line(node), node.end_point.row + 1, scope, exported)
    return idx if kind in ("function", "method", "class") else scope


def extract(unit: Unit, text: str):
    ext = PurePosixPath(unit.path).suffix.lower()
    grammar = "tsx" if ext == ".tsx" else "ts" if ext in (".ts", ".cts", ".mts") else "js"
    root = _parser(grammar).parse(text.encode()).root_node
    if root.has_error:
        unit.status = "parse-error"
        return
    if root.descendant_count > SYNTAX_LIMIT:
        unit.status = "syntax-limit"
        return
    # Iterative traversal keeps deep syntax from exhausting the Python stack.
    stack = [(root, None, False)]
    while stack:
        node, scope, types = stack.pop()
        kind = node.type
        if kind == "import_statement":
            _import(unit, node)
            continue
        if kind == "export_statement":
            _export(unit, node)
            value = _field(node, "value")
            if _has(node, "default") and value and value.type in FUNCTIONS | {"class"}:
                scope = unit.define(
                    "default",
                    "class" if value.type == "class" else "function",
                    _line(node),
                    node.end_point.row + 1,
                    scope,
                    ["default"],
                )
        elif kind in ("call_expression", "new_expression"):
            _call(unit, node, scope, types)
        elif kind == "assignment_expression":
            scope = _commonjs(unit, node, scope)
        elif kind == "formal_parameters":
            for param in node.named_children:
                arg = _field(param, "pattern") or param
                if arg.type == "identifier":
                    unit.shadowed.add(_text(arg))
        elif kind == "arrow_function" and (arg := _field(node, "parameter")):
            unit.shadowed.add(_text(arg))
        elif kind in DECLARATIONS or kind in (
            "variable_declarator",
            "field_definition",
            "public_field_definition",
        ):
            scope = _declare(unit, node, scope)
        types = types or kind in (
            "type_alias_declaration",
            "type_annotation",
            "interface_declaration",
        )
        stack.extend((child, scope, types) for child in reversed(node.named_children))
    # Index aliases once, including export clauses placed before declarations.
    aliases = {}
    for local, exported in unit.aliases:
        aliases.setdefault(local, {})[exported] = None
    for symbol in unit.symbols:
        if symbol["parent"] is None and symbol["name"] in aliases:
            symbol["exports"] = list(dict.fromkeys([*symbol["exports"], *aliases[symbol["name"]]]))
