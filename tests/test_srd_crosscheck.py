import copy, hashlib, json, pathlib, sys, tempfile, unittest, zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1]/"library-operational";sys.path.insert(0,str(ROOT))
import srd_crosscheck as c
class Crosscheck(unittest.TestCase):
    def test_review_has_70_values(self):
        records=c.expected_records()
        self.assertEqual(len(records),2)
        self.assertEqual(sum(len(r["fields"])-1 for r in records),70)
    def test_json_duplicate_rejected(self):
        with self.assertRaisesRegex(ValueError,"duplicate JSON"):c.read_json(b'{"x":1,"x":2}')
    def test_zip_manifest_integrity(self):
        with tempfile.TemporaryDirectory() as t:
            f=pathlib.Path(t)/"x.zip"
            with zipfile.ZipFile(f,"w") as z:
                for name in c.NAMES:z.writestr(name,b"{}")
            with self.assertRaisesRegex(ValueError,"manifest hash mismatch"):c.read_zip(f)
    def test_zip_extra_file(self):
        with tempfile.TemporaryDirectory() as t:
            f=pathlib.Path(t)/"x.zip"
            with zipfile.ZipFile(f,"w") as z:
                for name in c.NAMES|{"extra.txt"}:z.writestr(name,b"{}")
            with self.assertRaisesRegex(ValueError,"unexpected or duplicate"):c.read_zip(f)
    def test_zip_compressed_rejected(self):
        with tempfile.TemporaryDirectory() as t:
            f=pathlib.Path(t)/"x.zip"
            with zipfile.ZipFile(f,"w",compression=zipfile.ZIP_DEFLATED) as z:
                for name in c.NAMES:z.writestr(name,b"{}")
            with self.assertRaisesRegex(ValueError,"unsupported ZIP"):c.read_zip(f)
    def test_source_tamper(self):
        with tempfile.TemporaryDirectory() as t:
            f=pathlib.Path(t)/"x.pdf";f.write_bytes(b"%PDF-fake")
            with self.assertRaisesRegex(ValueError,"official PDF mismatch"):c.verify("absent.zip",f)
