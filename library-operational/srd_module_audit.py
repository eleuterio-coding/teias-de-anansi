"""Separate review of the module sidecar, and mechanical tests on extracted fields."""
import argparse, collections, hashlib, json, math, re, zipfile
from pathlib import Path
from fractions import Fraction
from srd_crosscheck import read_zip, read_json, sha, verify
from srd_candidate import SOURCE
ROOT=Path(__file__).resolve().parent
ORACLE=json.loads((ROOT/"srd-module-oracle.json").read_text())
RANGES=[(5,18),(19,27),(28,82),(83,88),(89,103),(104,175),(176,191),(192,203),(204,253),(254,364)]
def canonical(v):
    return json.dumps(v,sort_keys=True,ensure_ascii=True,separators=(",",":"),allow_nan=False).encode("ascii")
def require(ok,message):
    if not ok: raise ValueError(message)
def module_for(page):
    for i,(first,last) in enumerate(RANGES,1):
        if first<=page<=last:return f"M{i:02}"
    raise ValueError("page outside module")
def sidecar(path):
    require(Path(path).stat().st_size<20*1024*1024,"sidecar too large")
    names={"module-index.jsonl","selected-fields.json","checkpoint.json","sha256.json"}
    with zipfile.ZipFile(path) as z:
        infos=z.infolist()
        require(len(infos)==len(names) and {i.filename for i in infos}==names,"unexpected entries")
        require(all(i.compress_type==zipfile.ZIP_STORED and not i.flag_bits&1 for i in infos),"unsupported ZIP")
        files={i.filename:z.read(i) for i in infos}
    require(read_json(files.pop("sha256.json"))=={k:sha(v) for k,v in files.items()},"manifest mismatch")
    return files
def review_records(records):
    require(ORACLE["sourceSha256"]==SOURCE["sha256"],"oracle pin")
    require(len(records)==len(ORACLE["records"]),"record count")
    confirmed={}; pending=[]; reviewed=0
    for row,o in zip(records,ORACLE["records"]):
        require(set(row)=={"id","module","page","anchor","fields","pending","state","importAllowed"},"record keys")
        require(all(row[k]==o[k] for k in ("id","module","page","anchor")),"record identity")
        require(row["state"]=="partial-candidate" and row["importAllowed"] is False,"record gate")
        require(isinstance(row["fields"],dict) and isinstance(row["pending"],list),"record types")
        p=[x["field"] for x in row["pending"]]
        require(len(p)==len(set(p)) and all(set(x)=={"field","reason"} and isinstance(x["reason"],str) and x["reason"] for x in row["pending"]),"pending shape")
        require(set(p).isdisjoint(row["fields"]) and set(p)|set(row["fields"])==set(o["fields"]),"field coverage")
        for k,v in row["fields"].items():
            require(type(v) is type(o["fields"][k]) and v==o["fields"][k],f"field divergence {row['id']}:{k}")
            reviewed+=1
        pending.extend([row["id"]+":"+k for k in p])
        confirmed[row["id"]]=row["fields"]
    return confirmed,pending,reviewed
def verify_index(raw,base):
    pages=[read_json(l) for l in base["inventory.jsonl"].splitlines()]
    expected={(p["page"],b["id"]):sha(canonical(b)) for p in pages if p["page"]>=5 for b in p["blocks"]}
    rows=[read_json(l) for l in raw.splitlines()]
    seen=set(); counts=collections.Counter()
    allowed={"dice","number","condition","cost-duration","reference","stat-label"}
    for r in rows:
        require(set(r)=={"module","page","block","sha256","signals","state"},"index keys")
        k=(r["page"],r["block"])
        require(k in expected and k not in seen and r["sha256"]==expected[k],"index digest/coverage")
        require(r["module"]==module_for(r["page"]) and r["state"]=="candidate-unreviewed","index state")
        require(isinstance(r["signals"],list) and len(r["signals"])==len(set(r["signals"])) and set(r["signals"])<=allowed,"signal types")
        seen.add(k);counts[r["module"]]+=1
    require(seen==set(expected),"index incomplete")
    return counts
def mechanical_cases(fields):
    """Replay constrained numerical components from reviewed extraction; do not simulate complete rules."""
    cases=[]; unavailable=[]
    def run(id,keys,inputs,fn):
        values=fields[id]
        if not set(keys)<=set(values):
            unavailable.append(id);return
        for name,args,expected in inputs:
            actual=fn(values,*args)
            require(actual==expected,f"mechanical mismatch {id}:{name}")
            cases.append({"id":id+":"+name,"actual":str(actual),"expected":str(expected)})
    # Ordinary ability check comparison only (not attack or special exceptions).
    run("typical-difficulty-classes",["easy","medium","hard"],[("below",(9,"easy"),False),("equal",(10,"easy"),True),("above",(16,"medium"),True),("hard",(19,"hard"),False)],lambda v,total,dc:total>=v[dc])
    # Exact rational conversion; no currency exchange service assumptions.
    run("coin-values",["cp-denominator","sp-denominator","ep-denominator","gp-value","pp-value"],[("cp",(100,0,0,0,0),Fraction(1)),("sp",(0,15,0,0,0),Fraction(3,2)),("ep",(0,0,3,0,0),Fraction(3,2)),("mixed",(50,5,2,3,1),Fraction(15))],lambda v,c,s,e,g,p:Fraction(c,v["cp-denominator"])+Fraction(s,v["sp-denominator"])+Fraction(e,v["ep-denominator"])+g*v["gp-value"]+p*v["pp-value"])
    # Extra hour saving throw DC only; no exhaustion state transition.
    run("extended-travel",["normal-hours","base-dc","dc-increment"],[("normal",(8,),None),("first",(9,),11),("second",(10,),12),("fourth",(12,),14)],lambda v,h:None if h<=v["normal-hours"] else v["base-dc"]+(h-v["normal-hours"])*v["dc-increment"])
    # Advantage or canceled advantage, supplied dice; no RNG or full D20 resolution.
    run("advantage",["two-d20","higher","cancellation"],[("advantage",(True,False,[3,16]),(16,2)),("cancel",(True,True,[3]),(3,1)),("equal",(True,False,[10,10]),(10,2))],lambda v,a,d,rolls:(max(rolls),2) if a and not d and v["two-d20"] and v["higher"] else (rolls[0],1) if a and d and v["cancellation"] else (_ for _ in ()).throw(ValueError("outside pilot")))
    return cases,unavailable
def audit(base_path,module_path,pdf_path):
    original=verify(base_path,pdf_path)
    base=read_zip(base_path); files=sidecar(module_path); cp=read_json(files["checkpoint.json"])
    require(cp["format"]=="srd-module-diagnostic/0.1" and cp["sourceSha256"]==SOURCE["sha256"] and cp["attribution"]==SOURCE["attribution"],"checkpoint source")
    require(cp["baseZipSha256"]==sha(Path(base_path).read_bytes()) and cp["inventorySha256"]==sha(base["inventory.jsonl"]),"checkpoint hashes")
    require(cp["importAllowed"] is False and cp["homologated"] is False,"checkpoint gate")
    counts=verify_index(files["module-index.jsonl"],base)
    records=read_json(files["selected-fields.json"])
    fields,pending,reviewed=review_records(records)
    require(len(cp["modules"])==10,"module count")
    for i,(m,(first,last),row) in enumerate(zip(cp["modules"],RANGES,records),1):
        id=f"M{i:02}"
        require(m["id"]==id and m["first"]==first and m["last"]==last and m["pages"]==last-first+1 and m["blocks"]==counts[id],"checkpoint module scope")
        require(m["selectedRecords"]==1 and m["fields"]==len(row["fields"]) and m["pendingFields"]==len(row["pending"]),"checkpoint counts")
        require(m["visualReview"]=="pending" and m["semanticCompleteness"]=="pending" and m["homologated"] is False,"checkpoint module gate")
    cases,unavailable=mechanical_cases(fields)
    return {"moduleZipSha256":sha(Path(module_path).read_bytes()),"baseZipSha256":original["zipSha256"],"pagesIndexed":360,"blocksIndexed":sum(counts.values()),"modules":cp["modules"],"partialRecords":len(records),"fieldsReviewed":reviewed,"pendingFields":pending,"mechanicalCases":cases,"mechanicalGroupsNotExecuted":unavailable,"homologated":False,"importAllowed":False}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("base");p.add_argument("modules");p.add_argument("pdf");a=p.parse_args()
    print(json.dumps(audit(a.base,a.modules,a.pdf),sort_keys=True))
