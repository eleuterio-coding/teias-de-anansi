"""Casos fictícios; não lê arquivos nem divulga conteúdo dos seis livros."""
import copy
import unittest
from refinar_categorias_privadas import resolver_extra
from previa_consultiva_privada import projetar_registro
from segmentar_residuais_privados import AUXILIARES, _validar_ancora
from compor_previas_privadas import validar_e_compor
from consultar_previa_privada import validar_item


class ResidualSuite(unittest.TestCase):
    def record(self, category='item', data=None, i=0):
        path='data/teste.json'
        pointer=f'/{category}/{i}'
        return {'category':category,'data':data or {},'path':path,
                'pointer':pointer,'id':path+'#'+pointer,
                'partition':'entidade_candidata','selection':'sintetico'}

    def test_tipo_magico_declarado_e_raridade(self):
        tipos={'P|XPHB':'Potion','SC|XPHB':'Scroll','RG|XDMG':'Ring'}
        for key in tipos:
            rec=self.record(data={'name':'Fictício','type':key,'rarity':'rare','source':'XDMG'})
            self.assertEqual(resolver_extra('XDMG',rec,tipos),( 'm16','tipo_item_magico_e_raridade_explicitos'))
            p,issue=projetar_registro('XDMG',rec,tipos)
            self.assertIsNone(issue)
            self.assertEqual(p['item_candidato']['identidade']['modulo'],'m16')
            self.assertTrue(p['bloquear_importacao'])
            self.assertIn('rc4_bloqueado',p['item_candidato']['controle']['pendencias'])
            self.assertIsNone(p['item_candidato']['fonte']['publicacao_id'])
            validar_item(p)

    def test_nao_classificar_tipo_sem_prova_completa(self):
        tipos={'P|XPHB':'Potion','RG|XDMG':'Ring','TG|XDMG':'Trade Good'}
        cases=[({'type':'P|XPHB','rarity':'none','source':'XDMG'},'XDMG'),
               ({'type':'P|XPHB','rarity':'rare','source':'XPHB'},'XPHB'),
               ({'type':'RG|XDMG','rarity':'rare'},'XDMG'),
               ({'type':'Unknown|XDMG','rarity':'rare','source':'XDMG'},'XDMG')]
        for data,code in cases:
            with self.subTest(data=data):
                self.assertIsNone(resolver_extra(code,self.record(data=data),tipos)[0])

    def test_definicoes_ausiliares_nao_sao_entidades(self):
        self.assertEqual(len(AUXILIARES),3)
        self.assertEqual(set(AUXILIARES),{'itemType','itemProperty','itemTypeAdditionalEntries'})
        for typ in AUXILIARES:
            self.assertIsNone(resolver_extra('XDMG',self.record(typ,{'name':'Fictício'}),{})[0])

    def test_ancora_residual_exige_localizador_original(self):
        r=self.record()
        self.assertEqual(len(_validar_ancora('XDMG',r)),64)
        for mutation in [lambda v:v.update(id='alterado'),
                         lambda v:v.update(partition='auxiliar'),
                         lambda v:v.update(path='../fora.json')]:
            copy_r=copy.deepcopy(r);mutation(copy_r)
            with self.assertRaises(ValueError):_validar_ancora('XDMG',copy_r)

    def test_compositor_detecta_duplicidade(self):
        p,_=projetar_registro('XDMG',self.record(data={'name':'Fictício','type':'P|XPHB','rarity':'rare','source':'XDMG'}),{'P|XPHB':'Potion'})
        self.assertEqual(len(validar_e_compor([p],[])),1)
        with self.assertRaisesRegex(ValueError,'Duplicidade'):
            validar_e_compor([p],[copy.deepcopy(p)])

    def test_compositor_rejeita_promocao_ou_edicao(self):
        p,_=projetar_registro('XDMG',self.record(data={'name':'Fictício','type':'P|XPHB','rarity':'rare','source':'XDMG'}),{'P|XPHB':'Potion'})
        for mut in [lambda v:v.update(bloquear_importacao=False),
                    lambda v:v['item_candidato']['compatibilidade'].update(edicao='2024'),
                    lambda v:v['item_candidato']['controle'].update(completo=True)]:
            broken=copy.deepcopy(p);mut(broken)
            with self.assertRaises(ValueError):validar_e_compor([broken],[])


if __name__=='__main__':unittest.main(verbosity=2)
