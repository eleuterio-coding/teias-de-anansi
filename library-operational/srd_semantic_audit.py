"""Independent audit of semantic candidates against pinned input and manual visual samples."""
import argparse,collections,json,re,unicodedata,zipfile,math
from pathlib import Path
from fractions import Fraction
from srd_candidate import SOURCE
from srd_crosscheck import read_json,sha
from srd_catalog_audit import read_catalog
from srd_module_audit import require
ROOT=Path(__file__).resolve().parent
ORACLE=json.loads((ROOT/"srd-semantic-oracle.json").read_text())
PIN=json.loads((ROOT/"srd-module-checkpoint.json").read_text())["results"]["catalog"]["catalogZipSha256"]
def canon(v):return json.dumps(v,ensure_ascii=True,sort_keys=True,separators=(",",":"),allow_nan=False).encode("ascii")
def key(t):return " ".join(unicodedata.normalize("NFKC",t).casefold().split()).rstrip(".")
def evaluate(ast,rolls):
    require(set(ast)=={"op","count","sides","offset"} and ast["op"]=="sum-dice","AST op")
    n,s,k=(ast[x] for x in ("count","sides","offset"))
    require(all(type(v) is int for v in (n,s,k)) and 1<=n<=999 and 1<=s<=999 and abs(k)<=99999,"AST domain")
    require(isinstance(rolls,list) and len(rolls)==n and all(type(v) is int and 1<=v<=s for v in rolls),"dice domain")
    return sum(rolls)+k
def unpack(path):
    names={"records.jsonl","identity-collisions.json","checkpoint.json","sha256.json"}
    require(Path(path).stat().st_size<50*1024*1024,"oversize")
    with zipfile.ZipFile(path) as z:
        require(len(z.infolist())==4 and set(z.namelist())==names,"ZIP entries")
        require(all(i.compress_type==zipfile.ZIP_STORED and not i.flag_bits&1 for i in z.infolist()),"ZIP mode")
        files={n:z.read(n) for n in names}
    require(read_json(files.pop("sha256.json"))=={k:sha(v) for k,v in files.items()},"manifest")
    return files
def parse_literal(text):
    # Independent parser: split token and offset rather than producer captures.
    t="".join(text.replace("−","-").lower().split())
    n,tail=t.split("d",1)
    parts=re.split(r"(?=[+-])",tail,maxsplit=1)
    return int(n),int(parts[0]),int(parts[1]) if len(parts)>1 else 0
def audit(catpath,sem):
    require(sha(Path(catpath).read_bytes())==PIN,"catalog pin")
    cat=read_catalog(catpath);files=unpack(sem)
    units=[read_json(l) for l in cat["units.jsonl"].splitlines()]
    pages={r["page"]:r for r in map(read_json,cat["page-lines.jsonl"].splitlines())}
    rows=[read_json(l) for l in files["records.jsonl"].splitlines()]
    cp=read_json(files["checkpoint.json"])
    require(cp["format"]=="srd-semantic-candidates/0.1" and cp["sourceSha256"]==SOURCE["sha256"] and cp["catalogZipSha256"]==PIN and cp["attribution"]==SOURCE["attribution"],"checkpoint provenance")
    require(cp["homologated"] is False and cp["importAllowed"] is False,"checkpoint gate")
    require([r["id"] for r in rows]==[u["id"] for u in units] and len(rows)==2846,"identity loss/order")
    titles=collections.defaultdict(set);groups=collections.defaultdict(set)
    for u in units:
        titles[key(u["title"])].add(u["id"]);groups[(u["module"],u["type"],key(u["title"]))].add(u["id"])
    collisions=read_json(files["identity-collisions.json"])
    expected={(m,t,k):v for (m,t,k),v in groups.items() if len(v)>1}
    require(len(collisions)==len(expected)==cp["identityCollisions"],"collision count")
    for g in collisions:
        require(g["status"]=="review-required" and set(g["candidateIds"])==expected.pop((g["module"],g["type"],g["normalizedTitle"])),"collision group")
    total=collections.Counter();statuses=collections.Counter();mechanics=0;unique_formula=set()
    for r,u in zip(rows,units):
        require(set(r)=={"id","module","page","type","title","normalizedTitle","sourceUnitSha256","fields","conditions","formulaComponents","references","status","importAllowed"},"row keys")
        require(all(r[k]==u[k] for k in ("id","module","page","type","title")) and r["normalizedTitle"]==key(u["title"]) and r["sourceUnitSha256"]==sha(canon(u)),"source unit")
        require(r["status"]=="candidate-unreviewed" and r["importAllowed"] is False,"row gate")
        def evidence(x):
            v=x["evidence"];i=v["line"]
            require(set(v)=={"line","start","end","text"} and type(i) is int and i in u["lineIndices"][1:],"locator")
            line=pages[u["page"]]["lines"][i]["text"];a,b=v["start"],v["end"]
            require(type(a) is int and type(b) is int and 0<=a<b<=len(line) and line[a:b]==v["text"],"evidence mismatch")
            return v["text"]
        for f in r["fields"]:
            t=evidence(f);k=f["key"];v=f["value"]
            if k=="spell-level":
                require(type(v) is int and (v==0 and "cantrip" in t.lower() or t.lower().startswith("level "+str(v)+" ")),"spell level")
            elif k=="spell-school":
                require(isinstance(v,str) and v.casefold() in t.casefold().split(),"school")
            elif k.endswith("-raw"):
                require(t.split(maxsplit=1)[1]==v and t.split()[0].lower()==k[:-4],"raw field")
            else:
                label,sep,value=t.partition(":")
                require(sep and label.lower().replace(" ","-")==k and value.strip()==v,"label field")
        for c in r["conditions"]:
            require(c["status"]=="context-pending" and evidence(c).lower()==c["marker"],"condition evidence")
        for f in r["formulaComponents"]:
            t=evidence(f);n,s,k=parse_literal(t);ast=f["ast"]
            require(f["status"]=="literal-component-only" and ast=={"op":"sum-dice","count":n,"sides":s,"offset":k},"literal AST")
            # Every occurrence tested with deterministic min/max and alternating faces.
            require(evaluate(ast,[1]*n)==n+k,"minimum")
            require(evaluate(ast,[s]*n)==n*s+k,"maximum")
            vals=[1 if i%2==0 else s for i in range(n)]
            require(evaluate(ast,vals)==((n+1)//2)+(n//2)*s+k,"mixed")
            mechanics+=3;unique_formula.add((n,s,k))
        for ref in r["references"]:
            t=evidence(ref);target=ref["targetText"]
            require(target in t,"reference evidence")
            ids=sorted(titles.get(key(target),set())-{r["id"]})
            status="unique-candidate" if len(ids)==1 else "ambiguous" if ids else "unresolved"
            require(ref["candidateIds"]==ids and ref["status"]==status,"reference resolution")
            statuses[status]+=1
        for k in ("fields","conditions","formulaComponents","references"):total[k]+=len(r[k])
    counts=[]
    for m in range(1,11):
        rs=[r for r in rows if r["module"]==f"M{m:02}"]
        counts.append({"module":f"M{m:02}","records":len(rs),**{k:sum(len(r[k]) for r in rs) for k in ("fields","conditions","formulaComponents","references")},"homologated":False})
    require(cp["counts"]==counts,"module counts")
    require(ORACLE["sourceSha256"]==SOURCE["sha256"],"oracle pin")
    matched=[];pending=[];divergent=[]
    for o in ORACLE["samples"]:
        found=[r for r in rows if r["page"]==o["page"] and r["type"]==o["type"] and key(r["title"])==key(o["title"])]
        for k,v in o["fields"].items():
            label=o["title"]+":"+k
            actual=[f["value"] for r in found for f in r["fields"] if f["key"]==k]
            if len(found)!=1 or not actual:pending.append(label)
            elif actual==[v]:matched.append(label)
            else:divergent.append({"label":label,"actual":actual,"expected":v})
        for a in o["dice"]:
            label=o["title"]+":dice:"+str(a)
            actual=[list(parse_literal(f["evidence"]["text"])) for r in found for f in r["formulaComponents"]]
            if len(found)==1 and a in actual:matched.append(label)
            else:pending.append(label)
    result={"semanticZipSha256":sha(Path(sem).read_bytes()),"records":len(rows),"identityCollisions":len(collisions),**dict(total),"referenceStatuses":dict(statuses),"mechanicalCases":mechanics,"uniqueDiceExpressions":len(unique_formula),"sampleMatched":len(matched),"samplePending":pending,"sampleDivergent":divergent,"counts":counts,"homologated":False,"importAllowed":False}
    print(json.dumps(result,sort_keys=True))
    require(not divergent,"sample divergence")
    return result
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("catalog");p.add_argument("semantic");a=p.parse_args();audit(a.catalog,a.semantic)
