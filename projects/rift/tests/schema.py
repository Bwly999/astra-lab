"""Validate the strict authoring schema on importable scenes and examples."""
from pathlib import Path
from jsonschema import Draft202012Validator
import json
base=Path(__file__).resolve().parents[1]
schema=json.loads((base/'rift-v1.schema.json').read_text())
Draft202012Validator.check_schema(schema)
validator=Draft202012Validator(schema)
paths=[*(base/'examples').glob('*.json'),*(base/'data'/f'{k}.json' for k in ['systems','climate','learning','edges','stress','months'])]
for f in paths:validator.validate(json.loads(f.read_text()))
a={'v':1,'g':['A'],'rows':[['row',[1,2,3]]]}
for invalid in [dict(v=2),dict(g=[]),dict(axis='inferred'),dict(p=[1,0,1,1]),dict(rows=[['row',[0,0,0,0]]]),dict(rows=[['row',78]])]:
    assert not validator.is_valid({**a,**invalid})
print('schema validation',len(paths),'examples and 6 expected errors')
