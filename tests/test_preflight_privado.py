import hashlib
import json
import importlib.util
import tempfile
import unittest
import zipfile
from pathlib import Path

spec = importlib.util.spec_from_file_location("preflight", Path(__file__).resolve().parents[1] / "library-operational/livros/preflight_privado.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class PreflightPrivado(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "fixture.zip"

    def fixture(self, entries):
        with zipfile.ZipFile(self.path, "w", compression=zipfile.ZIP_STORED) as z:
            for name, data in entries:
                z.writestr(name, data)

    def test_six_codes_and_digest_no_admission(self):
        self.fixture([("fixture.txt", b"synthetic-marker-no-rules")])
        sha = hashlib.sha256(self.path.read_bytes()).hexdigest()
        for code in ("XPHB", "XDMG", "XMM", "XGE", "TCE", "MTF"):
            with self.subTest(code=code):
                r = m.preflight(code, self.path, sha)
                self.assertEqual(r["sha256"], sha)
                self.assertEqual(r["arquivos_zip"], 1)
                self.assertTrue(r["digest_esperado_conferido"])
                self.assertFalse(r["admitido"])
                self.assertFalse(r["homologado"])
                self.assertTrue(r["bloquear_importacao"])
                self.assertNotIn("fixture.txt", str(r))
                self.assertNotIn("synthetic-marker", str(r))
        self.assertFalse(m.preflight("XPHB", self.path)["digest_esperado_conferido"])
        with self.assertRaises(ValueError):
            m.preflight("XPHB", self.path, "0" * 64)
        with self.assertRaises(ValueError):
            m.preflight("OUTRO", self.path)

    def test_traversal_and_aliases(self):
        for names in (["../escape"], ["/abs"], ["C:/path"], ["a\\b"], ["A", "a"]):
            with self.subTest(names=names):
                self.fixture([(n, b"x") for n in names])
                with self.assertRaises(ValueError):
                    m.preflight("XMM", self.path)
        self.assertEqual(list(Path(self.tmp.name).iterdir()), [self.path])

    def test_bad_crc(self):
        self.fixture([("file", b"unique-fixture-bytes")])
        self.path.write_bytes(self.path.read_bytes().replace(b"unique-fixture-bytes", b"unique-fixture-byteX"))
        with self.assertRaises(ValueError):
            m.preflight("TCE", self.path)

    def test_invalid_or_empty(self):
        self.path.write_bytes(b"not a zip")
        with self.assertRaises(ValueError):
            m.preflight("XDMG", self.path)
        self.fixture([])
        with self.assertRaises(ValueError):
            m.preflight("XDMG", self.path)

    def test_symlink_and_limits(self):
        info = zipfile.ZipInfo("link")
        info.create_system = 3
        info.external_attr = 0o120777 << 16
        self.fixture([(info, b"target")])
        with self.assertRaises(ValueError):
            m.preflight("MTF", self.path)
        self.fixture([("file", b"x"*10)])
        previous = m.MAX_MEMBER
        try:
            m.MAX_MEMBER = 8
            with self.assertRaises(ValueError):
                m.preflight("MTF", self.path)
        finally:
            m.MAX_MEMBER = previous

    def test_lote_privado_parcial_e_completo(self):
        records = []
        manifest = Path(self.tmp.name) / "manifest.json"
        for code in ("XPHB", "XDMG", "XMM", "XGE", "TCE", "MTF"):
            self.path = Path(self.tmp.name) / (code + ".zip")
            self.fixture([("fixture.txt", code.encode())])
            records.append({"codigo": code, "arquivo": str(self.path),
                            "sha256": hashlib.sha256(self.path.read_bytes()).hexdigest()})
        for entries in (records[:1], records):
            manifest.write_text(json.dumps({"formato": "hub-triagem-privada/1.0", "arquivos": entries}))
            result = m.preflight_lote(manifest)
            self.assertEqual(len(result["resultados"]), len(entries))
            self.assertEqual(len(result["codigos_nao_apresentados"]), 6 - len(entries))
            self.assertEqual(result["admitidos"], 0)
            self.assertFalse(result["homologado"])
            self.assertTrue(result["bloquear_importacao"])
            self.assertNotIn(str(self.tmp.name), str(result))
            self.assertNotIn("fixture.txt", str(result))

    def test_lote_recusa_duplicidade_divergencia_e_manifesto_invalido(self):
        self.fixture([("fixture.txt", b"synthetic")])
        manifest = Path(self.tmp.name) / "manifest.json"
        a = {"codigo": "XPHB", "arquivo": str(self.path),
             "sha256": hashlib.sha256(self.path.read_bytes()).hexdigest()}
        for entries in ([], [a, a], [a, {**a, "codigo": "XMM"}],
                        [{**a, "sha256": "0" * 64}],
                        [{**a, "arquivo": "fixture.zip"}],
                        [{**a, "codigo": "OTHER"}], [{**a, "extra": True}]):
            with self.subTest(entries=entries):
                manifest.write_text(json.dumps({"formato": "hub-triagem-privada/1.0", "arquivos": entries}))
                with self.assertRaises(ValueError):
                    m.preflight_lote(manifest)
        manifest.write_text('{"formato":"a","formato":"b","arquivos":[]}')
        with self.assertRaises(ValueError):
            m.preflight_lote(manifest)

if __name__ == "__main__":
    unittest.main()
