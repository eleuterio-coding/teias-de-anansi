import pathlib,sys,unittest,copy
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"library-operational"))
import srd_module_audit as a
class Audit(unittest.TestCase):
    def fixture(self):
        return [{**r,"pending":[],"state":"partial-candidate","importAllowed":False} for r in copy.deepcopy(a.ORACLE["records"])]
    def test_fixture_fields(self):
        f,p,n=a.review_records(self.fixture());self.assertEqual(n,32);self.assertFalse(p)
    def test_mechanics_fixture(self):
        f,p,n=a.review_records(self.fixture());cases,missing=a.mechanical_cases(f);self.assertEqual(len(cases),15);self.assertFalse(missing)
    def test_wrong_value(self):
        rows=self.fixture();rows[0]["fields"]["easy"]=11
        with self.assertRaisesRegex(ValueError,"field divergence"):a.review_records(rows)
    def test_missing_without_pending(self):
        rows=self.fixture();del rows[0]["fields"]["easy"]
        with self.assertRaisesRegex(ValueError,"field coverage"):a.review_records(rows)
    def test_pending_not_executed(self):
        rows=self.fixture();del rows[0]["fields"]["easy"];rows[0]["pending"]=[{"field":"easy","reason":"missing"}]
        f,p,n=a.review_records(rows);cases,missing=a.mechanical_cases(f);self.assertEqual(len(cases),11);self.assertEqual(missing,["typical-difficulty-classes"])
    def test_gate(self):
        rows=self.fixture();rows[0]["importAllowed"]=True
        with self.assertRaisesRegex(ValueError,"record gate"):a.review_records(rows)
    def test_module_ranges(self):
        self.assertEqual(a.module_for(5),"M01");self.assertEqual(a.module_for(364),"M10")
        with self.assertRaises(ValueError):a.module_for(4)
