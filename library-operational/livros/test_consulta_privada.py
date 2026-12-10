"""Testes com valores fictícios exclusivamente, nenhum ZIP ou informação privada."""
import copy
import hashlib
import unittest

from consultar_previa_privada import filtrar_registros, validar_item, privado, identidade_consulta
from previa_consultiva_privada import projetar_registro, modulo_observado, catalogo_tipos


class ConsultaPrivadaTest(unittest.TestCase):
    @staticmethod
    def mock(name='Árvore Fictícia', book='XPHB', category='variantrule', i=0):
        path, pointer = 'data/sintetico.json', f'/{category}/{i}'
        row = {'id': path+'#'+pointer, 'path': path, 'pointer': pointer,
               'category': category, 'selection': 'teste_sintetico',
               'partition': 'entidade_candidata',
               'data': {'name': name, 'source': book, 'entries': []}}
        out, issue = projetar_registro(book, row)
        if issue: raise ValueError(issue)
        return out

    def test_consulta_validada_paginada_acentos_e_filtros(self):
        a = self.mock(name='Árvore Fictícia', i=0)
        b = self.mock(name='Arvore de Teste', i=1)
        c = self.mock(name='Outra coisa', i=2)
        r = filtrar_registros([a, b, c], modulo='m01', categoria='variantrule', texto='arvore', limite=1)
        self.assertEqual((r['total_correspondencias'], len(r['retornados'])), (2, 1))
        self.assertTrue(r['bloquear_importacao'])
        self.assertFalse(r['persistencia'])
        self.assertFalse(r['execucao_mecanica'])
        p2 = filtrar_registros([a, b, c], modulo='m01', texto='ARVORE', limite=1, offset=1)
        self.assertNotEqual(p2['retornados'][0]['ancora_id'], r['retornados'][0]['ancora_id'])
        self.assertEqual(filtrar_registros([a,b,c], livro='XDMG')['total_correspondencias'], 0)

    def test_identidade_consulta_diferencia_filtros_e_ignora_paginacao(self):
        sha = 'a' * 64
        a = identidade_consulta(sha, livro='XPHB', modulo='m01', texto='arvore')
        b = identidade_consulta(sha, livro='XPHB', modulo='m01', texto='arvore')
        c = identidade_consulta(sha, livro='XPHB', modulo='m02', texto='arvore')
        d = identidade_consulta('b' * 64, livro='XPHB', modulo='m01', texto='arvore')
        self.assertEqual(a, b)
        self.assertNotEqual(a, c)
        self.assertNotEqual(a, d)
        self.assertEqual(len(a), 64)
        with self.assertRaises(ValueError):
            identidade_consulta('sha-nao-verificado')

    def test_rejeitar_promocao_contrato(self):
        x = self.mock()
        for mutation in [
            lambda v: v.update(bloquear_importacao=False),
            lambda v: v.update(valido_contrato_oficial=True),
            lambda v: v['item_candidato']['controle'].update(bloquear_importacao=False),
            lambda v: v['item_candidato']['controle'].update(completo=True),
            lambda v: v['item_candidato']['fonte'].update(fonte_id='real'),
            lambda v: v['item_candidato']['compatibilidade'].update(edicao='2024'),
            lambda v: v['item_candidato']['identidade'].update(revisao_sha256='0'*64),
            lambda v: v['item_candidato']['identidade'].update(ancora_id='0'*64),
            lambda v: v['rastreio_historico'].update(ponteiro='/alterado'),
        ]:
            t=copy.deepcopy(x)
            mutation(t)
            with self.assertRaises(ValueError):validar_item(t)

    def test_rejeitar_duplicidade_mesmo_com_filtros(self):
        a=self.mock()
        with self.assertRaisesRegex(ValueError,'duplicada'):
            filtrar_registros([a,copy.deepcopy(a)], livro='XDMG')

    def test_limites_e_filtros_inadequados(self):
        for kwargs in [dict(livro='BAD'),dict(modulo='m27'),dict(categoria='../test'),
                       dict(offset=-1),dict(offset=1000001),dict(limite=0),
                       dict(limite=101),dict(texto='x'*121)]:
            with self.subTest(kwargs=kwargs),self.assertRaises(ValueError):
                filtrar_registros([self.mock()],**kwargs)

    def test_proibir_caminhos_publicos_e_escapes(self):
        for p in ['/tmp/consultiva.jsonl','/mnt/data/../../tmp/a.jsonl','../data.jsonl']:
            with self.subTest(p=p),self.assertRaises(ValueError):privado(p,False)

    def test_regras_observadas_com_evidencias_explicitadas(self):
        for cat, module in [('variantrule','m01'),('condition','m01'),('skill','m01'),('action','m01'),
                            ('hazard','m01'),('trap','m01'),('status','m01')]:
            r=self.mock(category=cat)
            self.assertEqual(r['item_candidato']['identidade']['modulo'],module)
            self.assertEqual(r['evidencia_modulo'],'categoria_historica')

    def test_equipamentos_e_itens_explicitos_sem_inferir_por_nome(self):
        b={'category':'baseitem','data':{'weaponCategory':'martial'},'path':'data/items-base.json'}
        self.assertEqual(modulo_observado('XPHB',b)[0],'m10')
        b['data']={'armor':True}
        self.assertEqual(modulo_observado('XPHB',b)[0],'m09')
        b['data']={'armor':True,'weapon':True}
        self.assertEqual(modulo_observado('XPHB',b)[0],None)
        for d in [{'rarity':'none','wondrous':True},
                  {'rarity':'rare','wondrous':False},
                  {'rarity':'rare','wondrous':True},
                  {'rarity':'uncommon','reqAttune':True},
                  {'rarity':'common','lootTables':['T']}]:
            r={'category':'item','data':d,'path':'data/items.json'}
            want='m16' if d.get('rarity')!='none' and (d.get('wondrous') or d.get('reqAttune') or d.get('lootTables')) else None
            self.assertEqual(modulo_observado('XDMG',r)[0],want)
        types={'MNT|XPHB':'Mount','A|XPHB':'Ammunition','AT|XPHB':"Artisan's Tools",
               'G|XPHB':'Adventuring Gear','RG|XDMG':'Ring'}
        for typ,expected in [('MNT|XPHB','m13'),('AT|XPHB','m12'),
                             ('G|XPHB','m11'),('A|XPHB',None),('RG|XDMG',None)]:
            r={'category':'item','data':{'type':typ,'rarity':'none'},'path':'data/items.json'}
            self.assertEqual(modulo_observado('XPHB',r,types)[0],expected)

    def test_opcional_grupo_monstro_apenas_com_prova(self):
        optional={'category':'optionalfeature','data':{'featureType':['EI'], 'isClassFeatureVariant':True},'path':'data/optionalfeatures.json'}
        self.assertEqual(modulo_observado('TCE',optional)[0],'m02')
        optional['data'].pop('isClassFeatureVariant')
        self.assertIsNone(modulo_observado('TCE',optional)[0])
        lg={'category':'legendaryGroup','data':{'regionalEffects':[]},'path':'data/bestiary/legendarygroups.json'}
        self.assertEqual(modulo_observado('XMM',lg)[0],'m08')
        lg['path']='data/outro.json'
        self.assertIsNone(modulo_observado('XMM',lg)[0])


if __name__=='__main__':unittest.main(verbosity=2)
