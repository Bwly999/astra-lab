"""Extract Python syntax using the standard library, without importing the subject."""

import ast

from .model import SYNTAX_LIMIT, Unit, binding


def _name(node):
    parts = []
    while isinstance(node, ast.Attribute):
        parts.append(node.attr)
        node = node.value
    if isinstance(node, ast.Name):
        return ".".join([node.id, *reversed(parts)])
    return None


class Visitor(ast.NodeVisitor):
    def __init__(self, unit: Unit):
        self.unit = unit
        self.scope = None
        self.type_context = False

    def _declaration(self, node, kind):
        old = self.scope
        if old is not None and self.unit.symbols[old]["kind"] != "class":
            self.unit.shadowed.add(node.name)
        self.scope = self.unit.define(
            node.name,
            kind,
            node.lineno,
            node.end_lineno,
            old,
            [node.name] if old is None else [],
        )
        self.generic_visit(node)
        self.scope = old

    def visit_ClassDef(self, node):
        self._declaration(node, "class")

    def visit_FunctionDef(self, node):
        method = self.scope is not None and self.unit.symbols[self.scope]["kind"] == "class"
        self._declaration(node, "method" if method else "function")

    visit_AsyncFunctionDef = visit_FunctionDef

    def visit_arg(self, node):
        self.unit.shadowed.add(node.arg)
        self.generic_visit(node)

    def visit_Name(self, node):
        if isinstance(node.ctx, (ast.Store, ast.Del)):
            self.unit.shadowed.add(node.id)

    def visit_If(self, node):
        if _name(node.test) not in ("TYPE_CHECKING", "typing.TYPE_CHECKING"):
            return self.generic_visit(node)
        old = self.type_context
        self.type_context = True
        for child in node.body:
            self.visit(child)
        self.type_context = old
        for child in node.orelse:
            self.visit(child)

    def visit_Import(self, node):
        for alias in node.names:
            local = alias.asname or alias.name
            if self.scope is not None:
                self.unit.shadowed.add(local)
            self.unit.dependency(
                alias.name,
                "import",
                node.lineno,
                [binding("*", local, self.type_context)],
                self.type_context,
            )

    def visit_ImportFrom(self, node):
        spec = "." * node.level + (node.module or "")
        # One imported name can target its own submodule.
        for alias in node.names:
            local = alias.asname or alias.name
            if self.scope is not None:
                self.unit.shadowed.add(local)
            self.unit.dependency(
                spec,
                "from",
                node.lineno,
                [binding(alias.name, local, self.type_context)],
                self.type_context,
            )

    def visit_Call(self, node):
        name = _name(node.func)
        if name in ("__import__", "importlib.import_module"):
            value = node.args[0] if node.args else None
            spec = (
                value.value
                if isinstance(value, ast.Constant) and isinstance(value.value, str)
                else None
            )
            self.unit.dependency(spec, "dynamic", node.lineno, types=self.type_context)
        else:
            self.unit.sites.append((self.scope, name, node.lineno))
        self.generic_visit(node)


def extract(unit: Unit, text: str):
    tree = ast.parse(text)
    if sum(1 for _ in ast.walk(tree)) > SYNTAX_LIMIT:
        unit.status = "syntax-limit"
        return
    Visitor(unit).visit(tree)
