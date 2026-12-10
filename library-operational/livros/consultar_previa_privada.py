"""Consulta local, paginada e somente-leitura de PREVIAS privadas nao homologadas.

Nao carrega livros originais nem importa fontes, nao consulta Firebase, nao executa
mecanicas, nao abre porta HTTP e nao publica conteudo no repositorio.
Resultado de consulta opcional gravado exclusivamente como novo JSON privado 0600.
"""
import argparse
import hashlib
import json
import os
import re
import stat
import unicodedata
from pathlib import Path

CODES = frozenset(("XPHB", "XDMG", "XMM", "XGE", "TCE", "MTF"))
MAX_BYTES = 64 * 1024 * 1024
MAX_RESULTS = 100
ALLOWED_BLOCKS = frozenset(("identidade", "classificacao", "conteudo", "mecanica",
                           "fonte", "compatibilidade", "relacoes", "assets", "controle"))


def privado(path, existing):
    p = Path(path)
    if not p.is_absolute() or p.is_symlink() or '..' in p.parts:
        raise ValueError("Caminho privado absoluto e sem symlinks exigido")
    root = Path('/mnt/data').resolve(strict=False)
    p = p.resolve(strict=False)
    if p == root or not p.is_relative_to(root) or not p.parent.is_dir():
        raise ValueError("Caminho fora da area privada")
    if existing and (not p.is_file() or p.stat().st_size > MAX_BYTES or p.suffix != '.jsonl'):
        raise ValueError("Arquivo de previsualizacao invalido")
    if not existing and p.exists():
        raise ValueError("Nao sobrescrever consulta existente")
    return p


def normalizar(value):
    return ''.join(c for c in unicodedata.normalize('NFD', value).casefold()
                   if not unicodedata.combining(c))


def identidade_consulta(sha256, *, livro=None, modulo=None, categoria=None, texto=''):
    """Identificador opaco de SHA verificado e filtros; offset/limite nao entram."""
    if not isinstance(sha256, str) or not re.fullmatch(r'[0-9a-f]{64}', sha256):
        raise ValueError('SHA esperado invalido para identidade da consulta')
    payload = json.dumps([sha256, livro, modulo, categoria, texto],
                         ensure_ascii=False, separators=(',', ':'))
    return hashlib.sha256(payload.encode('utf-8')).hexdigest()


def validar_item(row):
    if (not isinstance(row, dict) or row.get('formato') != 'hub-previa-consultiva/1.0'
            or row.get('livro') not in CODES or row.get('bloquear_importacao') is not True
            or row.get('valido_contrato_oficial') is not False):
        raise ValueError('Previa fora do modo consultivo')
    item = row.get('item_candidato')
    if not isinstance(item, dict) or set(item) != ALLOWED_BLOCKS:
        raise ValueError('Previa sem os nove blocos exigidos')
    ctrl = item.get('controle', {})
    if not (ctrl.get('bloquear_importacao') is True and ctrl.get('completo') is False
            and ctrl.get('revisao_manual') is True and 'rc4_bloqueado' in ctrl.get('pendencias', [])):
        raise ValueError('Previa nao bloqueada por RC4')
    ident = item.get('identidade', {})
    if not (ident.get('id') is None and ident.get('revisao_sha256') is None
            and isinstance(ident.get('nome'), str) and ident['nome'].strip()
            and re.fullmatch(r'm(?:0[1-9]|1[0-9]|2[0-5])', ident.get('modulo', ''))):
        raise ValueError('Identidade de previa inconsistente')
    source = item.get('fonte', {})
    compat = item.get('compatibilidade', {})
    if (source.get('fonte_id') is not None or source.get('publicacao_id') is not None
            or compat.get('edicao') is not None or compat.get('ruleset') is not None):
        raise ValueError('Previa tentando promover fonte ou edicao')
    ref = row.get('rastreio_historico', {})
    original = ref.get('id_historico')
    path = ref.get('arquivo')
    pointer = ref.get('ponteiro')
    if (not all(isinstance(x, str) for x in (original, path, pointer))
            or original != path + '#' + pointer or not pointer.startswith('/')
            or not path.endswith('.json')):
        raise ValueError('Localizador historico inconsistente')
    expected_anchor = hashlib.sha256((row['livro'] + '|' + path + '|' + pointer).encode()).hexdigest()
    if ident.get('ancora_id') != expected_anchor:
        raise ValueError('Ancora historica adulterada')
    return row


def filtrar_registros(registros, *, livro=None, modulo=None, categoria=None, texto='',
                     offset=0, limite=25):
    """Filtra registros previamente gerados, inclusive testes sintéticos sem /mnt/data."""
    if livro is not None and livro not in CODES:
        raise ValueError('Livro desconhecido')
    if modulo is not None and not re.fullmatch(r'm(?:0[1-9]|1[0-9]|2[0-5])', modulo):
        raise ValueError('Modulo invalido')
    if categoria is not None and not re.fullmatch(r'[A-Za-z][A-Za-z0-9]{0,79}', categoria):
        raise ValueError('Categoria invalida')
    if not isinstance(texto, str) or len(texto) > 120 or not isinstance(offset, int) \
            or not isinstance(limite, int) or not 0 <= offset <= 1000000 or not 1 <= limite <= MAX_RESULTS:
        raise ValueError('Filtros de consulta invalidos')
    encontrados = []
    visitados = 0
    ids = set()
    for row in registros:
        visitados += 1
        if visitados > 10000:
            raise ValueError('Limite de consulta excedido')
        row = validar_item(row)
        key = row['item_candidato']['identidade']['ancora_id']
        if key in ids:
            raise ValueError('Ancora historica duplicada')
        ids.add(key)
        i = row['item_candidato']['identidade']
        if livro is not None and row['livro'] != livro:
            continue
        if modulo is not None and i['modulo'] != modulo:
            continue
        if categoria is not None and i['subtipo'] != categoria:
            continue
        if texto and normalizar(texto) not in normalizar(i['nome']):
            continue
        encontrados.append({'livro': row['livro'], 'modulo': i['modulo'],
                            'categoria': i['subtipo'], 'nome': i['nome'],
                            'ancora_id': key,
                            'referencia_historica': row['rastreio_historico']['id_historico'],
                            'valido_contrato_oficial': False, 'bloquear_importacao': True})
    encontrados.sort(key=lambda v: (v['livro'], v['modulo'], normalizar(v['nome']), v['ancora_id']))
    return {'formato': 'hub-consulta-consultiva-privada/1.0',
            'total_linhas_validadas': visitados, 'total_correspondencias': len(encontrados),
            'offset': offset, 'limite': limite, 'retornados': encontrados[offset:offset+limite],
            'sha256_conferido': False, 'bloquear_importacao': True,
            'homologacao_tecnica': False, 'persistencia': False,
            'execucao_mecanica': False}


def consultar(arquivo, *, livro=None, modulo=None, categoria=None, texto='', offset=0,
             limite=25, sha256=None):
    path = privado(arquivo, True)
    if sha256 is not None and not re.fullmatch(r'[0-9a-f]{64}', sha256):
        raise ValueError('Hash esperado invalido')
    digest = hashlib.sha256()
    registros = []
    with path.open('rb') as fp:
        for raw in fp:
            digest.update(raw)
            if len(raw) > 256 * 1024:
                raise ValueError('Limite de linha excedido')
            registros.append(json.loads(raw))
            if len(registros) > 10000:
                raise ValueError('Limite de consulta excedido')
    if sha256 is not None and digest.hexdigest() != sha256:
        raise ValueError('Arquivo de previa alterado')
    result = filtrar_registros(registros, livro=livro, modulo=modulo, categoria=categoria,
                              texto=texto, offset=offset, limite=limite)
    result['sha256_conferido'] = sha256 is not None
    # O indice multipagina exige o MESMO par (arquivo SHA, filtros).
    # Sem hash esperado: uso avulso antigo continua possivel, mas sem agregacao.
    result['consulta_id'] = (identidade_consulta(
        sha256, livro=livro, modulo=modulo, categoria=categoria, texto=texto)
        if sha256 is not None else None)
    return result


def guardar(resultado, saida):
    dest = privado(saida, False)
    # EXCL impede sobreposicao e O_NOFOLLOW reforca a verificacao dos symlinks.
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, 'O_NOFOLLOW', 0)
    fd = os.open(dest, flags, stat.S_IRUSR | stat.S_IWUSR)
    with os.fdopen(fd, 'w', encoding='utf-8') as file:
        json.dump(resultado, file, ensure_ascii=False, indent=2)
        file.write('\n')
    return dest


if __name__ == '__main__':
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument('--entrada', required=True)
    a.add_argument('--saida', required=True)
    a.add_argument('--livro')
    a.add_argument('--modulo')
    a.add_argument('--categoria')
    a.add_argument('--texto', default='')
    a.add_argument('--offset', type=int, default=0)
    a.add_argument('--limite', type=int, default=25)
    a.add_argument('--sha256')
    x = a.parse_args()
    try:
        r = consultar(x.entrada, livro=x.livro, modulo=x.modulo,
                      categoria=x.categoria, texto=x.texto, offset=x.offset,
                      limite=x.limite, sha256=x.sha256)
        guardar(r, x.saida)
    except (ValueError, KeyError, TypeError, OSError, UnicodeError, json.JSONDecodeError):
        a.exit(1, 'Consulta recusada: entrada privada, filtros ou integridade inconsistentes.\n')
    print(json.dumps({k:r[k] for k in ('formato','total_linhas_validadas','total_correspondencias',
                                    'offset','limite','sha256_conferido','bloquear_importacao',
                                    'persistencia','execucao_mecanica')}, ensure_ascii=False))

