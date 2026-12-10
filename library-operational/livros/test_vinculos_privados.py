"""Somente dados ficticios. Nenhum arquivo de livro entra no CI."""
import hashlib
import json
import unittest
from auditar_vinculos_privados import auditar_vinculos, lotear_residuais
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
        'papel': ('definicao_propriedade' if r['category'] == 'itemProperty'
                  else 'definicao_tipo'), 'ancora_id': anchor,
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

    def test_propriedade_apos_posicao_32_e_duplicatas_nao_se_perdem(self):
        arquivos, previas, ax = self.conjunto()
        definicao = ficha('itemProperty', 7, 'Propriedade sintética', abbreviation='PT')
        arquivos['XPHB'].append(definicao)
        ax.append(auxilia(definicao))
        item = arquivos['XPHB'][2]
        item['data']['property'] = ['SEM|XPHB'] * 32 + ['PT|XPHB', 'PT|XPHB']
        pend, resumo = auditar_vinculos(arquivos, previas, ax)
        achado = next(x for x in pend if x['categoria'] == 'item')
        links = [x for x in achado['vinculos'] if x['campo'] == 'property']
        self.assertEqual(len(links), 1)
        self.assertEqual(resumo['vinculos_por_tipo']['itemProperty'], 1)
        self.assertIsNone(achado['modulo_proposto'])
        self.assertFalse(achado['importacao'])
        self.assertTrue(achado['rc4_bloqueado'])

    def test_lista_de_propriedades_excessiva_interrompe_sem_omitir(self):
        arquivos, previas, ax = self.conjunto()
        arquivos['XPHB'][2]['data']['property'] = ['SEM|XPHB'] * 257
        with self.assertRaisesRegex(ValueError, 'propriedades excede limite'):
            auditar_vinculos(arquivos, previas, ax)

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

    def test_lotes_sinteticos_165_divididos_em_sete_sem_promocao(self):
        rows = []
        categorias = ['item'] * 120 + ['reward'] * 20 + ['object'] * 13 + [
            'baseitem'] * 11 + ['table']
        for i, categoria in enumerate(categorias):
            rows.append({
                'formato': 'hub-auditoria-vinculos-privados/1.0',
                'livro': 'XPHB', 'categoria': categoria,
                'ancora_id': hashlib.sha256(('synthetic-' + str(i)).encode()).hexdigest(),
                'vinculos': [{'campo': 'type'}] if i == 0 else [],
                'conflitos': ['baseItem'] if i == 1 else [],
                'modulo_proposto': None, 'homologacao': False,
                'importacao': False, 'rc4_bloqueado': True
            })
        lotes = lotear_residuais(rows)
        self.assertEqual([x['quantidade'] for x in lotes], [25]*6 + [15])
        self.assertEqual(sum(x['quantidade'] for x in lotes), 165)
        self.assertEqual(sum(x['com_vinculos'] for x in lotes), 1)
        self.assertEqual(sum(x['com_conflitos'] for x in lotes), 1)
        self.assertEqual([x['lote'] for x in lotes], list(range(1, 8)))
        self.assertEqual(lotes, lotear_residuais(rows))
        self.assertTrue(all(x['classificacoes_homologadas'] == 0 and
                            x['rc4_bloqueado'] and not x['importacao'] for x in lotes))
        self.assertNotIn('synthetic-', json.dumps(lotes))
        self.assertEqual(len(lotes[-1]['digest_ancoras']), 64)

    def test_lotes_rejeitam_duplicidade_ou_promocao(self):
        arquivos, previas, auxs = self.conjunto()
        pend, resumo = auditar_vinculos(arquivos, previas, auxs)
        self.assertEqual(len(resumo['lotes_residuais']), 1)
        self.assertEqual(resumo['lotes_residuais'][0]['quantidade'], 2)
        with self.assertRaisesRegex(ValueError, 'repetida'):
            lotear_residuais([pend[0], pend[0]])
        inadmissivel = dict(pend[0], modulo_proposto='m16')
        with self.assertRaisesRegex(ValueError, 'contrato'):
            lotear_residuais([inadmissivel])

    def test_lotes_rejeitam_limites_e_estado_desbloqueado(self):
        arquivos, previas, auxs = self.conjunto()
        pend, _ = auditar_vinculos(arquivos, previas, auxs)
        for tamanho in [0, 101, True, -5]:
            with self.subTest(tamanho=tamanho), self.assertRaises(ValueError):
                lotear_residuais(pend, tamanho)
        with self.assertRaisesRegex(ValueError, 'contrato'):
            lotear_residuais([dict(pend[0], rc4_bloqueado=False)])


if __name__ == '__main__':
    unittest.main(verbosity=2)
