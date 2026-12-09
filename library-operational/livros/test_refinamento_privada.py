"""Testes sintéticos de classificação. Não inclui texto nem dados de livros."""
import unittest
from refinar_categorias_privadas import resolver_extra
from previa_consultiva_privada import projetar_registro


class RefinamentoTest(unittest.TestCase):
    def record(self, category, data=None, path='data/fiction.json'):
        return {'category':category,'data':data or {},'path':path}

    def test_trade_type_derived(self):
        labels={'TG|XDMG':'Trade Good','TB|XDMG':'Trade Bar','$G|XDMG':'Treasure (Gemstone)'}
        for typ in ('TG|XDMG','TB|XDMG'):
            self.assertEqual(resolver_extra('XDMG',self.record('item',{'type':typ}),labels),('m14','tipo_comercial_documentado'))
        self.assertIsNone(resolver_extra('XDMG',self.record('item',{'type':'$G|XDMG','name':'Synthetic'}),labels)[0])
        self.assertIsNone(resolver_extra('XDMG',self.record('item',{'type':'TYPO|XDMG'}),labels)[0])

    def test_mount_and_focus_from_type(self):
        labels={'TAH|XPHB':'Tack and Harness','SCF|XPHB':'Spellcasting Focus'}
        self.assertEqual(resolver_extra('XPHB',self.record('itemGroup',{'type':'SCF|XPHB'}),labels)[0],'m11')
        self.assertEqual(resolver_extra('XPHB',self.record('item',{'type':'TAH|XPHB'}),labels)[0],'m13')

    def test_optional_requires_explicit_single_class(self):
        good={'featureType':['EX'],'prerequisite':[{'level':{'class':{'name':'Fictional class'},'level':5}}]}
        self.assertEqual(resolver_extra('TCE',self.record('optionalfeature',good))[0],'m02')
        self.assertIsNone(resolver_extra('TCE',self.record('optionalfeature',{'featureType':['EX'],'name':'Fictional class'}))[0])
        conflicting={'featureType':['EX'],'prerequisite':[{'level':{'class':{'name':'A'}}},{'level':{'class':{'name':'B'}}}]}
        self.assertIsNone(resolver_extra('TCE',self.record('optionalfeature',conflicting))[0])

    def test_boon_requires_path_type_and_book(self):
        record=self.record('boon',{'type':'Demonic'},'data/cultsboons.json')
        self.assertEqual(resolver_extra('MTF',record)[0],'m23')
        self.assertIsNone(resolver_extra('XDMG',record)[0])
        self.assertIsNone(resolver_extra('MTF',{**record,'path':'data/other.json'})[0])

    def test_unknown_stays_unknown(self):
        for category in ('reward','object','itemProperty','itemType','table'):
            with self.subTest(category=category):
                self.assertIsNone(resolver_extra('XPHB',self.record(category,{'name':'Synthetic'}))[0])

    def test_core_converter_keeps_nine_blocks_and_rc4_blocked(self):
        record={'id':'data/fiction.json#/item/0','path':'data/fiction.json','pointer':'/item/0',
                'category':'item','data':{'name':'Fictional trade','type':'TG|XDMG','source':'XDMG'},
                'partition':'entidade_candidata','selection':'teste_sintetico'}
        projection,issue=projetar_registro('XDMG',record,{'TG|XDMG':'Trade Good'})
        self.assertIsNone(issue)
        self.assertEqual(projection['item_candidato']['identidade']['modulo'],'m14')
        self.assertEqual(len(projection['item_candidato']),9)
        self.assertIsNone(projection['item_candidato']['identidade']['revisao_sha256'])
        self.assertIsNone(projection['item_candidato']['compatibilidade']['edicao'])
        self.assertFalse(projection['valido_contrato_oficial'])
        self.assertTrue(projection['bloquear_importacao'])
        self.assertIn('rc4_bloqueado',projection['item_candidato']['controle']['pendencias'])

if __name__=='__main__':unittest.main(verbosity=2)
