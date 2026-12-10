"""Consulta estrutural de reimpressoes entre livros privados.

Recebe objetos ja verificados de fontes privadas. Transfere somente sugestao
de MODULO consultivo, jamais edicao, texto editorial, mecanica ou importacao.
"""
import hashlib

CODES = frozenset({'XPHB', 'XDMG', 'XMM', 'XGE', 'TCE', 'MTF'})


def anchor(code, r):
    if r.get('id') != r.get('path', '') + '#' + r.get('pointer', ''):
        raise ValueError('Identidade historica inconsistente')
    return hashlib.sha256((code + '|' + r['path'] + '|' + r['pointer']).encode('utf-8')).hexdigest()


def suggest_reprint(code, row, originals_by_name, previews):
    """Somente reprintedAs unico para item previamente M16 e mesma raridade.

    (prova ou None, motivo ou None). Prova nao e homologacao normativa.
    """
    if code not in CODES or row.get('category') != 'item':
        return None, 'categoria_sem_regra'
    data = row.get('data', {})
    if not isinstance(data, dict) or data.get('source') != code or not isinstance(data.get('name'), str):
        return None, 'origem_sem_identidade'
    reprints = data.get('reprintedAs')
    if not isinstance(reprints, list) or len(reprints) != 1:
        return None, 'reimpressao_ausente_ou_ambigua'
    ref = reprints[0]
    if not isinstance(ref, str) or ref.count('|') != 1:
        return None, 'referencia_sem_fonte_explicita'
    target_name, target_code = ref.split('|')
    if (target_code not in CODES or target_code == code or not target_name
            or target_name != data['name']):
        return None, 'referencia_nao_inequivoca'
    matches = originals_by_name.get((target_code, 'item', target_name), ())
    if len(matches) != 1:
        return None, 'alvo_ausente_ou_duplicado'
    target = matches[0]
    target_data = target.get('data', {})
    source_rarity = data.get('rarity')
    if (target_data.get('source') != target_code or not isinstance(source_rarity, str)
            or source_rarity in ('', 'none') or target_data.get('rarity') != source_rarity):
        return None, 'raridade_ou_fonte_divergente'
    old = previews.get((target_code, target['id']))
    if not isinstance(old, dict):
        return None, 'alvo_sem_candidato_19_6'
    identity = old.get('item_candidato', {}).get('identidade', {})
    control = old.get('item_candidato', {}).get('controle', {})
    if (identity.get('modulo') != 'm16' or identity.get('subtipo') != 'item'
            or identity.get('ancora_id') != anchor(target_code, target)
            or old.get('evidencia_modulo') != 'marcador_item_magico_explicito'
            or old.get('bloquear_importacao') is not True
            or old.get('valido_contrato_oficial') is not False
            or control.get('bloquear_importacao') is not True
            or control.get('completo') is not False):
        return None, 'alvo_nao_comprovado_ou_promovido'
    return {
        'modulo_consultivo': 'm16',
        'evidencia': 'reimpressao_explicita_alvo_unico_m16_19_6',
        'alvo_livro': target_code,
        'alvo_ancora': identity['ancora_id'],
        'alvo_indice_anterior': 'previa_19_6',
        'edition_equivalence_claimed': False
    }, None
