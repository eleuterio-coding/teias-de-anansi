import importlib.util
import pathlib
import tempfile
import unittest
import zipfile
import json
import hashlib
from jsonschema.exceptions import SchemaError

spec = importlib.util.spec_from_file_location("structure", pathlib.Path(__file__).with_name("hub-extractor-structure.py"))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def enc(v):
    return json.dumps(v).encode()

def sha(v):
    return hashlib.sha256(v).hexdigest()

SEALS = ['homologacao/selo.json','rc1/selo.json','rc2/selo.json','rc3/selo.json','rc4/selo.json','multissistemas/integridade.json']
GLOBAL = 'proveniencia/hashes-sha256.json'
SCHEMA = 'schemas/2.0.0-rc.1/identidade.schema.json'
IDS = 'rc1/identidades.jsonl'

def fixture():
    row = {'logicalId':'test-id','revisionId':'test-revision'}
    f = {'manifesto.json':enc({'version':'2.0.0','bloquear_importacao':True}),
         IDS:enc(row)+b'\n',
         'rc1/identidades-componentes.jsonl':b'',
         'rc3/identidades-componentes.jsonl':b'',
         'rc2/plano-migracao.json':enc({'status':'bloqueado','errors':[]}),
         'rc2/plano-sha256.json':enc({'planSha256':'test'}),
         'rc4/diagnostico.json':enc({'planStatus':'bloqueado','errors':[],'planSha256':'test','projection':False,'reversal':False,'official':False,'bloquear_importacao':True}),
         SCHEMA:enc({'type':'object','required':['logicalId','revisionId'],'properties':{'logicalId':{'type':'string'},'revisionId':{'type':'string'}}})}
    for directory,(version,mapping) in m.MAPPING.items():
        for stem,name in mapping.items():
            p=f'schemas/{version}/{name}.schema.json'
            f.setdefault(p,enc({'type':'object'}))
    for p in SEALS:
        f[p]=enc({'manifesto.json':sha(f['manifesto.json'])})
    return f

class Structural(unittest.TestCase):
    def audit(self,f,seal=True):
        if seal:
            f[GLOBAL]=enc({k:sha(v) for k,v in f.items() if k!=GLOBAL})
        with tempfile.TemporaryDirectory() as t:
            p=pathlib.Path(t)/'fixture.zip'
            with zipfile.ZipFile(p,'w',compression=zipfile.ZIP_STORED) as z:
                for k,v in f.items(): z.writestr(k,v)
            return m.audit(p)
    def test_valid(self):
        r=self.audit(fixture())
        self.assertEqual(r['structure'],'passed')
        self.assertEqual(r['seals'],6)
        self.assertEqual(r['engineReplay'],'not_executed')
    def test_global(self):
        f=fixture()
        f[GLOBAL]=enc({})
        with self.assertRaisesRegex(ValueError,'global seal'): self.audit(f,False)
    def test_layer(self):
        f=fixture()
        f[SEALS[0]]=enc({'manifesto.json':'bad'})
        with self.assertRaisesRegex(ValueError,'bad seal'): self.audit(f)
    def test_schema_instance(self):
        f=fixture()
        f[IDS]=enc({'logicalId':42,'revisionId':'x'})
        with self.assertRaisesRegex(ValueError,'identidades'): self.audit(f)
    def test_schema_definition(self):
        f=fixture()
        f[SCHEMA]=enc({'type':'invalid'})
        with self.assertRaises(SchemaError): self.audit(f)
    def test_missing_layer(self):
        f=fixture()
        del f[SEALS[-1]]
        with self.assertRaises(KeyError): self.audit(f)
    def test_duplicate_identity(self):
        f=fixture()
        f[IDS]*=2
        with self.assertRaisesRegex(ValueError,'duplicate logicalId'): self.audit(f)
    def test_unblocked(self):
        f=fixture()
        f['manifesto.json']=enc({'version':'2.0.0','bloquear_importacao':False})
        with self.assertRaisesRegex(ValueError,'official import not blocked'): self.audit(f)
    def test_unsafe_path(self):
        f=fixture()
        f['../bad']=b'x'
        with self.assertRaisesRegex(ValueError,'unsafe ZIP path'): self.audit(f)
    def test_missing_schema(self):
        f=fixture()
        del f[SCHEMA]
        with self.assertRaises(KeyError): self.audit(f)

if __name__=='__main__': unittest.main(verbosity=2)
