import pathlib,sys,unittest
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"library-operational"))
import srd_category_audit as a
class CategoryReview(unittest.TestCase):
    def test_oracle_pin(self):self.assertEqual(a.O["sourceSha256"],a.SOURCE["sha256"])
    def test_oracle_background_count(self):self.assertEqual(len(a.O["backgrounds"]),4)
    def test_normalize_joined_words(self):self.assertEqual(a.letters("Gaming Set"),a.letters("GamingSet"))
    def test_empty_bg_rejected(self):
        with self.assertRaises(ValueError):a.review_bg({"fields":{}},a.O["backgrounds"][0])
