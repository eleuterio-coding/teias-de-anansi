"""Independent review of the narrow background choice contract and actual category export."""
import json,itertools,hashlib,zipfile,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent
P=json.loads((ROOT/"srd-background-choice.json").read_text())
def digest(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def run(export,catalog,producer):
    if digest(export)!=P["categoryZipSha256"] or digest(catalog)!=P["catalogZipSha256"]:raise ValueError("input pin")
    with zipfile.ZipFile(export) as z:records={r["id"]:r for r in map(json.loads,z.read("records.jsonl").splitlines())}
    with zipfile.ZipFile(catalog) as z:
        units={r["id"]:r for r in map(json.loads,z.read("units.jsonl").splitlines())}
        pages={r["page"]:r for r in map(json.loads,z.read("page-lines.jsonl").splitlines())}
    u=units[P["rule"]["unit"]];t=" ".join(pages[83]["lines"][i]["text"] for i in u["lineIndices"])
    if not all(x in t for x in ("Increase one by 2 and another one by 1","increase all three by 1","raise a score above 20")):raise ValueError("source rule")
    sys.path.insert(0,str(Path(producer).resolve()))
    from background_choice import apply
    abilities=["Strength","Dexterity","Constitution","Intelligence","Wisdom","Charisma"]
    cases=0;deps=0
    for bg in P["backgrounds"]:
        r=records[bg["id"]];f=r["fields"]
        if r["title"]!=bg["title"] or f["Ability Scores"]["value"].split(", ")!=bg["eligible"]:raise ValueError("identity")
        d=r["dependencies"][0];target=units[bg["featId"]]
        if d["candidateIds"]!=[bg["featId"]] or target["title"]!=d["targetTitle"] or not f["Feat"]["value"].startswith(target["title"]+(" ("+bg["featOption"]+")" if bg["featOption"] else "")+" (see"):raise ValueError("feat relation")
        deps+=1
        # Enumerate independent oracle from source: ordered choices of two distinct eligible stats, or all three +1.
        choices=[{k:(2 if k==a else 1 if k==b else 0) for k in bg["eligible"]} for a in bg["eligible"] for b in bg["eligible"] if a!=b]+[dict.fromkeys(bg["eligible"],1)]
        for inc in choices:
            scores=dict.fromkeys(abilities,10);expected={k:10+inc.get(k,0) for k in abilities}
            if apply(bg["id"],scores,inc)!=expected:raise ValueError("choice divergence")
            cases+=1
        cap=dict.fromkeys(abilities,19);inc=dict.fromkeys(bg["eligible"],1)
        if apply(bg["id"],cap,inc)!={k:19+int(k in bg["eligible"]) for k in abilities}:raise ValueError("cap boundary")
        cases+=1
        bad=[(dict.fromkeys(abilities,20),inc),(dict.fromkeys(abilities,10),dict.fromkeys(bg["eligible"],2)),(dict.fromkeys(abilities,10),{**inc,"unknown":0}),(dict.fromkeys(abilities,10),{**inc,bg["eligible"][0]:True})]
        for scores,d in bad:
            try:apply(bg["id"],scores,d)
            except ValueError:cases+=1
            else:raise ValueError("invalid choice accepted")
    result={"mechanicalCases":cases,"featIdentitiesReviewed":deps,"backgrounds":4,"scope":"ability increases only; feat identities only","importAllowed":False,"homologated":False}
    print(json.dumps(result,sort_keys=True));return result
if __name__=="__main__":run(*sys.argv[1:])
