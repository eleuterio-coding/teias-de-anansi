"""Testes sintéticos locais. Nenhum livro, texto protegido ou URL externa."""
import json
import tempfile
import unittest
from pathlib import Path

from previa_consultiva_privada import (CODES, REQUIRED_BLOCKS, projetar_registro,
                                      validar_escopo, validar_destinos_privados, executar)


class ProjecaoConsultivaTest(unittest.TestCase):
    @staticmethod
    def registro(category="spell", name="Exemplo sintético"):
        return {"id": "data/teste.json#/spell/0", "path": "data/teste.json",
                "pointer": "/spell/0", "category": category,
                "data": {"name": name, "page": 12, "source": "FICT"},
                "partition": "entidade_candidata", "selection": "fonte-explicita"}

    def test_nove_blocos_bloqueados_e_sem_fonte_inventada(self):
        a, issue = projetar_registro("XPHB", self.registro())
        self.assertIsNone(issue)
        i = a["item_candidato"]
        self.assertEqual(tuple(i), REQUIRED_BLOCKS)
        self.assertEqual(i["identidade"]["modulo"], "m17")
        self.assertIsNone(i["identidade"]["id"])
        self.assertIsNone(i["compatibilidade"]["edicao"])
        self.assertIsNone(i["fonte"]["localizadores"][0]["pagina_pdf"])
        self.assertEqual(a["rastreio_historico"]["pagina_reportada"], 12)
        self.assertFalse(a["valido_contrato_oficial"])
        self.assertTrue(a["bloquear_importacao"])
        self.assertTrue(i["controle"]["revisao_manual"])
        self.assertEqual(i["conteudo"]["texto_integral"], None)
        self.assertEqual(projetar_registro("XPHB", self.registro())[0], a)

    def test_categoria_ambigua_nao_e_forcada(self):
        self.assertEqual(projetar_registro("XPHB", self.registro("item")),
                         (None, "categoria_sem_modulo_inequivoco"))
        self.assertEqual(projetar_registro("XPHB", self.registro("facility")),
                         (None, "bastiao_escopo_incompativel"))

    def test_bastiao_xdmg_com_escopo_confirmado(self):
        r = self.registro("facility")
        r.update(path="data/bastions.json", pointer="/facility/0",
                 id="data/bastions.json#/facility/0")
        r["data"]["source"] = "XDMG"
        projected, issue = projetar_registro("XDMG", r)
        self.assertIsNone(issue)
        self.assertEqual(projected["item_candidato"]["identidade"]["modulo"], "m25")
        self.assertTrue(projected["bloquear_importacao"])
        r["data"]["source"] = "ANOTHER"
        self.assertEqual(projetar_registro("XDMG", r)[1], "bastiao_escopo_incompativel")

    def test_nome_ausente_ou_estrutura_adulterada(self):
        self.assertEqual(projetar_registro("XPHB", self.registro(name=""))[1], "nome_ausente")
        bad = self.registro()
        bad["pointer"] = "/spell/1"
        self.assertEqual(projetar_registro("XPHB", bad)[1], "localizador_historico_inconsistente")
        bad = self.registro()
        bad["partition"] = "auxiliar"
        with self.assertRaises(ValueError):
            projetar_registro("XPHB", bad)

    def test_nao_inferir_pagina_pdf_ou_origem(self):
        r = self.registro()
        r["data"]["page"] = "12"
        r["data"].pop("source")
        x, _ = projetar_registro("XPHB", r)
        self.assertIsNone(x["rastreio_historico"]["pagina_reportada"])
        self.assertIsNone(x["rastreio_historico"]["fonte_tag_legada"])
        self.assertIsNone(x["item_candidato"]["fonte"]["publicacao_id"])

    def test_politica_com_importacao_liberada_bloqueia_projecao(self):
        with tempfile.TemporaryDirectory() as p:
            root = Path(p)
            policy = {"ownerDocumentaryAcceptance": {"accepted": True, "codes": list(CODES)},
                      "importAllowed": True, "allowPublicBookPayload": False,
                      "productionAdapter": False, "approvedSources": [],
                      "privateCandidateReuse": {"authorized": True,
                                                "allowImport": False, "allowMechanicalExecution": False}}
            (root/"policy.json").write_text(json.dumps(policy))
            for f in ("manifesto.json", "preflight.json", "taxonomia.json"):
                (root/f).write_text("{}")
            with self.assertRaisesRegex(ValueError, "Politica"):
                validar_escopo(root/"manifesto.json", root/"preflight.json",
                              root/"policy.json", root/"taxonomia.json")

    def test_impede_escrita_publica(self):
        # Sem publicar dados: a interface de execução exige destinos fora do repositorio.
        with self.assertRaisesRegex(ValueError, "privada"):
            validar_destinos_privados("/tmp/nao_publicar.jsonl", "/mnt/data/teste-resumo.json")
        with self.assertRaisesRegex(ValueError, "privada"):
            validar_destinos_privados("/mnt/data/../../tmp/nao_publicar.jsonl", "/mnt/data/teste-resumo.json")
        with self.assertRaisesRegex(ValueError, "duplicado"):
            validar_destinos_privados("/mnt/data/teste-resumo.json", "/mnt/data/teste-resumo.json")


if __name__ == "__main__":
    unittest.main(verbosity=2)
