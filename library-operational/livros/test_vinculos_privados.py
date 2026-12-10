"""Somente dados ficticios. Nenhum arquivo de livro entra no CI."""
import hashlib
import json
import unittest
from auditar_vinculos_privados import auditar_vinculos
from previa_consultiva_privada import projetar_registro


def ficha(cat, idx, nome='Ficticio', **attrs):
    path = 'data/sintetico.json'
    pointer = '/' + cat + '/' + str(idx)
    return {
        'id': path + '#' + pointer,
        'path': path, 'pointer': pointer, 'partition': 'entidade_candidata',
        'category': cat, 'selection': 'sintetico',
        'data': {'name': nome, 'source': 'XPHB', **attrs}
    }


def dados(*records):
    return {code: list(records) if code == 'XPHB' else [] for code in
            ('XPHB', 'XDMG', 'XMM', 'XGE', 'TCE', 'MTF')}


def auxilia(r):
    anchor = hashlib.sha256(('XPHB|' + r['path'] + '|' + r['pointer']).encode()).hexdigest()
    return {
        'formato': 'hub-auxiliar-privado/1.0',
        'livro': 'XPHB', 'categoria': r['category'],
        'papel': 'definicao_tipo', 'ancora_id': anchor,
        'localizador_historico': r['id'], 'entidade_modular': False,
        'importacao': False, 'rc4_bloqueado': True
    }


class VinculosPrivadosTest(unittest.TestCase):
    def conjunto(self):
        base = ficha('baseitem', 0, 'Espada Sintetica', weaponCategory='martial')
        definicao = ficha('itemType', 0, 'Ferramenta Sintetica', abbreviation='AT')
        item = ficha('item', 0, 'Item sem modulo',
                     baseItem='Espada Sintetica|XPHB', type='AT|XPHB')
        premio = ficha('reward', 0, 'Recompensa sem modulo')
        previa, issue = projetar_registro('XPHB', base)
        self.assertIsNone(issue)
        return dados(base, definicao, item, premio), [previa], [auxilia(definicao)]

    def test_link_explicito_unico_sem_promover_modulo(self):
        arquivos, previas, auxiliares = self.conjunto()
        pend, resumo = auditar_vinculos(
            arquivos, previas, auxiliares,
            esperado={'previas': 1, 'auxiliares': 1, 'residuais': 2,
                      'categorias': {'item': 1, 'reward': 1}})
        self.assertEqual(len(pend), 2)
        item = next(x for x in pend if x['categoria'] == 'item')
        self.assertEqual({x['campo'] for x in item['vinculos']}, {'baseItem', 'type'})
        self.assertIsNone(item['modulo_proposto'])
        self.assertFalse(item['importacao'])
        self.assertEqual(resumo['com_vinculos'], 1)
        self.assertEqual(resumo['novas_classificacoes_homologadas'], 0)
        self.assertEqual(resumo['auxiliares_preservados'], 1)
        self.assertNotIn('Espada Sintetica', json.dumps(pend, ensure_ascii=False))

    def test_sem_referencia_de_source_sem_vinculo(self):
        arquivos, previas, auxs = self.conjunto()
        item = arquivos['XPHB'][2]
        item['data']['baseItem'] = 'Espada Sintetica'
        item['data']['type'] = 'AT'
        pend, resumo = auditar_vinculos(arquivos, previas, auxs)
        self.assertEqual(sum(len(x['vinculos']) for x in pend), 0)
        self.assertEqual(resumo['com_vinculos'], 0)

    def test_conflito_de_referencias_nao_classifica(self):
        arquivos, previas, auxs = self.conjunto()
        duplicado = ficha('baseitem', 1, 'Espada Sintetica', weaponCategory='martial')
        outra, issue = projetar_registro('XPHB', duplicado)
        self.assertIsNone(issue)
        arquivos['XPHB'].append(duplicado)
        pend, resumo = auditar_vinculos(arquivos, previas + [outra], auxs)
        item = next(x for x in pend if x['categoria'] == 'item')
        self.assertIn('baseItem', item['conflitos'])
        self.assertNotIn('baseItem', [x['campo'] for x in item['vinculos']])
        self.assertEqual(resumo['com_conflitos'], 1)

    def test_ancora_auxiliar_adulterada_bloqueia(self):
        arquivos, previas, ax = self.conjunto()
        ax[0]['ancora_id'] = '0' * 64
        with self.assertRaisesRegex(ValueError, 'Ancora auxiliar'):
            auditar_vinculos(arquivos, previas, ax)

    def test_contagem_checkpoint_divergente_bloqueia(self):
        arquivos, previas, auxs = self.conjunto()
        with self.assertRaisesRegex(ValueError, 'checkpoint'):
            auditar_vinculos(arquivos, previas, auxs,
                            esperado={'previas': 1, 'auxiliares': 47, 'residuais': 2})

    def test_auxiliar_duplicado_ou_promovido_bloqueia(self):
        arquivos, previas, auxs = self.conjunto()
        with self.assertRaisesRegex(ValueError, 'Auxiliar duplicado'):
            auditar_vinculos(arquivos, previas, auxs + auxs)

    def test_entrada_historica_desconhecida_bloqueia(self):
        arquivos, previas, auxs = self.conjunto()
        arquivos['XPHB'][2]['category'] = 'tipo_inventado'
        with self.assertRaisesRegex(ValueError, 'Categoria residual'):
            auditar_vinculos(arquivos, previas, auxs)


if __name__ == '__main__':
    unittest.main(verbosity=2)
