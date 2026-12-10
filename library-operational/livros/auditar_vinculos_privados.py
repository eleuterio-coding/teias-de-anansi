"""Auditoria de links EXPLICITOS em residuais dos seis ZIPs privados.

Apenas evidencia interna, nunca classifica automaticamente nem importa.
Requer hashes/manifesto do preflight e grava exclusivamente /mnt/data (0600).
"""
import argparse
import hashlib
import json
import os
import re
import stat
import zipfile
from collections import Counter, defaultdict
from contextlib import ExitStack
from pathlib import Path

from consultar_previa_privada import CODES, privado, validar_item
from previa_consultiva_privada import validar_escopo
from segmentar_residuais_privados import AUXILIARES, _validar_ancora

CATEGORIES = {'baseitem': 11, 'item': 120, 'object': 13, 'reward': 20, 'table': 1}
MAX_RECORDS = 5000
MAX_LINE = 1024 * 1024
MAX_PROPERTY_REFS = 256


def _ref_explicita(raw):
    """Exige nome/abreviatura E codigo de publicacao; nome isolado nao vale."""
    if not isinstance(raw, str) or not 1 < len(raw) <= 256 or raw.count('|') != 1:
        return None
    token, source = raw.split('|')
    return (token, source) if token and source in CODES else None


def _historico_auxiliar(row):
    if (not isinstance(row, dict) or row.get('formato') != 'hub-auxiliar-privado/1.0'
            or row.get('livro') not in CODES or row.get('categoria') not in AUXILIARES
            or row.get('papel') != AUXILIARES[row['categoria']]
            or row.get('entidade_modular') is not False or row.get('importacao') is not False
            or row.get('rc4_bloqueado') is not True):
        raise ValueError('Definicao auxiliar fora do contrato')
    historico = row.get('localizador_historico')
    if not isinstance(historico, str) or historico.count('#') != 1:
        raise ValueError('Rastreio auxiliar invalido')
    path, pointer = historico.split('#')
    fake = {'partition': 'entidade_candidata', 'id': historico,
            'path': path, 'pointer': pointer}
    if _validar_ancora(row['livro'], fake) != row.get('ancora_id'):
        raise ValueError('Ancora auxiliar divergente')
    return row['livro'], historico


def auditar_vinculos(arquivos, previas, auxiliares, *, esperado=None):
    """Usa so chaves estruturais e correspondencias UNICAS do mesmo lote.

    A saida nunca contem payload editorial ou classificacao promovida.
    """
    if not isinstance(arquivos, dict) or set(arquivos) != set(CODES):
        raise ValueError('Seis particoes do lote exigidas')
    conhecidos = {}
    for row in previas:
        validar_item(row)
        key = (row['livro'], row['rastreio_historico']['id_historico'])
        if key in conhecidos:
            raise ValueError('Previa duplicada')
        conhecidos[key] = row['item_candidato']['identidade']['modulo']
    aux = {}
    for row in auxiliares:
        key = _historico_auxiliar(row)
        if key in conhecidos or key in aux:
            raise ValueError('Auxiliar duplicado ou promovido')
        aux[key] = row['categoria']
    raw = {}
    for code in CODES:
        for r in arquivos[code]:
            anchor = _validar_ancora(code, r)
            key = (code, r['id'])
            if key in raw:
                raise ValueError('Registro historico duplicado')
            if not isinstance(r.get('data'), dict) or not isinstance(r.get('category'), str):
                raise ValueError('Registro sem campos estruturais')
            raw[key] = (r, anchor)
            if len(raw) > MAX_RECORDS:
                raise ValueError('Lote excede o limite')
    if not (set(conhecidos) <= set(raw) and set(aux) <= set(raw)):
        raise ValueError('Previa ou auxiliar sem registro original verificado')
    for key, cat in aux.items():
        if raw[key][0]['category'] != cat:
            raise ValueError('Categoria auxiliar divergente do ZIP')
    definicoes = defaultdict(list)
    bases = defaultdict(list)
    for key, (r, anchor) in raw.items():
        data = r['data']
        code = key[0]
        if key in aux and aux[key] in ('itemType', 'itemProperty'):
            abbr, source = data.get('abbreviation'), data.get('source')
            if isinstance(abbr, str) and source == code and abbr:
                definicoes[(aux[key], abbr, source)].append((code, anchor))
        if key in conhecidos and r['category'] == 'baseitem':
            name, source = data.get('name'), data.get('source')
            if isinstance(name, str) and name and source == code:
                bases[(name, source)].append((code, anchor))
    pendentes = []
    contagem = Counter()
    categorias = Counter()
    tipos = Counter()
    for (code, historico), (r, anchor) in raw.items():
        if (code, historico) in conhecidos or (code, historico) in aux:
            continue
        cat = r['category']
        if cat not in CATEGORIES:
            raise ValueError('Categoria residual inesperada')
        categorias[cat] += 1
        evidencias, conflitos = [], []
        vinculos_vistos = set()
        data = r['data']

        def adicionar(campo, tipo, indice, value):
            ref = _ref_explicita(value)
            if ref is None:
                return
            encontrados = indice.get((tipo, *ref), []) if tipo != 'baseitem' else indice.get(ref, [])
            if len(encontrados) == 1:
                livro_alvo, ancora_alvo = encontrados[0]
                identidade = (campo, tipo, livro_alvo, ancora_alvo)
                if identidade not in vinculos_vistos:
                    vinculos_vistos.add(identidade)
                    evidencias.append({'campo': campo, 'tipo': tipo,
                                       'livro_destino': livro_alvo, 'ancora_destino': ancora_alvo})
                    tipos[tipo] += 1
            elif len(encontrados) > 1:
                conflitos.append(campo)

        adicionar('type', 'itemType', definicoes, data.get('type'))
        adicionar('baseItem', 'baseitem', bases, data.get('baseItem'))
        propriedades = data.get('property')
        if isinstance(propriedades, list):
            # Nunca omitir silenciosamente referencias posicionadas apos a 32a.
            # Exceder o limite estrutural aborta o lote em vez de truncar provas.
            if len(propriedades) > MAX_PROPERTY_REFS:
                raise ValueError('Lista de propriedades excede limite estrutural')
            for v in propriedades:
                adicionar('property', 'itemProperty', definicoes, v)
        if evidencias:
            contagem['com_vinculos'] += 1
        if conflitos:
            contagem['com_conflitos'] += 1
        pendentes.append({
            'formato': 'hub-auditoria-vinculos-privados/1.0',
            'livro': code, 'categoria': cat, 'ancora_id': anchor,
            'referencia_historica': historico,
            'vinculos': evidencias, 'conflitos': sorted(set(conflitos)),
            'modulo_proposto': None, 'homologacao': False,
            'importacao': False, 'rc4_bloqueado': True
        })
    pendentes.sort(key=lambda row: (row['livro'], row['categoria'], row['ancora_id']))
    resumo = {
        'formato': 'hub-resumo-vinculos-residuais/1.0',
        'candidatos_anteriores': len(conhecidos),
        'auxiliares_preservados': len(aux),
        'residuais_auditados': len(pendentes),
        'por_categoria': dict(sorted(categorias.items())),
        'com_vinculos': contagem['com_vinculos'],
        'com_conflitos': contagem['com_conflitos'],
        'vinculos_por_tipo': dict(sorted(tipos.items())),
        'novas_classificacoes_homologadas': 0,
        'importacao': False, 'persistencia': False,
        'execucao_mecanica': False, 'rc4_bloqueado': True
    }
    if esperado is not None:
        if (len(conhecidos) != esperado['previas'] or len(aux) != esperado['auxiliares']
                or len(pendentes) != esperado['residuais']
                or (esperado.get('categorias') is not None and
                    dict(categorias) != esperado['categorias'])):
            raise ValueError('Contagens do checkpoint divergentes')
    resumo['lotes_residuais'] = lotear_residuais(pendentes)
    return pendentes, resumo


def lotear_residuais(pendentes, tamanho=25):
    """Produz lotes deterministas sem nomes/editorial ou promocao de entidades.

    O resultado e um manifesto PRIVADO de contagens e digests; nao prova
    fidelidade documental sem os seis arquivos e seus SHA-256 originais.
    """
    if (type(tamanho) is not int or not 1 <= tamanho <= 100
            or not isinstance(pendentes, list) or len(pendentes) > 165):
        raise ValueError('Tamanho ou volume de lote invalido')
    vistos = set()
    for row in pendentes:
        if (not isinstance(row, dict)
                or row.get('formato') != 'hub-auditoria-vinculos-privados/1.0'
                or row.get('livro') not in CODES
                or row.get('categoria') not in CATEGORIES
                or not isinstance(row.get('ancora_id'), str)
                or not re.fullmatch('[0-9a-f]{64}', row['ancora_id'])
                or not isinstance(row.get('vinculos'), list)
                or not isinstance(row.get('conflitos'), list)
                or row.get('modulo_proposto') is not None
                or row.get('homologacao') is not False
                or row.get('importacao') is not False
                or row.get('rc4_bloqueado') is not True):
            raise ValueError('Registro de lote fora do contrato nao homologado')
        key = (row['livro'], row['ancora_id'])
        if key in vistos:
            raise ValueError('Ancora repetida entre lotes')
        vistos.add(key)
    lotes = []
    for inicio in range(0, len(pendentes), tamanho):
        parte = pendentes[inicio:inicio+tamanho]
        digest = hashlib.sha256('\n'.join(
            row['livro'] + '|' + row['ancora_id'] for row in parte
        ).encode('utf-8')).hexdigest()
        lotes.append({
            'lote': len(lotes) + 1, 'inicio': inicio, 'quantidade': len(parte),
            'por_categoria': dict(sorted(Counter(
                row['categoria'] for row in parte).items())),
            'com_vinculos': sum(bool(row['vinculos']) for row in parte),
            'com_conflitos': sum(bool(row['conflitos']) for row in parte),
            'digest_ancoras': digest, 'classificacoes_homologadas': 0,
            'importacao': False, 'rc4_bloqueado': True
        })
    return lotes


def _jsonl_privado(path, limite):
    found = []
    with privado(path, True).open('rb') as src:
        for line in src:
            if len(line) > MAX_LINE or len(found) >= limite:
                raise ValueError('Linha ou quantidade excede o limite privado')
            found.append(json.loads(line))
    return found


def _abrir_saida(path):
    name = privado(path, False)
    fd = os.open(name, os.O_WRONLY | os.O_CREAT | os.O_EXCL |
                 getattr(os, 'O_NOFOLLOW', 0), stat.S_IRUSR | stat.S_IWUSR)
    return name, os.fdopen(fd, 'w', encoding='utf-8')


def executar(*, manifesto, preflight, politica, taxonomia, previa, sha_previa,
             auxiliares, saida_vinculos, saida_resumo):
    entries = validar_escopo(manifesto, preflight, politica, taxonomia)
    if not isinstance(sha_previa, str) or not re.fullmatch('[0-9a-f]{64}', sha_previa):
        raise ValueError('SHA privado da previa exigido')
    prev_path = privado(previa, True)
    if hashlib.sha256(prev_path.read_bytes()).hexdigest() != sha_previa:
        raise ValueError('Previa privada diferente do SHA esperado')
    ps = _jsonl_privado(previa, 4191)
    ax = _jsonl_privado(auxiliares, 47)
    arquivos = {}
    with ExitStack() as stack:
        for code in CODES:
            path = Path(entries[code]['arquivo'])
            if (not path.is_absolute() or path.is_symlink()
                    or not path.resolve().is_relative_to(Path('/mnt/data').resolve())
                    or not path.is_file() or path.suffix.lower() != '.zip'
                    or path.stat().st_size > 256 * 1024 * 1024):
                raise ValueError('ZIP privado indisponivel ou invalido')
            digest = hashlib.sha256()
            with path.open('rb') as src:
                for chunk in iter(lambda: src.read(1024 * 1024), b''):
                    digest.update(chunk)
            if digest.hexdigest() != entries[code]['sha256']:
                raise ValueError('ZIP alterado depois do preflight')
            zipf = stack.enter_context(zipfile.ZipFile(path))
            try:
                info = zipf.getinfo('entidades-candidatas.jsonl')
            except KeyError as e:
                raise ValueError('ZIP sem entidades historicas') from e
            if info.file_size > 64 * 1024 * 1024:
                raise ValueError('Lista de entidades grande demais')
            registros = []
            with zipf.open(info) as src:
                for line in src:
                    if len(line) > MAX_LINE or len(registros) >= MAX_RECORDS:
                        raise ValueError('Entidades do ZIP excedem limites')
                    registros.append(json.loads(line))
            arquivos[code] = registros
    pendentes, resumo = auditar_vinculos(
        arquivos, ps, ax,
        esperado={'previas': 4191, 'auxiliares': 47, 'residuais': 165,
                  'categorias': CATEGORIES})
    destinos = [privado(saida_vinculos, False), privado(saida_resumo, False)]
    if destinos[0] == destinos[1]:
        raise ValueError('Destinos duplicados')
    criados = []
    try:
        path, arq = _abrir_saida(destinos[0])
        criados.append(path)
        with arq:
            for row in pendentes:
                arq.write(json.dumps(row, ensure_ascii=False, separators=(',', ':')) + '\n')
        path, arq = _abrir_saida(destinos[1])
        criados.append(path)
        with arq:
            json.dump(resumo, arq, ensure_ascii=False, indent=2)
            arq.write('\n')
    except BaseException:
        for path in criados:
            path.unlink(missing_ok=True)
        raise
    return resumo


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('manifesto', 'preflight', 'politica', 'taxonomia',
                 'previa', 'sha-previa', 'auxiliares',
                 'saida-vinculos', 'saida-resumo'):
        parser.add_argument('--' + name, required=True)
    kwargs = {k.replace('-', '_'): v for k, v in vars(parser.parse_args()).items()}
    try:
        resultado = executar(**kwargs)
    except (ValueError, TypeError, KeyError, OSError, zipfile.BadZipFile,
            json.JSONDecodeError) as exc:
        parser.exit(1, 'Auditoria recusada: ' + str(exc) + '\n')
    print(json.dumps(resultado, ensure_ascii=False))
