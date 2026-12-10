"""Propostas CONSULTIVAS por indicadores estruturais, sem importar ou homologar.

Entrada exige dados historicos autenticados externamente pelo SHA dos seis ZIPs.
Retorno contem apenas codigo de modulo e chave de evidencia, nunca conteudo.
"""
import re

LIVROS = frozenset(('XPHB', 'XDMG', 'XMM', 'XGE', 'TCE', 'MTF'))
RARIDADES_MAGICAS = frozenset(('common', 'uncommon', 'rare', 'very rare', 'legendary', 'artifact'))


def propor_modulo_estrutural(livro, registro, tipos):
    """(prova, motivo). Nenhum resultado equivale a homologacao ou importacao."""
    if not isinstance(registro, dict) or livro not in LIVROS or registro.get('category') != 'item':
        return None, 'categoria_ou_livro_incompativel'
    data = registro.get('data')
    if not isinstance(data, dict) or data.get('source') != livro:
        return None, 'fonte_inconsistente'
    if not isinstance(data.get('name'), str) or not data['name'].strip():
        return None, 'nome_ausente'
    if (registro.get('partition') != 'entidade_candidata'
            or not isinstance(registro.get('path'), str)
            or not isinstance(registro.get('pointer'), str)
            or registro.get('id') != registro['path'] + '#' + registro['pointer']
            or not registro['path'].endswith('.json')
            or not registro['pointer'].startswith('/')):
        return None, 'localizador_inconsistente'
    if not isinstance(tipos, dict):
        return None, 'catalogo_auxiliar_ausente'

    if (livro == 'XGE' and data.get('tier') in ('minor', 'major')
            and data.get('rarity') in RARIDADES_MAGICAS):
        return {'modulo_consultivo': 'm16',
                'criterio': 'tier_magico_e_raridade_explicitos',
                'homologacao': False, 'importacao': False}, None

    if (livro == 'XMM' and data.get('rarity') == 'unknown (magic)'
            and isinstance(data.get('type'), str) and data['type']):
        return {'modulo_consultivo': 'm16',
                'criterio': 'raridade_declara_magic_explicitamente',
                'homologacao': False, 'importacao': False}, None

    if (livro == 'XPHB' and data.get('rarity') == 'none'
            and data.get('weaponCategory') in ('simple', 'martial')
            and tipos.get((livro, data.get('type'))) in ('Melee Weapon', 'Ranged Weapon')
            and isinstance(data.get('dmg1'), str)
            and re.fullmatch(r'[1-9][0-9]*d[1-9][0-9]*', data['dmg1'])
            and isinstance(data.get('dmgType'), str) and data['dmgType']):
        return {'modulo_consultivo': 'm10',
                'criterio': 'categoria_arma_tipo_historico_e_dano_explicitos',
                'homologacao': False, 'importacao': False}, None

    if (livro == 'MTF' and data.get('rarity') == 'none'
            and data.get('type') == 'G' and data.get('miscTags') == ['TT']):
        entries = data.get('entries')
        if isinstance(entries, list) and len(entries) == 1:
            table = entries[0]
            if (isinstance(table, dict) and table.get('type') == 'table'
                    and table.get('colLabels') == ['d8', 'Trinket']
                    and isinstance(table.get('rows'), list) and len(table['rows']) == 8):
                return {'modulo_consultivo': 'm15',
                        'criterio': 'tabela_trinket_estrutural_e_tag_TT',
                        'homologacao': False, 'importacao': False}, None
    return None, 'sem_marcador_estrutural_suficiente'
