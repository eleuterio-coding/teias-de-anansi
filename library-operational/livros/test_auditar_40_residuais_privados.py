"""Casos independentes fictícios: não trazem conteúdo dos livros."""
import copy
import unittest
from auditar_40_residuais_privados import auditar_um,auditar_lote

T={'M|XPHB':'Melee Weapon'}
def fake(code='XGE',category='item',path='data/items.json',**kw):
    d={'name':'Exemplo sintético','source':code,**kw}
    return {'path':path,'pointer':'/test/0','id':path+'#/test/0',
            'category':category,'partition':'entidade_candidata','data':d}
def feat():
    return {'category':'subclassFeature','data':{'name':'Componente Exemplo','source':'TCE',
      'className':'Classe Exemplo','classSource':'TCE','subclassShortName':'Subclasse Exemplo',
      'subclassSource':'TCE','level':3}}
class TestarQuarenta(unittest.TestCase):
    def test_charm_blessing_other(self):
        for code,t in [('XDMG','Charm'),('XDMG','Blessing'),('MTF','Other')]:
            v=auditar_um(code,fake(code,'reward','data/rewards.json',type=t),T)
            self.assertEqual(v['categoria'],'reward');self.assertIsNone(v['modulo_efetivo'])
    def test_objetos_sw_sem_promover_armas(self):
        r=fake('XDMG','object','data/objects.json',objectType='SW',ac=15,hp=50)
        v=auditar_um('XDMG',r,T)
        self.assertEqual(v['natureza_documental'],'objeto_SW_com_estatisticas')
        self.assertIsNone(v['modulo_efetivo'])
    def test_subclasse_exige_alvo_unico_e_referencia_literal(self):
        r=fake('TCE','object','data/objects.json',objectType='U',entries=['{@note {@subclassFeature Componente Exemplo|Classe Exemplo|TCE|Subclasse Exemplo|TCE|3}}'])
        self.assertEqual(auditar_um('TCE',r,T,[feat()])['natureza_documental'],'objeto_associado_caracteristica_subclasse')
        self.assertEqual(auditar_um('TCE',r,T,[])['natureza_documental'],'nao_determinada')
        self.assertEqual(auditar_um('TCE',r,T,[feat(),feat()])['natureza_documental'],'nao_determinada')
    def test_propostas_xge_xmm_mtf_nao_efetivadas(self):
        examples=[('XGE',fake('XGE',type='WD',tier='minor',rarity='common'),'m16'),
          ('XMM',fake('XMM',type='OTH',rarity='unknown (magic)'),'m16'),
          ('MTF',fake('MTF',type='G',rarity='none',miscTags=['TT'],entries=[{'type':'table','colLabels':['d8','Trinket'],'rows':[[]]*8}]),'m15')]
        for code,r,proposal in examples:
            val=auditar_um(code,r,T)
            self.assertEqual(val['proposta_modulo_nao_aplicada'],proposal)
            self.assertIsNone(val['modulo_efetivo']);self.assertFalse(val['importacao'])
    def test_arma_explicita_continua_sem_modulo(self):
        r=fake('XPHB',type='M',rarity='none',weaponCategory='simple',dmg1='1d6',dmgType='Y')
        x=auditar_um('XPHB',r,T)
        self.assertEqual(x['natureza_documental'],'arma_descrita_sem_categoria_de_inventario')
        self.assertIsNone(x['proposta_modulo_nao_aplicada'])
    def test_tabela_narrativa_sem_inferir_regras(self):
        r=fake('MTF','table','data/tables.json',colLabels=['d20','Oddity'],rows=[[]]*20)
        self.assertEqual(auditar_um('MTF',r,T)['natureza_documental'],'tabela_narrativa_d20')
    def test_origens_inconsistentes_bloqueiam(self):
        r=fake();r['id']='adulterado'
        with self.assertRaises(ValueError):auditar_um('XGE',r,T)
        r=fake('XGE',tier='minor',rarity='common');r['data']['source']='XDMG'
        with self.assertRaises(ValueError):auditar_um('XGE',r,T)
        with self.assertRaises(ValueError):auditar_um('fake',fake(),T)
    def test_modulos_nao_alterados_e_sem_vazamento(self):
        r=fake('XGE',tier='minor',rarity='common');rows,report=auditar_lote([('XGE',r)],T,[],esperado=1)
        self.assertEqual(report['novas_classificacoes_efetivas'],0)
        self.assertFalse(report['importacao']);self.assertFalse(report['publicacao'])
        self.assertNotIn('Exemplo sintético',str(rows)+str(report))
    def test_duplicados_e_quantidades_fechadas(self):
        r=fake()
        with self.assertRaises(ValueError):auditar_lote([('XGE',r),('XGE',copy.deepcopy(r))],T,[],esperado=2)
        with self.assertRaises(ValueError):auditar_lote([('XGE',r)],T,[],esperado=40)
    def test_tipo_indevido_nao_passa(self):
        for code,r in [('XGE',fake('XGE',tier='minor',rarity='none')),
                       ('MTF',fake('MTF',type='G',rarity='none',miscTags=['TT'],entries=[])),
                       ('TCE',fake('TCE','object','data/objects.json',objectType='U',entries=[]))]:
            self.assertEqual(auditar_um(code,r,T,[feat()])['natureza_documental'],'nao_determinada')
if __name__=='__main__':unittest.main()
