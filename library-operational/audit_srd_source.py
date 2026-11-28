"""Fetch/check official PDF separately from any Extractor package. Logs metadata only."""
import hashlib,json,pathlib,subprocess,sys,re
source=json.loads((pathlib.Path(__file__).parent/"srd-source.json").read_text())
pdf=pathlib.Path(sys.argv[1])
b=pdf.read_bytes()
if not b.startswith(b"%PDF-") or len(b)>30*1024*1024: raise SystemExit("invalid PDF")
sha=hashlib.sha256(b).hexdigest()
if source["sha256"] is not None and sha!=source["sha256"]: raise SystemExit("pinned PDF mismatch")
info=subprocess.check_output(["pdfinfo",str(pdf)],text=True)
pages=int(re.search(r"^Pages:\s+(\d+)",info,re.M).group(1))
if pages!=source["pages"]: raise SystemExit("page count mismatch")
def page(n):
    return " ".join(subprocess.check_output(["pdftotext","-f",str(n),"-l",str(n),"-layout",str(pdf),"-"],text=True).split())
legal=page(1).replace("legal- code","legalcode").replace("legal- code.","legalcode.")
for fragment in ["System Reference Document 5.2.1","Wizards of the Coast LLC","Creative Commons Attribution 4.0 International License","www.dndbeyond.com/srd"]:
    if fragment not in legal: raise SystemExit("legal marker missing: "+fragment)
for s in source["sections"]:
    if s["heading"].casefold() not in page(s["first"]).casefold(): raise SystemExit("section marker missing: "+s["id"])
print(json.dumps({"source":source["id"],"sha256":sha,"bytes":len(b),"pages":pages,"sectionAnchors":len(source["sections"]),"legalMarkers":4,"pinned":source["sha256"] is not None,"importAllowed":False},sort_keys=True))
