"""Testes com dados ficticios, independentes dos seis livros."""
import copy
import unittest
from resolver_residuais_inequivocos_privados import propor_modulo_estrutural as resolver


def sample(book='XGE', **vals):
    return dict(partition='entidade_candidata', category='item',
                path='data/sintetico.json', pointer='/item/1',
                id='data/sintetico.json#/item/1',
                data={'name': 'Objeto Sintetico', 'source': book, **vals})


class ResiduaisInequivocosTest(unittest.TestCase):
    TYPES = {('XPHB', 'M'): 'Melee Weapon', ('XPHB', 'A'): 'Ammunition'}

    def test_tier_raridade_magica(self):
        x=sample(tier='minor', rarity='common')
        self.assertEqual(resolver('XGE', x, self.TYPES)[0]['modulo_consultivo'], 'm16')
        self.assertFalse(resolver('XGE', x, self.TYPES)[0]['importacao'])
        self.assertFalse(resolver('XGE', x, self.TYPES)[0]['homologacao'])

    def test_tier_nao_suficiente_sozinho(self):
        for rarity in ('none', 'unknown', None):
            with self.subTest(rarity=rarity):
                self.assertIsNone(resolver('XGE', sample(tier='minor', rarity=rarity), self.TYPES)[0])

    def test_raridade_sem_tier_insuficiente(self):
        self.assertIsNone(resolver('XGE', sample(rarity='common'), self.TYPES)[0])

    def test_raridade_magic_literal(self):
        proof,_=resolver('XMM',sample('XMM',rarity='unknown (magic)',type='OTH|XPHB'), self.TYPES)
        self.assertEqual(proof['modulo_consultivo'], 'm16')

    def test_raridade_magic_nao_inferida(self):
        self.assertIsNone(resolver('XMM',sample('XMM',rarity='unknown',type='OTH|XPHB'),self.TYPES)[0])

    def test_arma_com_marcadores_convergentes(self):
        proof,_=resolver('XPHB',sample('XPHB',rarity='none',weaponCategory='simple',
                              type='M',dmg1='1d6',dmgType='Y'),self.TYPES)
        self.assertEqual(proof['modulo_consultivo'],'m10')

    def test_municao_nao_e_arma_por_valor(self):
        self.assertIsNone(resolver('XPHB',sample('XPHB',rarity='none',type='A',value=100),self.TYPES)[0])

    def test_arma_sem_dano_ou_tipo_nao_e_promovida(self):
        x=sample('XPHB',rarity='none',weaponCategory='simple',type='M',dmg1='1d6',dmgType='Y')
        for key in ('dmg1','weaponCategory','type'):
            with self.subTest(key=key):
                y=copy.deepcopy(x);y['data'].pop(key)
                self.assertIsNone(resolver('XPHB',y,self.TYPES)[0])

    def test_trinket_com_tabela_explicita(self):
        x=sample('MTF',rarity='none',type='G',miscTags=['TT'],
                 entries=[{'type':'table','colLabels':['d8','Trinket'],'rows':[[]]*8}])
        self.assertEqual(resolver('MTF',x,self.TYPES)[0]['modulo_consultivo'],'m15')

    def test_trinket_sem_tabela_nao_promovido(self):
        x=sample('MTF',rarity='none',type='G',miscTags=['TT'])
        self.assertIsNone(resolver('MTF',x,self.TYPES)[0])

    def test_tesouro_ou_explosivo_nao_promovidos(self):
        for category in ('$A|XDMG','$G|XDMG','EXP|XDMG'):
            with self.subTest(category=category):
                x=sample('XDMG',type=category,rarity='none',value=50000)
                self.assertIsNone(resolver('XDMG',x,self.TYPES)[0])

    def test_original_fonte_divergente_bloqueia(self):
        x=sample('XGE',tier='minor',rarity='common')
        self.assertIsNone(resolver('MTF',x,self.TYPES)[0])

    def test_localizador_adulterado_bloqueia(self):
        x=sample('XGE',tier='minor',rarity='common');x['id']='outro#id'
        self.assertIsNone(resolver('XGE',x,self.TYPES)[0])

    def test_catalogo_ausente_bloqueia(self):
        x=sample('XGE',tier='minor',rarity='common')
        self.assertIsNone(resolver('XGE',x,None)[0])

    def test_reward_object_table_nao_promovidos(self):
        for category in ('reward','object','table'):
            x=sample('MTF',tier='minor',rarity='common')
            x['category']=category
            self.assertIsNone(resolver('MTF',x,self.TYPES)[0])


if __name__=='__main__': unittest.main()
