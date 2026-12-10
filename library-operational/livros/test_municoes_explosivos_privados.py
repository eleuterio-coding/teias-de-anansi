"""Testes exclusivos com fixtures artificiais."""
import unittest
from auditar_municoes_explosivos_privados import evidenciar_suprimento,resumo_suprimentos
CAT={'A|XPHB':'Ammunition','AF|XDMG':'Ammunition','EXP|XDMG':'Explosive'}

def amostra(livro='XPHB',categoria='baseitem',tipo='A|XPHB',path='data/items-base.json',**campos):
    return dict(id=path+'#/sintetico/0',path=path,pointer='/sintetico/0',partition='entidade_candidata',
                category=categoria,data={**dict(name='Teste Ficticio',source=livro,type=tipo,rarity='none'),**campos})

class TestSuprimentos(unittest.TestCase):
    def test_tres_tipos_confirmados_nao_promovidos(self):
        for c,cat,t,p,expected in [('XPHB','baseitem','A|XPHB','data/items-base.json','municao'),
                                  ('XDMG','baseitem','AF|XDMG','data/items-base.json','municao'),
                                  ('XDMG','item','EXP|XDMG','data/items.json','explosivo')]:
            with self.subTest(t=t):
                proof,reason=evidenciar_suprimento(c,amostra(c,cat,t,p),CAT)
                self.assertIsNone(reason);self.assertEqual(proof['natureza_documental'],expected)
                self.assertIsNone(proof['modulo_consultivo']);self.assertFalse(proof['importacao'])
    def test_sem_tipo_auxiliar_sem_evidencia(self):
        self.assertIsNone(evidenciar_suprimento('XPHB',amostra(),{})[0])
        self.assertIsNone(evidenciar_suprimento('XPHB',amostra(),{'A|XPHB':'Weapon'})[0])
    def test_fonte_localizador_raridade_falham_fechado(self):
        for campo,valor in [('id','outro'),('path','data/outro.json'),('pointer',''),('partition','outro')]:
            r=amostra();r[campo]=valor
            self.assertIsNone(evidenciar_suprimento('XPHB',r,CAT)[0])
        self.assertIsNone(evidenciar_suprimento('XGE',amostra(),CAT)[0])
        self.assertIsNone(evidenciar_suprimento('XPHB',amostra(rarity='rare'),CAT)[0])
    def test_resumo_agregado_e_bloqueado(self):
        r=resumo_suprimentos([('XPHB',amostra())],CAT,1)
        self.assertEqual(r['tipos_reconhecidos'],{'municao':1})
        self.assertFalse(r['publicacao']);self.assertEqual(r['novos_modulos'],0)
        self.assertNotIn('Teste Ficticio',str(r))
    def test_repeticao_ou_contagem_divergente_bloqueia(self):
        with self.assertRaises(ValueError):resumo_suprimentos([('XPHB',amostra())]*2,CAT)
        with self.assertRaises(ValueError):resumo_suprimentos([('XPHB',amostra())],CAT,165)

if __name__=='__main__':unittest.main()
