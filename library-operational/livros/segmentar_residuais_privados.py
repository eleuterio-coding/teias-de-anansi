"""Classifica SOMENTE residuais de uma prévia privada anterior em 3 grupos.

Grupos: fonte auxiliar (não entidade); novo candidato consultivo sustentado por
marcador interno; pendência que permanece sem classificação. Não importa, não
altera livros, não executa regras ou grava em backend.
"""
import argparse
import hashlib
import json
import os
import stat
import zipfile
from collections import Counter
from contextlib import ExitStack
from pathlib import Path

from previa_consultiva_privada import (CODES, validar_escopo, catalogo_tipos,
                                      catalogo_progressoes, projetar_registro)
from consultar_previa_privada import validar_item, privado

AUXILIARES = {"itemType": "definicao_tipo", "itemProperty": "definicao_propriedade",
              "itemTypeAdditionalEntries": "complemento_tipo"}


def _abrir_destino(p):
    """Cria só arquivos novos sob /mnt/data, sem follow de link e com permissão 0600."""
    path = privado(p, False)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL |
                 getattr(os, "O_NOFOLLOW", 0), stat.S_IRUSR | stat.S_IWUSR)
    return os.fdopen(fd, 'w', encoding='utf-8')


def _validar_ancora(code, row):
    if (row.get('partition') != 'entidade_candidata' or
            not isinstance(row.get('id'), str) or
            not isinstance(row.get('path'), str) or
            not isinstance(row.get('pointer'), str) or
            row['id'] != row['path'] + '#' + row['pointer'] or
            not row['path'].endswith('.json') or not row['pointer'].startswith('/')):
        raise ValueError('Localizador de residual inconsistente')
    return hashlib.sha256((code + '|' + row['path'] + '|' + row['pointer']).encode()).hexdigest()


def executar(*, manifesto, preflight, politica, taxonomia, previa,
             saida_novas, saida_aux, saida_relatorio):
    entries = validar_escopo(manifesto, preflight, politica, taxonomia)
    old = privado(previa, True)
    output_paths = [privado(x, False) for x in (saida_novas, saida_aux, saida_relatorio)]
    if len(set(output_paths)) != 3:
        raise ValueError('Destinos privados duplicados')
    known = set()
    with old.open('rb') as fh:
        for raw in fh:
            row = validar_item(json.loads(raw))
            key = (row['livro'], row['rastreio_historico']['id_historico'])
            if key in known:
                raise ValueError('Duplicidade na previa anterior')
            known.add(key)
    if len(known) != 4147:
        raise ValueError('Checkpoint 19.5 não confere')
    summary = Counter()
    pending = Counter()
    new, auxiliary, unresolved = [], [], []
    with ExitStack() as stack:
        archives = {}
        for code in CODES:
            file = Path(entries[code]['arquivo'])
            root = Path('/mnt/data').resolve()
            if (not file.is_absolute() or '..' in file.parts or file.is_symlink()
                    or not file.resolve().is_relative_to(root) or not file.is_file()
                    or file.suffix.lower() != '.zip' or file.stat().st_size > 256*1024*1024):
                raise ValueError('Entrada ZIP fora da area privada ou do limite')
            digest = hashlib.sha256()
            with file.open('rb') as fp:
                for chunk in iter(lambda: fp.read(1024*1024), b''):
                    digest.update(chunk)
            if digest.hexdigest() != entries[code]['sha256']:
                raise ValueError('ZIP alterado desde o preflight')
            archives[code] = stack.enter_context(zipfile.ZipFile(file))
        types = catalogo_tipos(archives)
        progressions = catalogo_progressoes(archives)
        for code in CODES:
            with archives[code].open('entidades-candidatas.jsonl') as source:
                for raw in source:
                    record = json.loads(raw)
                    key = (code, record.get('id'))
                    if key in known:
                        continue
                    summary['residuais'] += 1
                    anchor = _validar_ancora(code, record)
                    category = record.get('category')
                    if category in AUXILIARES:
                        summary['auxiliares'] += 1
                        summary['aux_' + category] += 1
                        auxiliary.append({'formato':'hub-auxiliar-privado/1.0','livro':code,
                                          'categoria':category,'papel':AUXILIARES[category],
                                          'ancora_id':anchor,'localizador_historico':record['id'],
                                          'entidade_modular':False,'importacao':False,
                                          'rc4_bloqueado':True})
                        continue
                    candidate, issue = projetar_registro(code, record, types, progressions)
                    if candidate is None:
                        summary['pendentes'] += 1
                        pending[category] += 1
                        unresolved.append({'livro':code,'categoria':category,
                                           'ancora_id':anchor,'razao':issue,
                                           'rc4_bloqueado':True})
                        continue
                    if candidate['item_candidato']['identidade']['ancora_id'] != anchor:
                        raise ValueError('Ancora transformada divergente')
                    validar_item(candidate)
                    summary['novas'] += 1
                    summary['novo_' + candidate['evidencia_modulo']] += 1
                    new.append(candidate)
    if summary['residuais'] != 256 or summary['novas'] + summary['auxiliares'] + summary['pendentes'] != 256:
        raise ValueError('Particao residual nao fechou')
    result = {
        'formato':'hub-segmentacao-residuais-19.6/1.0',
        'base':4147, 'residuais_anteriores':256,
        'novos_candidatos_consultivos':summary['novas'],
        'definicoes_auxiliares':summary['auxiliares'],
        'conteudos_ainda_ambiguos':summary['pendentes'],
        'candidatos_totais':4147+summary['novas'],
        'entidades_originalmente_observadas':4403,
        'auxiliares_por_categoria':{cat:summary['aux_'+cat] for cat in AUXILIARES},
        'pendencias_por_categoria':dict(sorted(pending.items())),
        'evidencias_novas':{k[5:]:v for k,v in summary.items() if k.startswith('novo_')},
        'importacao':False,'persistencia':False,'rc4_bloqueado':True,
        'homologacao_normativa':False,'conteudo_privado_no_git':False,
    }
    created = []
    try:
        for path, rows in ((saida_novas,new),(saida_aux,auxiliary)):
            with _abrir_destino(path) as out:
                created.append(Path(path))
                for row in rows:
                    out.write(json.dumps(row,ensure_ascii=False,separators=(',',':'))+'\n')
        with _abrir_destino(saida_relatorio) as out:
            created.append(Path(saida_relatorio))
            json.dump(result,out,ensure_ascii=False,indent=2);out.write('\n')
    except BaseException:
        for path in created:
            path.unlink(missing_ok=True)
        raise
    return result


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    for name in ('manifesto','preflight','politica','taxonomia','previa','saida-novas','saida-aux','saida-relatorio'):
        ap.add_argument('--'+name,required=True)
    args=vars(ap.parse_args())
    args={key.replace('-','_'):value for key,value in args.items()}
    try:
        result=executar(**args)
    except (ValueError, KeyError, TypeError, OSError, zipfile.BadZipFile, json.JSONDecodeError) as ex:
        ap.exit(1,'Segmentacao recusada: '+str(ex)+'\n')
    print(json.dumps(result,ensure_ascii=False))
