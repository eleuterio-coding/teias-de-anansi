"""Auditoria consultiva de tesouros valorados: evidencia natureza, NAO cria modulo.

Entrada deve vir de ZIPs privados validados fora deste modulo. Nenhum payload ou
identificador historico e devolvido pelo resumo; nao importa nem homologa.
"""
from collections import Counter

TIPOS_TESOURO = {
    '$G|XDMG': ('Treasure (Gemstone)', 'gema'),
    '$A|XDMG': ('Treasure (Art Object)', 'objeto_de_arte'),
}


def verificar_tesouro_valorado(livro, registro, catalogo):
    """Retorna evidencia documental agregavel ou motivo; modulo fica None."""
    if livro != 'XDMG' or not isinstance(registro, dict) or registro.get('category') != 'item':
        return None, 'fora_do_escopo_tesouro'
    dados = registro.get('data')
    if not isinstance(dados, dict) or dados.get('source') != livro:
        return None, 'fonte_inconsistente'
    tipo = dados.get('type')
    if tipo not in TIPOS_TESOURO:
        return None, 'tipo_nao_tesouro'
    if not isinstance(catalogo, dict) or catalogo.get(tipo) != TIPOS_TESOURO[tipo][0]:
        return None, 'definicao_de_tipo_nao_comprovada'
    if (registro.get('partition') != 'entidade_candidata'
            or registro.get('path') != 'data/items.json'
            or not isinstance(registro.get('pointer'), str)
            or not registro['pointer'].startswith('/')
            or registro.get('id') != registro['path'] + '#' + registro['pointer']
            or not isinstance(dados.get('name'), str) or not dados['name'].strip()):
        return None, 'ancora_ou_identidade_invalida'
    if dados.get('rarity') != 'none':
        return None, 'raridade_incompativel'
    valor = dados.get('value')
    if type(valor) is not int or valor <= 0:
        return None, 'valor_nao_comprovado'
    return {
        'natureza_documental': TIPOS_TESOURO[tipo][1],
        'criterio': 'tipo_auxiliar_explicito_mais_valor_inteiro_positivo',
        'modulo_consultivo': None,
        'homologado': False,
        'importacao': False,
        'publicacao': False,
        'classificacao_taxonomica_pendente': True,
    }, None


def resumir_tesouros(residuais, catalogo, esperado_residuais=None):
    """Resumo privado sem nomes, valores ou ancoras; entradas independentes do Git."""
    vistos, contagens, erros = set(), Counter(), Counter()
    if not isinstance(residuais, list) or len(residuais) > 5000:
        raise ValueError('Lote invalido')
    for item in residuais:
        if not isinstance(item, tuple) or len(item) != 2:
            raise ValueError('Formato de residual invalido')
        livro, registro = item
        if not isinstance(registro, dict) or not isinstance(registro.get('id'), str):
            raise ValueError('Identidade ausente')
        chave = (livro, registro['id'])
        if chave in vistos:
            raise ValueError('Residual duplicado')
        vistos.add(chave)
        prova, motivo = verificar_tesouro_valorado(livro, registro, catalogo)
        if prova:
            contagens[prova['natureza_documental']] += 1
        elif livro == 'XDMG' and registro.get('category') == 'item' and isinstance(registro.get('data'), dict) and registro['data'].get('type') in TIPOS_TESOURO:
            erros[motivo] += 1
    if esperado_residuais is not None and len(vistos) != esperado_residuais:
        raise ValueError('Particao residual difere do checkpoint')
    return {
        'formato': 'hub-auditoria-tesouros-privada/1.0',
        'residuais_examinados': len(vistos),
        'tesouros_valorados_comprovados': sum(contagens.values()),
        'por_natureza': dict(sorted(contagens.items())),
        'pendentes_de_prova': dict(sorted(erros.items())),
        'novas_classificacoes_modulares': 0,
        'homologacao': False,
        'importacao': False,
        'persistencia': False,
        'publicacao': False,
        'estado': 'natureza_documental_confirmada_taxonomia_pendente',
    }
