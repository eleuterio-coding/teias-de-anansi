"""Independent review for category-specific candidates. No production eligibility."""
import argparse,collections,json,re,zipfile
from pathlib import Path
from srd_candidate import SOURCE
from srd_crosscheck import read_json,sha
from srd_catalog_audit import read_catalog
from srd_module_audit import require
ROOT=Path(__file__).resolve().parent
O=json.loads((ROOT/"srd-category-oracle.json").read_text())
ALIAS=json.loads((ROOT/"srd-identity-aliases.json").read_text())
PIN=ALIAS["catalogZipSha256"]
def canon(v):return json.dumps(v,ensure_ascii=True,sort_keys=True,separators=(",",":"),allow_nan=False).encode("ascii")
def read_output(path):
    names={"records.jsonl","remainder.jsonl","checkpoint.json","sha256.json"}
    require(Path(path).stat().st_size<50*1024*1024,"oversize")
    with zipfile.ZipFile(path) as z:
        require(len(z.infolist())==4 and set(z.namelist())==names,"entries")
        require(all(i.compress_type==zipfile.ZIP_STORED for i in z.infolist()),"compression")
        files={n:z.read(n) for n in names}
    require(read_json(files.pop("sha256.json"))=={n:sha(b) for n,b in files.items()},"manifest")
    return files
def letters(s):return re.sub(r"[^a-z0-9]","",s.casefold())
def review_bg(r,o):
    f={k:v["value"] for k,v in r["fields"].items()}
    require(set(f)=={"Ability Scores","Feat","Skill Proficiencies","Tool Proficiency","Equipment"},"background fields")
    require([x.strip() for x in f["Ability Scores"].split(",")]==o["abilities"],"abilities")
    require(f["Feat"].startswith(o["feat"]+" (see"),"feat")
    require(f["Skill Proficiencies"]==" and ".join(o["skills"]),"skills")
    require(letters(o["tool"]) in letters(f["Tool Proficiency"]),"tool")
    require(all(letters(x) in letters(f["Equipment"]) for x in o["equipment"]),"equipment")
    return 5
def audit(catalog,output):
    require(sha(Path(catalog).read_bytes())==PIN,"catalog pin")
    cat=read_catalog(catalog);files=read_output(output)
    us={u["id"]:u for u in map(read_json,cat["units.jsonl"].splitlines())}
    pages={p["page"]:p for p in map(read_json,cat["page-lines.jsonl"].splitlines())}
    records=list(map(read_json,files["records.jsonl"].splitlines()));rest=list(map(read_json,files["remainder.jsonl"].splitlines()))
    ids=[r["id"] for r in records+rest]
    require(len(ids)==len(set(ids))==len(us) and set(ids)==set(us),"partition")
    cp=read_json(files["checkpoint.json"])
    require(cp["format"]=="srd-category-candidate/0.1" and cp["sourceSha256"]==SOURCE["sha256"] and cp["catalogZipSha256"]==PIN and cp["attribution"]==SOURCE["attribution"],"source")
    require(cp["homologated"] is False and cp["importAllowed"] is False,"gate")
    counts=collections.Counter();field_count=0;deps=0;pending=collections.Counter()
    for r in records:
        u=us[r["id"]];counts[r["category"]]+=1
        require(r["status"]=="candidate" and r["importAllowed"] is False and r["pending"],"record gate")
        require(r["sourceUnitSha256"]==sha(canon(u)) and r["page"]==u["page"] and r["rawTitle"]==u["title"] and r["module"]==u["module"],"identity")
        expected=next((a["reviewedTitle"] for a in ALIAS["aliases"] if a["sourceId"]==u["id"] and a["sourceUnitSha256"]==r["sourceUnitSha256"]),u["title"])
        require(r["title"]==expected,"alias")
        require((r["category"],u["type"]) in (("background","heading-unit"),("spell","spell-header"),("creature","creature-header")),"category")
        for k,f in r["fields"].items():
            loc=f["lineIndices"];require(loc and len(loc)==len(set(loc)) and set(loc)<=set(u["lineIndices"]),"locator")
            t=" ".join(pages[u["page"]]["lines"][i]["text"] for i in loc)
            v=f["value"]
            # Compare raw labels and scalar values to cited lines; structured semantics remain pending.
            if k in ("ac","hp","pb","str","dex","con","int","wis","cha"):
                require(type(v) is int and re.search(r"(?<!\d)"+str(v)+r"(?!\d)",t) is not None,"numeric source")
            if k in ("Casting Time","Range","Components","Duration"):
                require(t.startswith(k+":") and t.split(":",1)[1].strip()==v,"spell label")
            if k in ("typeAlignment","effectFragment"):require(v==t,"text fragment")
            if k=="hitDice":
                m=re.search(r"\((\d+)d(\d+)(?:\s*([+\-−])\s*(\d+))?\)",t)
                require(m and v=={"count":int(m[1]),"sides":int(m[2]),"offset":int(m[4] or 0)*(-1 if m[3] in ("-","−") else 1)},"hit dice source")
            field_count+=1
        for d in r["dependencies"]:
            require(set(d["sourceLines"])<=set(u["lineIndices"]),"dependency source")
            if d["type"]=="grants-origin-feat":
                require(len(d["candidateIds"])==1 and us[d["candidateIds"][0]]["title"]==d["targetTitle"] and us[d["candidateIds"][0]]["page"] in (87,88),"feat target")
            else:require(d["status"]=="pending","dependency promotion")
            deps+=1
        pending.update(r["pending"])
    require(dict(counts)==cp["counts"] and len(rest)==cp["remaining"],"counts")
    def find(o,category):
        matches=[r for r in records if r["category"]==category and r["title"]==o["title"] and r["page"]==o.get("page",83)]
        require(len(matches)==1,"oracle identity")
        return matches[0]
    require(O["sourceSha256"]==SOURCE["sha256"],"oracle pin")
    background_checks=sum(review_bg(find(o,"background"),o) for o in O["backgrounds"])
    samples=0;mechanical=[]
    for category,entries in (("spell",O["spells"]),("creature",O["creatures"])):
        for o in entries:
            r=find(o,category)
            for k,v in o["fields"].items():
                require(k in r["fields"] and r["fields"][k]["value"]==v,f"oracle difference {o['title']}:{k}")
                samples+=1
            if category=="creature":
                f={k:v["value"] for k,v in r["fields"].items()}
                # Independent published HP numbers versus floor(mean dice) for these two reviewed creatures.
                d=f["hitDice"];actual=(d["count"]*(d["sides"]+1))//2+d["offset"]
                require(actual==o["fields"]["hp"],"HP mean")
                mechanical.append({"title":r["title"],"case":"hp-mean","actual":actual,"expected":o["fields"]["hp"]})
    result={"categoryZipSha256":sha(Path(output).read_bytes()),"counts":dict(counts),"remaining":len(rest),"fields":field_count,"dependencies":deps,"pending":dict(pending),"backgroundGroupsReviewed":background_checks,"sampleFieldsReviewed":samples,"mechanicalCases":mechanical,"homologated":False,"importAllowed":False}
    print(json.dumps(result,sort_keys=True));return result
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("catalog");p.add_argument("output");a=p.parse_args();audit(a.catalog,a.output)
