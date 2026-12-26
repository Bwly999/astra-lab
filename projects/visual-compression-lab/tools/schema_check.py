"""Optional structural audit of the three generated PPTX packages.

Use the original ECMA-376 fifth-edition Part 2 and Part 4 download archives.
No schemas are redistributed. All schema imports resolve in memory.
"""
import argparse
import json
import posixpath
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from lxml import etree as ET


class LocalSchemas(ET.Resolver):
    def __init__(self, files):
        super().__init__()
        self.files = files

    def resolve(self, url, pubid, context):
        name = posixpath.basename(url)
        if name not in self.files:
            raise ValueError("Unresolved local schema "+name)
        return self.resolve_string(self.files[name], context, base_url="memory:/"+name)


def load(archives):
    files, records = {}, {}
    for key, (path, member) in archives.items():
        with ZipFile(path) as outer:
            blob = outer.read(member)
        with ZipFile(BytesIO(blob)) as inner:
            for name in inner.namelist():
                if name.endswith(".xsd"):
                    files[name] = inner.read(name)
        records[key] = {"archive": member, "sha256": sha256(blob).hexdigest()}
    parser = ET.XMLParser(no_network=True, resolve_entities=False)
    parser.resolvers.add(LocalSchemas(files))
    specs = {}
    for name in ("opc-contentTypes", "opc-relationships", "pml"):
        doc = ET.parse("memory:/"+name+".xsd", parser)
        specs[name] = ET.XMLSchema(doc)
    return specs, records


def validate(path, specs):
    parser = ET.XMLParser(no_network=True, resolve_entities=False)
    stats = {"opc-contentTypes": 0, "opc-relationships": 0, "pml": 0, "links": 0}
    with ZipFile(path) as archive:
        assert archive.testzip() is None
        names = set(archive.namelist())
        assert len(names) == len(archive.namelist())
        for name in sorted(names):
            doc = ET.fromstring(archive.read(name), parser)
            if name == "[Content_Types].xml":
                key = "opc-contentTypes"
                actual = {item.get("PartName").lstrip("/") for item in doc if item.get("PartName")}
                assert actual == {s for s in names if s.startswith("ppt/") and s.endswith(".xml")}
            elif name.endswith(".rels"):
                key = "opc-relationships"
                parent = posixpath.dirname(posixpath.dirname(name))
                ids = [r.get("Id") for r in doc]
                assert len(ids) == len(set(ids))
                for rel in doc:
                    assert rel.get("TargetMode") != "External"
                    target = posixpath.normpath(posixpath.join(parent, rel.get("Target")))
                    assert target in names, (name, target)
                    stats["links"] += 1
            else:
                assert name.startswith("ppt/") and name.endswith(".xml")
                key = "pml"
            specs[key].assertValid(doc)
            stats[key] += 1
            # Negative control for each part. Only mutate the in-memory tree.
            doc.set("invalidTestAttribute", "x")
            assert not specs[key].validate(doc)
    return stats


def run(args):
    specs, hashes = load({
        "part2": (args.part2, "OpenPackagingConventions-XMLSchema.zip"),
        "part4": (args.part4, "OfficeOpenXML-XMLSchema-Transitional.zip"),
    })
    results = {}
    for name in ("gallery", "research", "revisions"):
        results[name] = validate(Path("examples") / (name+".pptx"), specs)
    report = {"sources": hashes, "packages": results}
    out = args.out or Path("artifacts/schema.json")
    out.parent.mkdir(exist_ok=True, parents=True)
    out.write_text(json.dumps(report, indent=2)+"\n")
    print(results)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("part2", type=Path)
    parser.add_argument("part4", type=Path)
    parser.add_argument("--out", type=Path)
    run(parser.parse_args())
