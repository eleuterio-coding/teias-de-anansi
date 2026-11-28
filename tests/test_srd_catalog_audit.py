import pathlib,sys,unittest,copy
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"library-operational"))
import srd_catalog_audit as a
class CatalogAudit(unittest.TestCase):
    def fixture(self):
        return [{"title":s["title"],"page":s["page"],"type":s["type"],"fields":{k:{"value":v} for k,v in s["fields"].items()}} for s in a.ORACLE["samples"]]
    def test_oracle(self):
        r=a.samples(self.fixture());self.assertEqual(r["matchedFields"],22);self.assertEqual(r["pending"],[]);self.assertEqual(r["divergent"],[])
    def test_missing_not_approved(self):
        r=a.samples([]);self.assertEqual(r["matchedFields"],0);self.assertEqual(len(r["pending"]),22)
    def test_divergence(self):
        f=self.fixture();f[0]["fields"]["range"]["value"]="60 feet";r=a.samples(f);self.assertEqual(len(r["divergent"]),1)
    def test_duplicate(self):
        f=self.fixture();f.append(copy.deepcopy(f[0]));r=a.samples(f);self.assertEqual(len(r["pending"]),3)
    def test_bbox(self):
        with self.assertRaises(ValueError):a.check_bbox([1,1,0,0])
