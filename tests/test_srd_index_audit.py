import pathlib,sys,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"library-operational"))
import srd_index_audit as a
class Index(unittest.TestCase):
    def test_columns(self):self.assertEqual(a.parse_index(" Aboleth......258    Wolf........364\nAnimals.......344"),[("Aboleth",258),("Wolf",364)])
    def test_ambiguous(self):
        u=lambda id,p:{"id":id,"type":"creature-header","title":"Wolf","page":p}
        r=a.compare([("Wolf",364)],[u("a",364),u("b",364),u("c",363)])
        self.assertEqual(len(r["ambiguous"]),1);self.assertEqual(len(r["extraCandidateGroups"]),1);self.assertEqual(r["exactUnique"],0)
    def test_missing(self):self.assertEqual(len(a.compare([("Wolf",364)],[])["missing"]),1)
    def test_duplicate_index(self):
        with self.assertRaises(ValueError):a.parse_index("Wolf......364\nWolf......364")
