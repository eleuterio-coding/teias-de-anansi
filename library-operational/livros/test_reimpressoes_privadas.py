"""Somente entidades sinteticas: nenhuma obra privada no CI."""
import copy
import unittest

from reconciliar_reimpressoes_privadas import anchor, suggest_reprint


def fixture():
    old={'id':'data/test.json#/item/1','path':'data/test.json','pointer':'/item/1',
         'category':'item','data':{'name':'Objeto Sintetico','source':'XDMG','rarity':'common'}}
    src={'id':'data/test.json#/item/2','path':'data/test.json','pointer':'/item/2',
         'category':'item','data':{'name':'Objeto Sintetico','source':'XGE','rarity':'common',
                                   'reprintedAs':['Objeto Sintetico|XDMG']}}
    preview={'evidencia_modulo':'marcador_item_magico_explicito',
             'bloquear_importacao':True,'valido_contrato_oficial':False,
             'item_candidato':{'identidade':{'modulo':'m16','subtipo':'item',
                                            'ancora_id':anchor('XDMG',old)},
                               'controle':{'bloquear_importacao':True,'completo':False}}}
    return src,old,{('XDMG','item','Objeto Sintetico'):[old]}, {('XDMG',old['id']):preview}


class ReimpressaoPrivadaTest(unittest.TestCase):
    def case(self, mutate=None):
        src,old,catalog,previews=fixture()
        if mutate:mutate(src,old,catalog,previews)
        return suggest_reprint('XGE',src,catalog,previews)

    def test_comprova_somente_modulo(self):
        proof,reason=self.case()
        self.assertIsNone(reason)
        self.assertEqual(proof['modulo_consultivo'],'m16')
        self.assertFalse(proof['edition_equivalence_claimed'])
        self.assertNotIn('Objeto Sintetico',str(proof))

    def test_reimpressao_ausente_ou_multipla(self):
        for refs in ([],None,['Objeto Sintetico|XDMG','Outro|XDMG']):
            with self.subTest(refs=refs):
                proof,_=self.case(lambda s,t,c,p:s['data'].__setitem__('reprintedAs',refs))
                self.assertIsNone(proof)

    def test_alvo_duplicado(self):
        proof,reason=self.case(lambda s,t,c,p:c[('XDMG','item','Objeto Sintetico')].append(copy.deepcopy(t)))
        self.assertIsNone(proof)
        self.assertEqual(reason,'alvo_ausente_ou_duplicado')

    def test_raridade_divergente_ou_nenhuma(self):
        for rarity in ('rare','none',''):
            with self.subTest(rarity=rarity):
                proof,_=self.case(lambda s,t,c,p:s['data'].__setitem__('rarity',rarity))
                self.assertIsNone(proof)

    def test_alvo_nao_projetado(self):
        proof,reason=self.case(lambda s,t,c,p:p.clear())
        self.assertIsNone(proof)
        self.assertEqual(reason,'alvo_sem_candidato_19_6')

    def test_modulo_ou_evidencia_nao_confirmada(self):
        for alter in ('modulo','evidencia'):
            def mod(s,t,c,p):
                v=p[('XDMG',t['id'])]
                if alter=='modulo':v['item_candidato']['identidade']['modulo']='m14'
                else:v['evidencia_modulo']='nome_apenas'
            with self.subTest(alter=alter):
                proof,_=self.case(mod)
                self.assertIsNone(proof)

    def test_nao_aceita_importacao_desbloqueada(self):
        proof,_=self.case(lambda s,t,c,p:p[('XDMG',t['id'])]['item_candidato']['controle'].__setitem__('bloquear_importacao',False))
        self.assertIsNone(proof)

    def test_nomes_ou_fontes_divergentes(self):
        for alter in ('nome','source','codigo'):
            def mod(s,t,c,p):
                if alter=='nome':s['data']['name']='Outro'
                elif alter=='source':t['data']['source']='XPHB'
                else:s['data']['reprintedAs']=['Objeto Sintetico|DMG']
            with self.subTest(alter=alter):
                proof,_=self.case(mod)
                self.assertIsNone(proof)

    def test_categoria_nao_e_item(self):
        proof,reason=self.case(lambda s,t,c,p:s.__setitem__('category','reward'))
        self.assertIsNone(proof)
        self.assertEqual(reason,'categoria_sem_regra')


if __name__=='__main__':
    unittest.main()
