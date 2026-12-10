"""Reconhece municoes e explosivos por definicao de tipo documental, sem promover modulo."""
from collections import Counter

EXPECT = {
    ('XPHB','baseitem','A|XPHB'):('Ammunition','municao','data/items-base.json'),
    ('XDMG','baseitem','AF|XDMG'):('Ammunition','municao','data/items-base.json'),
    ('XDMG','item','EXP|XDMG'):('Explosive','explosivo','data/items.json'),
}

def evidenciar_suprimento(livro,registro,tipos):
    if not isinstance(registro,dict) or not isinstance(registro.get('data'),dict):
        return None,'registro_invalido'
    d=registro['data']
    chave=(livro,registro.get('category'),d.get('type'))
    if chave not in EXPECT:return None,'tipo_sem_regra'
    rotulo,natureza,path=EXPECT[chave]
    if d.get('source')!=livro or not isinstance(tipos,dict) or tipos.get(d['type'])!=rotulo:
        return None,'tipo_ou_fonte_nao_confirmada'
    if (registro.get('partition')!='entidade_candidata'
            or registro.get('path')!=path
            or not isinstance(registro.get('pointer'),str)
            or not registro['pointer'].startswith('/')
            or registro.get('id')!=path+'#'+registro['pointer']
            or not isinstance(d.get('name'),str) or not d['name'].strip()
            or d.get('rarity')!='none'):
        return None,'localizador_ou_raridade_inconsistente'
    return {'natureza_documental':natureza,'criterio':'tipo_documental_auxiliar_explicitamente_resolvido',
            'modulo_consultivo':None,'homologado':False,'importacao':False,
            'execucao_mecanica':False,'publicacao':False},None

def resumo_suprimentos(residuais,tipos,esperado_residuais=None):
    if not isinstance(residuais,list) or len(residuais)>5000:raise ValueError('volume_invalido')
    chaves=set();provas=Counter();falhas=Counter()
    for item in residuais:
        if not isinstance(item,tuple) or len(item)!=2:raise ValueError('formato_invalido')
        livro,r=item
        if not isinstance(r,dict) or not isinstance(r.get('id'),str):raise ValueError('id_ausente')
        key=(livro,r['id'])
        if key in chaves:raise ValueError('duplicidade')
        chaves.add(key)
        prova,motivo=evidenciar_suprimento(livro,r,tipos)
        if prova:provas[prova['natureza_documental']]+=1
        elif isinstance(r.get('data'),dict) and (livro,r.get('category'),r['data'].get('type')) in EXPECT:
            falhas[motivo]+=1
    if esperado_residuais is not None and len(chaves)!=esperado_residuais:
        raise ValueError('residuais_divergentes')
    return {'formato':'hub-evidencias-suprimentos-privados/1.0','residuais_examinados':len(chaves),
        'tipos_reconhecidos':dict(sorted(provas.items())),'sem_prova':dict(sorted(falhas.items())),
        'novos_modulos':0,'homologacao':False,'importacao':False,'publicacao':False}
