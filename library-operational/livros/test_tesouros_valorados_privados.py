"""Provas sinteticas independentes do conteudo protegido."""
import copy
import unittest
from auditar_tesouros_valorados_privados import (verificar_tesouro_valorado, resumir_tesouros)

TYPES = {'$G|XDMG':'Treasure (Gemstone)', '$A|XDMG':'Treasure (Art Object)'}

def sample(t='$G|XDMG', **extras):
    return {'id':'data/items.json#/item/0', 'path':'data/items.json',
            'pointer':'/item/0', 'partition':'entidade_candidata',
            'category':'item', 'data':{'name':'Exemplo sintetico','source':'XDMG',
                  'type':t, 'rarity':'none','value':100,**extras}}

class AuditoriaTesourosTest(unittest.TestCase):
    def test_tipos_inequivocos_nao_promovidos(self):
        for tipo,natureza in (('$G|XDMG','gema'),('$A|XDMG','objeto_de_arte')):
            with self.subTest(tipo=tipo):
                proof,reason=verificar_tesouro_valorado('XDMG',sample(tipo),TYPES)
                self.assertIsNone(reason)
                self.assertEqual(proof['natureza_documental'],natureza)
                self.assertIsNone(proof['modulo_consultivo'])
                self.assertFalse(proof['importacao']);self.assertFalse(proof['publicacao'])
    def test_valor_nao_basta_para_promocao(self):
        for tipo in ('EXP|XDMG','$O|XDMG','A|XPHB'):
            self.assertIsNone(verificar_tesouro_valorado('XDMG',sample(tipo),TYPES)[0])
    def test_catalogo_de_tipo_explicito_e_obrigatorio(self):
        self.assertIsNone(verificar_tesouro_valorado('XDMG',sample(),None)[0])
        self.assertIsNone(verificar_tesouro_valorado('XDMG',sample(),{'$G|XDMG':'Trade Good'})[0])
    def test_valor_invalido_ou_ausente_recusado(self):
        for valor in (0,-1,None,True,'100',10.0):
            with self.subTest(valor=valor):
                self.assertEqual(verificar_tesouro_valorado('XDMG',sample(value=valor),TYPES)[1], 'valor_nao_comprovado')
    def test_identidade_raridade_ou_fonte_incoerente(self):
        for campo,valor in (('id','outro'),('path','data/outro.json'),('partition','outro'),('pointer',''),('category','object')):
            x=sample();x[campo]=valor
            self.assertIsNone(verificar_tesouro_valorado('XDMG',x,TYPES)[0])
        for key,val in (('source','XGE'),('rarity','rare'),('name','')):
            x=sample(**{key:val})
            self.assertIsNone(verificar_tesouro_valorado('XDMG',x,TYPES)[0])
    def test_resumo_nao_contem_payload_editorial(self):
        a=sample();b=sample('$A|XDMG');b['id']='data/items.json#/item/1';b['pointer']='/item/1'
        summary=resumir_tesouros([('XDMG',a),('XDMG',b)],TYPES,esperado_residuais=2)
        self.assertEqual(summary['tesouros_valorados_comprovados'],2)
        self.assertEqual(summary['por_natureza'],{'gema':1,'objeto_de_arte':1})
        self.assertEqual(summary['novas_classificacoes_modulares'],0)
        self.assertNotIn('Exemplo sintetico',str(summary))
        self.assertFalse(summary['publicacao'])
    def test_duplicatas_ou_quantidade_errada_bloqueiam(self):
        a=sample()
        with self.assertRaises(ValueError):resumir_tesouros([('XDMG',a),('XDMG',copy.deepcopy(a))],TYPES)
        with self.assertRaises(ValueError):resumir_tesouros([('XDMG',a)],TYPES,esperado_residuais=165)

if __name__ == '__main__':unittest.main()
