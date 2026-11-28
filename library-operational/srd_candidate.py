"""Independent candidate gate; diagnostic only, never a production adapter."""
import hashlib, json
from pathlib import Path
from jsonschema import Draft202012Validator
ROOT = Path(__file__).resolve().parent
SCHEMA = json.loads((ROOT / "srd-candidate.schema.json").read_text())
SOURCE = json.loads((ROOT / "srd-source.json").read_text())
def load_json(path):
    def unique(pairs):
        result = {}
        for k, v in pairs:
            if k in result: raise ValueError("duplicate JSON key")
            result[k] = v
        return result
    return json.loads(Path(path).read_text(encoding="utf-8"), object_pairs_hook=unique, parse_constant=lambda _: (_ for _ in ()).throw(ValueError("nonfinite JSON")))
def digest_record(record):
    # Candidate 0.1 canonicalization is Python-specific; no floats allowed.
    return hashlib.sha256(json.dumps(record, sort_keys=True, ensure_ascii=True, separators=(",", ":"), allow_nan=False).encode("ascii")).hexdigest()
def assess(package, source_bytes, review, source=SOURCE):
    """review MUST come from a separate trusted reviewer; no authenticity implied by JSON."""
    Draft202012Validator(SCHEMA).validate(package)
    if not source.get("sha256") or not isinstance(source_bytes,bytes):
        raise ValueError("source pin missing")
    if not source_bytes.startswith(b"%PDF-") or hashlib.sha256(source_bytes).hexdigest()!=source["sha256"] or package["source"]["sha256"]!=source["sha256"]:
        raise ValueError("source mismatch")
    if not isinstance(review,dict) or set(review)!={"sourceSha256","records"} or review["sourceSha256"]!=source["sha256"] or not isinstance(review["records"],dict):
        raise ValueError("independent review missing")
    sections={s["id"]:s for s in source["sections"]}
    rows=package["records"]; ids={r["id"] for r in rows}
    if len(ids)!=len(rows): raise ValueError("duplicate record")
    if set(review["records"])!=ids: raise ValueError("review coverage mismatch")
    for r in rows:
        if len({f["key"] for f in r["fields"]})!=len(r["fields"]): raise ValueError("duplicate field")
        if "title" not in {f["key"] for f in r["fields"] if isinstance(f["value"],str)}: raise ValueError("title required")
        for f in r["fields"]:
            l=f["locator"]; s=sections[l["section"]]
            if not s["first"]<=l["first"]<=l["last"]<=s["last"] or r["category"] not in s["categories"]:
                raise ValueError("locator/category mismatch")
        if r["id"] in r["dependencies"] or not set(r["dependencies"])<=ids: raise ValueError("dependency mismatch")
        if review["records"][r["id"]]!=digest_record(r): raise ValueError("record differs from independent review")
    # Passing a digest comparison is not legal, semantic, or mechanical certification.
    return {"records":len(rows),"reviewDigestMatch":True,"homologated":False,"importAllowed":False}
