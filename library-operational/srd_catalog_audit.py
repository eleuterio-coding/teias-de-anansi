"""Audit provisional catalog structure and manually selected header fields only."""
import argparse, collections, json, math, re, unicodedata, zipfile
from pathlib import Path
from srd_crosscheck import read_zip, read_json, sha
from srd_candidate import SOURCE
from srd_module_audit import module_for, require
ROOT=Path(__file__).resolve().parent
ORACLE=json.loads((ROOT/"srd-catalog-oracle.json").read_text())
def norm(t): return " ".join(unicodedata.normalize("NFKC",t).casefold().split())
def check_bbox(b):
    require(isinstance(b,list) and len(b)==4 and all(type(x) in (int,float) and math.isfinite(x) for x in b),"invalid bbox")
    require(b[0]<=b[2] and b[1]<=b[3],"inverted bbox")
def read_catalog(path):
    names={"page-lines.jsonl","units.jsonl","checkpoint.json","sha256.json"}
    require(Path(path).stat().st_size<100*1024*1024,"oversize")
    with zipfile.ZipFile(path) as z:
        infos=z.infolist()
        require(len(infos)==len(names) and set(z.namelist())==names,"ZIP entries")
        require(all(i.compress_type==zipfile.ZIP_STORED and not i.flag_bits&1 for i in infos),"ZIP compression")
        files={i.filename:z.read(i) for i in infos}
    require(read_json(files.pop("sha256.json"))=={k:sha(v) for k,v in files.items()},"manifest mismatch")
    return files
def inspect_structure(rows,units,base_rows,cp):
    require([p["page"] for p in rows]==list(range(5,365)),"page coverage")
    bypage={p["page"]:p for p in rows};basepage={p["page"]:p for p in base_rows}
    for p in rows:
        require(set(p)=={"page","module","lines","state"} and p["module"]==module_for(p["page"]) and p["state"]=="unreviewed","page state")
        for l in p["lines"]:
            require(set(l)=={"text","bbox","headingSignal","column"} and isinstance(l["text"],str) and l["text"] and type(l["headingSignal"]) is bool and l["column"] in ("wide","left","right"),"line structure")
            check_bbox(l["bbox"])
            width=float(basepage[p["page"]]["width"]);height=float(basepage[p["page"]]["height"])
            require(l["bbox"][0]>=-10 and l["bbox"][1]>=-10 and l["bbox"][2]<=width+10 and l["bbox"][3]<=height+10,"line outside page")
    counts=collections.Counter(); seen=set();used=set()
    for u in units:
        require(set(u)=={"id","page","module","column","title","lineIndices","type","fields","state","visualReview","semanticCompleteness","importAllowed"},"unit keys")
        require(u["id"] not in seen and u["module"]==module_for(u["page"]),"unit identity")
        seen.add(u["id"]);p=bypage[u["page"]];ids=u["lineIndices"]
        require(isinstance(ids,list) and bool(ids) and all(type(i) is int and 0<=i<len(p["lines"]) for i in ids),"line reference")
        require(len(ids)==len(set(ids)) and u["id"]==f"p{u['page']:03}-l{ids[0]:04}","unit locator")
        l0=p["lines"][ids[0]]
        require(l0["headingSignal"] is True and u["title"]==l0["text"],"title reference")
        require(all(p["lines"][i]["column"]==u["column"] for i in ids),"column mismatch")
        for i in ids:
            key=(u["page"],i);require(key not in used,"overlap");used.add(key)
        require(u["state"]=="candidate-unreviewed" and u["visualReview"]=="pending" and u["semanticCompleteness"]=="pending" and u["importAllowed"] is False,"unit promotion")
        typ=u["type"];fields=u["fields"]
        expected={"heading-unit":set(),"spell-header":{"casting-time","range","components","duration"},"creature-header":{"ac","hp"}}
        require(typ in expected and expected[typ]<=set(fields),"header fields")
        require((typ!="spell-header" or u["module"]=="M06") and (typ!="creature-header" or u["module"]=="M10"),"type scope")
        require(typ!="heading-unit" or not fields,"unexpected fields")
        for key,v in fields.items():
            require(set(v)=={"value","bbox"} and any(v["bbox"]==p["lines"][i]["bbox"] for i in ids[1:]),"field locator")
            check_bbox(v["bbox"])
        counts[(u["module"],typ)]+=1
    require(len(units)==cp["units"] and len(rows)==cp["pages"],"checkpoint counts")
    require(cp["counts"]==[{"module":f"M{i:02}","headingUnits":counts[(f"M{i:02}","heading-unit")],"spellHeaders":counts[(f"M{i:02}","spell-header")],"creatureHeaders":counts[(f"M{i:02}","creature-header")]} for i in range(1,11)],"counts mismatch")
    return {"pages":len(rows),"units":len(units),"lines":sum(len(p["lines"]) for p in rows),"counts":cp["counts"]}
def samples(units):
    require(ORACLE["sourceSha256"]==SOURCE["sha256"],"oracle pin")
    approved=[];pending=[];divergent=[]
    for s in ORACLE["samples"]:
        matching=[u for u in units if u["page"]==s["page"] and u["type"]==s["type"] and norm(u["title"])==norm(s["title"])]
        for k,e in s["fields"].items():
            label=s["title"]+":"+k
            if len(matching)!=1 or k not in matching[0]["fields"]:pending.append(label);continue
            v=matching[0]["fields"][k]["value"]
            if type(e) is str and type(v) is str and norm(e)==norm(v) or type(e) is int and type(v) is int and e==v:approved.append(label)
            else:divergent.append({"field":label,"expected":e,"actual":v})
    return {"matchedFields":len(approved),"approved":approved,"pending":pending,"divergent":divergent}
def audit(base,cat,pdf):
    require(sha(Path(pdf).read_bytes())==SOURCE["sha256"],"source pin")
    basefiles=read_zip(base);files=read_catalog(cat)
    cp=read_json(files["checkpoint.json"])
    require(cp["format"]=="srd-typographic-catalog/0.1" and cp["sourceSha256"]==SOURCE["sha256"] and cp["attribution"]==SOURCE["attribution"],"source/rights")
    require(cp["baseZipSha256"]==sha(Path(base).read_bytes()) and cp["inventorySha256"]==sha(basefiles["inventory.jsonl"]),"base linkage")
    require(cp["homologated"] is False and cp["importAllowed"] is False,"checkpoint gate")
    rows=[read_json(l) for l in files["page-lines.jsonl"].splitlines()]
    units=[read_json(l) for l in files["units.jsonl"].splitlines()]
    base_rows=[read_json(l) for l in basefiles["inventory.jsonl"].splitlines()]
    result={**inspect_structure(rows,units,base_rows,cp),**samples(units),"catalogZipSha256":sha(Path(cat).read_bytes()),"importAllowed":False,"homologated":False}
    print(json.dumps(result,sort_keys=True))
    # A divergence is a failing review, not silently tolerated. Unmatched fields stay pending.
    require(not result["divergent"],"sample divergence")
    return result
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("base");p.add_argument("catalog");p.add_argument("pdf");a=p.parse_args();audit(a.base,a.catalog,a.pdf)
