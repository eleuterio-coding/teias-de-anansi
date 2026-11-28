"""Independent verifier and narrowly scoped reference calculations from actual extracted rows."""
import argparse,collections,hashlib,json,re,zipfile
from pathlib import Path
from srd_candidate import SOURCE
from srd_crosscheck import read_json,sha
from srd_catalog_audit import read_catalog
from srd_module_audit import require
ROOT=Path(__file__).resolve().parent
O=json.loads((ROOT/"srd-priority-oracle.json").read_text())
PIN="0919151c82b14fe3aaa10fcbb1bc536ed945c61d2afcd99918533e13f881ed09"
def read_output(path):
    names={"records.jsonl","checkpoint.json","sha256.json"}
    require(Path(path).stat().st_size<50*1024*1024,"oversize")
    with zipfile.ZipFile(path) as z:
        require(len(z.infolist())==3 and set(z.namelist())==names,"ZIP names")
        require(all(i.compress_type==zipfile.ZIP_STORED for i in z.infolist()),"compression")
        files={n:z.read(n) for n in names}
    require(read_json(files.pop("sha256.json"))=={k:sha(v) for k,v in files.items()},"manifest")
    return files
def armor_ac(f,dex,strength,trained,shield_trained,wearing_shield):
    require(type(dex) is int and -5<=dex<=10 and type(strength) is int and 1<=strength<=30,"ability domain")
    require(all(type(b) is bool for b in (trained,shield_trained,wearing_shield)),"training booleans")
    m=re.fullmatch(r"(\d+)(?: \+ Dex modifier(?: \(max (\d+)\))?)?",f["ac"])
    require(m is not None,"base armor only")
    v=int(m[1])
    if "Dex" in f["ac"]:v+=min(dex,int(m[2])) if m[2] else dex
    threshold=int(f["strength"].split()[1]) if f["strength"]!="-" else 0
    return {"ac":v+(2 if wearing_shield and shield_trained else 0),"speedPenalty":10 if strength<threshold else 0,"stealthDisadvantage":f["stealth"]=="Disadvantage","strDexTestsDisadvantage":not trained,"canCast":trained}
def weapon_bonus(f,strmod,dexmod,pb,proficient,mode,ability):
    require(all(type(x) is int for x in (strmod,dexmod,pb)) and -5<=strmod<=10 and -5<=dexmod<=10 and 2<=pb<=6 and type(proficient) is bool,"input")
    melee="Melee" in f["group"];finesse="Finesse" in f["properties"];thrown="Thrown" in f["properties"]
    require(mode in ("melee","ranged") and ((mode=="melee" and melee) or (mode=="ranged" and (not melee or thrown))),"mode outside ordinary use")
    allowed={"str","dex"} if finesse else {"str"} if melee else {"dex"}
    require(ability in allowed,"ability")
    mod=strmod if ability=="str" else dexmod
    return {"attack":mod+(pb if proficient else 0),"damageModifier":mod}
def audit(catalog,output):
    require(sha(Path(catalog).read_bytes())==PIN,"catalog pin")
    cat=read_catalog(catalog);files=read_output(output)
    pages={p["page"]:p for p in map(read_json,cat["page-lines.jsonl"].splitlines())}
    rows=list(map(read_json,files["records.jsonl"].splitlines()));cp=read_json(files["checkpoint.json"])
    require(cp["sourceSha256"]==O["sourceSha256"]==SOURCE["sha256"] and cp["catalogZipSha256"]==PIN and cp["attribution"]==SOURCE["attribution"],"source")
    require(cp["format"]=="srd-priority-candidate/0.1" and cp["importAllowed"] is False and cp["homologated"] is False,"gate")
    require(len({r["id"] for r in rows})==len(rows),"ids")
    by=collections.defaultdict(dict)
    for r in rows:
        require(r["title"] not in by[r["category"]] and r["importAllowed"] is False and r["homologated"] is False and r["pending"],"record gate")
        by[r["category"]][r["title"]]=r
        ls=pages[r["page"]]["lines"]
        require(r["lineIndices"] and all(type(i) is int and 0<=i<len(ls) for i in r["lineIndices"]),"locator")
        for l in r["fields"].get("sourceLines",[]):
            require(pages[l["page"]]["lines"][l["line"]]["text"]==l["text"],"fragment source")
    require(dict(cp["counts"])=={k:len(v) for k,v in by.items()},"counts")
    table_checks=0
    for typ in ("weapon","armor","gear"):
        require(set(by[typ])=={r["title"] for r in O[typ]},"table identity "+typ)
        for expected in O[typ]:
            r=by[typ][expected["title"]];require(r["fields"]==expected["fields"],"table row "+r["title"])
            ls=[pages[r["page"]]["lines"][i]["text"] for i in r["lineIndices"]]
            require(ls[0]==r["title"],"table locator")
            table_checks+=1
    require(set(by["class"])=={o["title"] for o in O["classes"]},"classes")
    pb_checks=0;endpoint_checks=0;core_checks=0;links=0
    for o in O["classes"]:
        r=by["class"][o["title"]];f=r["fields"];c=f["core"]
        require(c["Primary Ability"]==o["primary"] and c["Hit Point Die"]=="D"+str(o["hitDie"])+" per "+o["title"]+" level" and c["Saving Throw Proficiencies"]==o["saves"],"core sample "+o["title"])
        core_checks+=3
        pr=f["progression"];require([x["level"] for x in pr]==list(range(1,21)),"progression levels")
        for x in pr:
            require(x["proficiency"]==2+(x["level"]-1)//4,"proficiency")
            l=[pages[f["progressionPage"]]["lines"][i]["text"] for i in x["lineIndices"]]
            require(l[0]==str(x["level"]) and l[1]=="+"+str(x["proficiency"]),"progression locator")
            require(collections.Counter(x["resources"].values())==collections.Counter(l[-len(x["resources"]):]),"resource multiset")
            pb_checks+=1
        # Compare order using source-column schema, not canonical JSON key ordering.
        keys={"Barbarian":["rages","rageDamage","weaponMastery"],"Bard":["bardicDie","cantrips","preparedSpells"],"Cleric":["channelDivinity","cantrips","preparedSpells"],"Druid":["wildShape","cantrips","preparedSpells"],"Fighter":["secondWind","weaponMastery"],"Monk":["martialArts","focusPoints","unarmoredMovement"],"Paladin":["channelDivinity","preparedSpells"],"Ranger":["favoredEnemy","preparedSpells"],"Rogue":["sneakAttack"],"Sorcerer":["sorceryPoints","cantrips","preparedSpells"],"Warlock":["eldritchInvocations","cantrips","preparedSpells","pactSlots","pactSlotLevel"],"Wizard":["cantrips","preparedSpells"]}[o["title"]]
        keys+=["slot"+str(i) for i in range(1,1+sum(k.startswith("slot") for k in pr[0]["resources"]))]
        for x,expected in ((pr[0],o["first"]),(pr[-1],o["last"])):
            require([x["resources"][k] for k in keys]==expected,"endpoint "+o["title"])
            endpoint_checks+=len(expected)
        require(by["subclass"][o["subclass"]]["fields"]["class"]==o["title"],"subclass relation")
        links+=1
    require(cp["progressionRows"]==pb_checks,"progression count")
    for title,size,speed in O["species"]:
        f=by["species"][title]["fields"]
        require(f["creatureType"]=="Humanoid" and f["speedFeet"]==speed and " or ".join(re.findall(r"\b(?:Medium|Small)\b",f["size"]))==size,"species "+title)
    require(set(by["species"])=={s[0] for s in O["species"]},"species identity")
    require(set(by["feat"])==set(O["feats"]) and set(by["mastery"])==set(O["masteries"]),"feat/mastery identity")
    for w in by["weapon"].values():
        require(w["fields"]["mastery"] in by["mastery"] and w["links"]==[{"type":"mastery","targetTitle":w["fields"]["mastery"]}],"mastery relation")
        links+=1
    # Fixed expected cases: source pp.89-92, not inferred from outputs.
    cases=0
    for name,st,dx,pb,prof,mode,attr,attack,damage in [
      ("Longbow",1,3,2,True,"ranged","dex",5,3),("Longbow",1,3,2,False,"ranged","dex",3,3),
      ("Handaxe",3,1,2,True,"ranged","str",5,3),("Dagger",1,4,3,True,"ranged","dex",7,4),
      ("Dagger",1,4,3,True,"melee","str",4,1),("Dart",3,1,2,True,"ranged","str",5,3),
      ("Greatsword",4,1,4,True,"melee","str",8,4),("Club",-1,3,2,False,"melee","str",-1,-1)]:
        require(weapon_bonus(by["weapon"][name]["fields"],st,dx,pb,prof,mode,attr)=={"attack":attack,"damageModifier":damage},"weapon case")
        cases+=1
    for name,dx,st,trained,shield_train,shield,ac,pen,stealth,disadv,cast in [
      ("Leather Armor",3,8,True,False,False,14,0,False,False,True),
      ("Studded Leather Armor",4,8,True,True,True,18,0,False,False,True),
      ("Half Plate Armor",4,8,True,True,True,19,0,True,False,True),
      ("Half Plate Armor",-2,8,True,False,True,13,0,True,False,True),
      ("Chain Mail",3,12,True,True,True,18,10,True,False,True),
      ("Chain Mail",3,13,True,True,True,18,0,True,False,True),
      ("Plate Armor",-3,15,False,False,True,18,0,True,True,False),
      ("Padded Armor",0,10,True,False,False,11,0,True,False,True)]:
        require(armor_ac(by["armor"][name]["fields"],dx,st,trained,shield_train,shield)=={"ac":ac,"speedPenalty":pen,"stealthDisadvantage":stealth,"strDexTestsDisadvantage":disadv,"canCast":cast},"armor case")
        cases+=1
    for fn in (lambda:weapon_bonus(by["weapon"]["Longbow"]["fields"],1,2,2,True,"ranged","str"),lambda:weapon_bonus(by["weapon"]["Club"]["fields"],1,2,2,True,"ranged","dex"),lambda:armor_ac(by["armor"]["Shield"]["fields"],1,10,True,True,True)):
        try:fn()
        except ValueError:cases+=1
        else:raise ValueError("invalid input accepted")
    result={"priorityZipSha256":sha(Path(output).read_bytes()),"counts":cp["counts"],"tableRowsReviewed":table_checks,"proficiencyRowsChecked":pb_checks,"coreFieldsSampled":core_checks,"progressionEndpointCellsReviewed":endpoint_checks,"speciesCoreReviewed":9,"featIdentitiesReviewed":17,"masteryIdentitiesReviewed":8,"relationsReviewed":links,"mechanicalCases":cases,"homologated":False,"importAllowed":False}
    print(json.dumps(result,sort_keys=True));return result
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("catalog");p.add_argument("output");a=p.parse_args();audit(a.catalog,a.output)
