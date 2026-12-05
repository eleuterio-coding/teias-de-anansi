"""Verificação independente do schema e dos hashes da fixture, sem dados dos livros."""
import hashlib,json,sys
from pathlib import Path
from jsonschema import Draft202012Validator
root=Path(__file__).parent;d=Path(sys.argv[1])
s=json.loads((root/"contrato.schema.json").read_text())
Draft202012Validator.check_schema(s)
raw=(d/"pacote.json").read_bytes()
p=json.loads(raw)
Draft202012Validator(s).validate(p)
assert len(p["itens"])==4 and len(p["fontes"])==3
def sha(o):return hashlib.sha256(json.dumps(o,sort_keys=True,separators=(",",":"),ensure_ascii=False).encode()).hexdigest()
for i in p["itens"]:
    c=i["compatibilidade"];k=i["identidade"]
    assert k["id"]==sha([c["sistema"],c["ruleset"],c["edicao"],i["fonte"]["publicacao_id"],k["ancora_id"]])
    rev=k.pop("revisao_sha256");assert sha(i)==rev;k["revisao_sha256"]=rev
for f in p["fontes"]:assert hashlib.sha256((d/(f["id"]+".bin")).read_bytes()).hexdigest()==f["sha256"]
assert p["bloquear_importacao"] and not p["homologado"]
print("Schema Draft 2020-12 e integridade da fixture conferidos independentemente.")
