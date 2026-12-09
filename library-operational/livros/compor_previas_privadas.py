"""Compõe duas saídas CONSULTIVAS aprovadas, sem alterar originais ou importar.

A saída é um novo JSONL privado e nunca corresponde ao contrato canônico
Hub-Extractor; os bloqueios RC4 e de persistência continuam verdadeiros.
"""
import argparse
import json
import os
import stat
from pathlib import Path
from consultar_previa_privada import validar_item, privado


def validar_e_compor(anteriores, adicionais):
    """Validação integral antes da escrita e identidade contextual não duplicada."""
    vistos = set()
    ordem = []
    for rows in (anteriores, adicionais):
        for r in rows:
            validar_item(r)
            key = (r['livro'], r['rastreio_historico']['id_historico'])
            if key in vistos:
                raise ValueError('Duplicidade no catálogo composto')
            vistos.add(key)
            ordem.append(r)
    return ordem


def executar(anteriores, adicionais, saida, resumo):
    anter, novo = privado(anteriores, True), privado(adicionais, True)
    outputs = (privado(saida, False), privado(resumo, False))
    if outputs[0] == outputs[1]:
        raise ValueError('Saidas privadas duplicadas')
    with anter.open(encoding='utf-8') as f:
        rows_a = [json.loads(line) for line in f]
    with novo.open(encoding='utf-8') as f:
        rows_b = [json.loads(line) for line in f]
    if len(rows_a) != 4147 or len(rows_b) != 44:
        raise ValueError('Checkpoint 19.6 com contagem divergente')
    rows = validar_e_compor(rows_a, rows_b)
    if len(rows) != 4191:
        raise ValueError('Particao final inconsistente')
    data = {'formato':'hub-composicao-consultiva-19.6/1.0',
            'anteriores':len(rows_a),'adicionais':len(rows_b),'total':len(rows),
            'definicoes_auxiliares':47,'conteudos_ambiguos':165,
            'bloquear_importacao':True,'homologacao_normativa':False,
            'persistencia':False,'execucao_mecanica':False,'publicar_payload':False}
    created=[]
    try:
        for p, writer in ((outputs[0], 'rows'),(outputs[1], 'summary')):
            fd=os.open(p,os.O_WRONLY|os.O_CREAT|os.O_EXCL|getattr(os,'O_NOFOLLOW',0),stat.S_IRUSR|stat.S_IWUSR)
            created.append(p)
            with os.fdopen(fd,'w',encoding='utf-8') as out:
                if writer=='rows':
                    for row in rows:
                        out.write(json.dumps(row,ensure_ascii=False,separators=(',',':'))+'\n')
                else:
                    json.dump(data,out,ensure_ascii=False,indent=2);out.write('\n')
    except BaseException:
        for p in created:
            p.unlink(missing_ok=True)
        raise
    return data


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ('anteriores','adicionais','saida','resumo'):
        p.add_argument('--'+arg,required=True)
    args=p.parse_args()
    try:
        result=executar(**vars(args))
    except (OSError, ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
        p.exit(1,'Composicao recusada: '+str(exc)+'\n')
    print(json.dumps(result,ensure_ascii=False))
