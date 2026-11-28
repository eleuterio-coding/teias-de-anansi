import pathlib,sys,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"library-operational"))
import srd_semantic_audit as a
class SemanticAudit(unittest.TestCase):
    def ast(self):return {"op":"sum-dice","count":2,"sides":6,"offset":-1}
    def test_exact(self):self.assertEqual(a.evaluate(self.ast(),[1,6]),6)
    def test_boolean(self):
        with self.assertRaises(ValueError):a.evaluate(self.ast(),[True,6])
    def test_missing_roll(self):
        with self.assertRaises(ValueError):a.evaluate(self.ast(),[1])
    def test_outside_face(self):
        with self.assertRaises(ValueError):a.evaluate(self.ast(),[1,7])
    def test_unsupported(self):
        with self.assertRaises(ValueError):a.evaluate({**self.ast(),"op":"eval"},[1,2])
    def test_negative_offset(self):self.assertEqual(a.parse_literal("2d6 − 1"),(2,6,-1))
    def test_oracle_fixed(self):self.assertEqual(a.ORACLE["sourceSha256"],a.SOURCE["sha256"])
