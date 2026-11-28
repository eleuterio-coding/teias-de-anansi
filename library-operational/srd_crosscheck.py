"""Independent Hub acceptance of an actual diagnostic ZIP, never persistence."""
import argparse, collections, hashlib, json, math, re, subprocess, zipfile
from pathlib import Path
from xml.etree import ElementTree as ET
from srd_candidate import SOURCE, assess, digest_record
ROOT=Path(__file__).resolve().parent
ORACLE=json.loads((ROOT/"srd-extraction-oracle.json").read_text(encoding="utf-8"))
NAMES={"candidate.json","inventory.jsonl","diagnostic.json","sha256.json"}
def sha(b): return hashlib.sha256(b).hexdigest()
def read_json(b):
    def unique(pairs):
        d={}
        for k,v in pairs:
            if k in d: raise ValueError("duplicate JSON key")
            d[k]=v
        return d
    return json.loads(b.decode("utf-8"),object_pairs_hook=unique,parse_constant=lambda _: (_ for _ in ()).throw(ValueError("nonfinite JSON")))
def read_zip(path):
    if Path(path).stat().st_size>100*1024*1024: raise ValueError("ZIP too large")
    with zipfile.ZipFile(path) as z:
        infos=z.infolist()
        if len(infos)!=len(NAMES) or {i.filename for i in infos}!=NAMES: raise ValueError("unexpected or duplicate ZIP entries")
        if any(i.compress_type!=zipfile.ZIP_STORED or i.flag_bits&1 or i.file_size>80*1024*1024 for i in infos) or sum(i.file_size for i in infos)>100*1024*1024:
            raise ValueError("unsupported ZIP")
        files={i.filename:z.read(i) for i in infos}
    hashes=read_json(files.pop("sha256.json"))
    if hashes!={k:sha(v) for k,v in files.items()}: raise ValueError("manifest hash mismatch")
    return files
def expected_records():
    if ORACLE["sourceSha256"]!=SOURCE["sha256"] or ORACLE["attribution"]!=SOURCE["attribution"]: raise ValueError("oracle provenance mismatch")
    def make(id,title,section,page,values):
        loc={"section":section,"first":page,"last":page,"anchor":title}
        return {"id":id,"category":"regras","language":"en","attribution":ORACLE["attribution"],"change":"structured-adaptation","fields":[{"key":k,"value":v,"locator":loc} for k,v in [("title",title)]+values],"dependencies":[]}
    return [make("ability-modifiers","Ability Modifiers","playing",6,[(f"score-{i}",v) for i,v in enumerate(ORACLE["abilityModifiers"],1)]),
            make("character-advancement","Character Advancement","creation",23,[(f"xp-{i}",v) for i,v in enumerate(ORACLE["experiencePoints"],1)]+[(f"proficiency-{i}",v) for i,v in enumerate(ORACLE["proficiencyBonus"],1)])]
def check_candidate(package,pdf):
    expected=expected_records()
    review={"sourceSha256":SOURCE["sha256"],"records":{r["id"]:digest_record(r) for r in expected}}
    result=assess(package,pdf,review)
    if package["records"]!=expected: raise ValueError("record order or values mismatch")
    return result
def check_inventory(data,pdf):
    # Independent invocation without layout grouping; compare every text word and its geometry.
    raw=subprocess.check_output(["pdftotext","-bbox","-enc","UTF-8",str(pdf),"-"],timeout=120)
    clean,repairs=re.subn(r"[^\x09\x0a\x0d\x20-\uD7FF\uE000-\uFFFD\U00010000-\U0010FFFF]","\ufffd",raw.decode("utf-8",errors="strict"))
    physical=ET.fromstring(clean).findall(".//{*}page")
    rows=[read_json(l) for l in data.splitlines()]
    if len(rows)!=SOURCE["pages"] or len(physical)!=len(rows): raise ValueError("page count mismatch")
    blocks=lines=words=empty=0
    for i,(r,p) in enumerate(zip(rows,physical),1):
        if set(r)!={"page","section","width","height","blocks","visualReview","semanticReview"}: raise ValueError("inventory schema")
        section=next(s["id"] for s in SOURCE["sections"] if s["first"]<=i<=s["last"])
        if r["page"]!=i or r["section"]!=section or r["visualReview"]!="pending" or r["semanticReview"]!="pending": raise ValueError("inventory scope or review state")
        if r["width"]!=p.attrib["width"] or r["height"]!=p.attrib["height"]: raise ValueError("page geometry")
        actual=collections.Counter()
        for j,b in enumerate(r["blocks"],1):
            if set(b)!={"id","lines"} or b["id"]!=f"p{i:03}-b{j:04}" or not b["lines"]: raise ValueError("block structure")
            blocks+=1
            for line in b["lines"]:
                if not line: raise ValueError("empty line")
                lines+=1
                for w in line:
                    if set(w)!={"text","bbox"} or len(w["bbox"])!=4 or not isinstance(w["text"],str): raise ValueError("word structure")
                    xy=[float(x) for x in w["bbox"]]
                    if not all(math.isfinite(x) for x in xy) or xy[0]>xy[2] or xy[1]>xy[3]: raise ValueError("word geometry")
                    actual[(w["text"],*w["bbox"])]+=1;words+=1
        reference=collections.Counter((w.text or "",*(w.attrib[k] for k in ("xMin","yMin","xMax","yMax"))) for w in p.findall(".//{*}word"))
        if actual!=reference: raise ValueError(f"text geometry divergence page {i}")
        empty+=not r["blocks"]
    return {"pages":len(rows),"blocks":blocks,"lines":lines,"words":words,"emptyPages":empty,"independentXmlReplacementCount":repairs}
def verify(zip_path,pdf_path):
    pdf=Path(pdf_path).read_bytes()
    if len(pdf)!=SOURCE["bytes"] or sha(pdf)!=SOURCE["sha256"]: raise ValueError("official PDF mismatch")
    files=read_zip(zip_path)
    report=read_json(files["diagnostic.json"])
    if report.get("format")!="rpg-extractor-srd-diagnostic/0.1" or report.get("sourceSha256")!=SOURCE["sha256"] or report.get("attribution")!=SOURCE["attribution"] or report.get("importAllowed") is not False or report.get("homologated") is not False or report.get("inventoryStatus")!="text-geometry-only" or report.get("visualReview")!="pending" or report.get("semanticReview")!="pending": raise ValueError("diagnostic gate mismatch")
    if type(report.get("xmlReplacementCount")) is not int or report["xmlReplacementCount"]<0 or not re.fullmatch(r"[a-f0-9]{64}",str(report.get("rawBboxSha256"))): raise ValueError("XML repair evidence missing")
    pkg=read_json(files["candidate.json"])
    accepted=check_candidate(pkg,pdf)
    counts=check_inventory(files["inventory.jsonl"],pdf_path)
    return {**counts,**accepted,"fields":sum(len(r["fields"]) for r in pkg["records"]),"numericValues":70,"extractorXmlReplacementCount":report["xmlReplacementCount"],"zipSha256":sha(Path(zip_path).read_bytes()),"official":False,"importAllowed":False}
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("zip");a.add_argument("pdf");args=a.parse_args();print(json.dumps(verify(args.zip,args.pdf),sort_keys=True))
