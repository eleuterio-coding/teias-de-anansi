import importlib.util,json,pathlib,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]/"library-operational"
spec=importlib.util.spec_from_file_location("ref_pilot",ROOT/"srd_reference.py"); ref=importlib.util.module_from_spec(spec);spec.loader.exec_module(ref)
source=json.loads((ROOT/"srd-source.json").read_text())
oracle=json.loads((ROOT/"srd-oracles.json").read_text())
class ReferencePilot(unittest.TestCase):
    def test_oracle_source_and_coverage(self):
        self.assertEqual(oracle["sourceSha256"],source["sha256"])
        self.assertEqual(oracle["sourceId"],source["id"])
        self.assertEqual(oracle["attribution"],source["attribution"])
        rows=oracle["cases"]
        self.assertEqual(len({r["id"] for r in rows}),len(rows))
        self.assertEqual(sorted(r["input"]["score"] for r in rows if r["mechanic"]=="ability_modifier"),list(range(1,31)))
        self.assertEqual(sorted(r["input"]["level"] for r in rows if r["mechanic"]=="proficiency_bonus"),list(range(1,21)))
    def test_reject_outside_pilot_scope(self):
        for fn,value in [(ref.ability_modifier,0),(ref.ability_modifier,31),(ref.ability_modifier,True),(ref.proficiency_bonus,0),(ref.proficiency_bonus,21),(ref.proficiency_bonus,1.5)]:
            with self.subTest(value=value),self.assertRaises(ValueError): fn(value)
def build_case(row):
    def run(self):
        result=ref.MECHANICS[row["mechanic"]](**row["input"])
        self.assertIs(type(result),int)
        self.assertEqual(result,row["expected"])
    return run
for row in oracle["cases"]:
    setattr(ReferencePilot,"test_"+row["id"].replace("-","_"),build_case(row))
