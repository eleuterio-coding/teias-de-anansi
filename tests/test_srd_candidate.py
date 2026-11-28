import copy, hashlib, importlib.util, json, pathlib, tempfile, unittest
from jsonschema import ValidationError
p=pathlib.Path(__file__).resolve().parents[1]/"library-operational"/"srd_candidate.py"
spec=importlib.util.spec_from_file_location("candidate",p); c=importlib.util.module_from_spec(spec); spec.loader.exec_module(c)
class Candidate(unittest.TestCase):
    def setUp(self):
        self.bytes=b"%PDF-1.7\nsynthetic-not-a-real-pdf"
        self.source=copy.deepcopy(c.SOURCE); self.source["sha256"]=hashlib.sha256(self.bytes).hexdigest()
        s=self.source
        r={"id":"synthetic","category":"regras","language":"en","attribution":s["attribution"],"change":"structured-adaptation","fields":[{"key":"title","value":"Synthetic fixture","locator":{"section":"playing","first":5,"last":5,"anchor":"synthetic"}}],"dependencies":[]}
        self.pkg={"contract":"hub-srd-candidate/0.1","source":{k:s[k] for k in ("id","version","publication","system","edition","sha256","license")},"status":"candidate","importAllowed":False,"records":[r]}
        self.review={"sourceSha256":s["sha256"],"records":{"synthetic":c.digest_record(r)}}
    def assess(self): return c.assess(self.pkg,self.bytes,self.review,self.source)
    def reject(self,regex): 
        with self.assertRaisesRegex(ValueError,regex): self.assess()
    def test_positive_synthetic_only(self):
        self.assertEqual(self.assess(),{"records":1,"reviewDigestMatch":True,"homologated":False,"importAllowed":False})
    def test_no_pin(self):
        self.source["sha256"]=None; self.reject("source pin missing")
    def test_modified_pdf(self):
        self.bytes+=b"x"; self.reject("source mismatch")
    def test_forged_source_hash(self):
        self.pkg["source"]["sha256"]="a"*64; self.reject("source mismatch")
    def test_commercial_publication(self):
        self.pkg["source"]["publication"]="XPHB"
        with self.assertRaises(ValidationError): self.assess()
    def test_release_flag(self):
        self.pkg["importAllowed"]=True
        with self.assertRaises(ValidationError): self.assess()
    def test_missing_review(self):
        self.review={}; self.reject("independent review missing")
    def test_review_coverage(self):
        self.review["records"]={}; self.reject("review coverage mismatch")
    def test_mutated_field(self):
        self.pkg["records"][0]["fields"][0]["value"]="different"; self.reject("record differs")
    def test_extra_content(self):
        self.pkg["records"][0]["description"]="not reviewed"
        with self.assertRaises(ValidationError): self.assess()
    def test_locator_outside_section(self):
        self.pkg["records"][0]["fields"][0]["locator"]["last"]=19; self.reject("locator/category mismatch")
    def test_category_mismatch(self):
        self.pkg["records"][0]["category"]="criaturas"; self.reject("locator/category mismatch")
    def test_duplicate_record(self):
        self.pkg["records"]*=2; self.reject("duplicate record")
    def test_duplicate_field(self):
        self.pkg["records"][0]["fields"]*=2; self.reject("duplicate field")
    def test_dependency(self):
        self.pkg["records"][0]["dependencies"]=["absent"]; self.reject("dependency mismatch")
    def test_self_dependency(self):
        self.pkg["records"][0]["dependencies"]=["synthetic"]; self.reject("dependency mismatch")
    def test_attribution(self):
        self.pkg["records"][0]["attribution"]="MIT"
        with self.assertRaises(ValidationError): self.assess()
    def test_duplicate_json_key(self):
        with tempfile.TemporaryDirectory() as t:
            f=pathlib.Path(t)/"x.json"; f.write_text('{"id":1,"id":2}')
            with self.assertRaisesRegex(ValueError,"duplicate JSON key"): c.load_json(f)
    def test_review_not_embedded(self):
        self.pkg["review"]=self.review
        with self.assertRaises(ValidationError): self.assess()
    def test_inventory_contiguous(self):
        self.assertEqual([p for s in self.source["sections"] for p in range(s["first"],s["last"]+1)],list(range(1,365)))
