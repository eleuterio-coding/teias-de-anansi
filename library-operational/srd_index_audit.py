"""Independent inventory from official printed statblock index, not extracted creature names."""
import argparse,collections,json,re,subprocess,unicodedata
from pathlib import Path
from srd_candidate import SOURCE
from srd_crosscheck import sha,read_json
from srd_catalog_audit import read_catalog
from srd_module_audit import require
def norm(t):
    return " ".join(unicodedata.normalize("NFKC",t).replace("’","'").casefold().split())
def parse_index(text):
    rows=[]
    for line in text.splitlines():
        for col in re.split(r" {3,}",line.strip()):
            m=re.fullmatch(r"(.+?)\s*\.{2,}\s*(\d{3})",col.strip())
            if not m:continue
            name=m[1].strip();page=int(m[2])
            if not 258<=page<=364 or norm(name) in ("monsters a–z","monsters a-z","animals"):continue
            rows.append((name,page))
    require(len(rows)==len(set((norm(n),p) for n,p in rows)),"duplicate index entry")
    return rows
def compare(rows,units):
    headings=collections.defaultdict(list)
    for u in units:
        if u["type"]=="creature-header":headings[(norm(u["title"]),u["page"])].append(u["id"])
    matched=[];missing=[];ambiguous=[]
    for name,page in rows:
        ids=headings.pop((norm(name),page),[])
        r={"name":name,"page":page,"candidateIds":ids}
        (matched if len(ids)==1 else ambiguous if ids else missing).append(r)
    extras=[{"name":n,"page":p,"candidateIds":ids} for (n,p),ids in sorted(headings.items())]
    return {"indexEntries":len(rows),"exactUnique":len(matched),"missing":missing,"ambiguous":ambiguous,"extraCandidateGroups":extras,"matched":matched,"homologated":False,"importAllowed":False}
def audit(pdf,catalog,out):
    require(sha(Path(pdf).read_bytes())==SOURCE["sha256"],"source pin")
    cp=read_catalog(catalog);meta=read_json(cp["checkpoint.json"])
    require(meta["sourceSha256"]==SOURCE["sha256"] and meta["importAllowed"] is False,"catalog pin")
    # Read printed index independently, not the catalog's typography/units.
    txt=subprocess.check_output(["pdftotext","-f","2","-l","4","-layout","-enc","UTF-8",pdf,"-"],timeout=60).decode()
    rows=parse_index(txt)
    anchors={(norm(n),p) for n,p in rows}
    require({("aboleth",258),("air elemental",258),("zombie",343),("wolf",364)}<=anchors and len(rows)>200,"index parser coverage insufficient")
    # Persist inventory before reconciliation in distinct output.
    p=Path(out);p.mkdir(parents=True,exist_ok=False)
    raw={"sourceSha256":SOURCE["sha256"],"physicalPages":[2,3,4],"method":"Poppler layout printed index; visual anchor sampling only","entries":[{"name":n,"page":v} for n,v in rows],"attribution":SOURCE["attribution"],"homologated":False}
    (p/"index-inventory.json").write_text(json.dumps(raw,ensure_ascii=False,indent=2),encoding="utf-8")
    result=compare(rows,[read_json(l) for l in cp["units.jsonl"].splitlines()])
    result["indexInventorySha256"]=sha((p/"index-inventory.json").read_bytes());result["catalogZipSha256"]=sha(Path(catalog).read_bytes())
    (p/"index-reconciliation.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps({"indexEntries":result["indexEntries"],"exactUnique":result["exactUnique"],"missing":len(result["missing"]),"ambiguous":len(result["ambiguous"]),"extraCandidateGroups":len(result["extraCandidateGroups"]),"indexInventorySha256":result["indexInventorySha256"],"catalogZipSha256":result["catalogZipSha256"],"homologated":False,"importAllowed":False},sort_keys=True))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("pdf");p.add_argument("catalog");p.add_argument("out");a=p.parse_args();audit(a.pdf,a.catalog,a.out)
