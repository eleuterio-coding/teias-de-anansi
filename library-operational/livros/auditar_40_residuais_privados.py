"""Auditoria estrutural conservadora e determinista para 40 residuais.

Somente registros e dicionarios internos previamente verificados dos seis ZIPs.
Este modulo nunca importa, publica, homologa ou executa regras. Retornos não
incluem nomes, descrições, textos, valores editoriais ou localizadores crus.
"""
from collections import Counter
import hashlib
import re

LIVROS = frozenset({'XPHB', 'XDMG', 'XMM', 'XGE', 'TCE', 'MTF'})
MAGICAS = frozenset({'common', 'uncommon', 'rare', 'very rare', 'legendary', 'artifact'})


def _ancora(livro, row):
    if not isinstance(row, dict) or not isinstance(row.get('path'), str) or not isinstance(row.get('pointer'), str):
        raise ValueError('localizador_ausente')
    path, pointer = row['path'], row['pointer']
    if (row.get('partition') != 'entidade_candidata'
            or not path.startswith('data/') or not path.endswith('.json')
            or not pointer.startswith('/') or row.get('id') != path+'#'+pointer):
        raise ValueError('localizador_invalido')
    return hashlib.sha256((livro+'|'+path+'|'+pointer).encode('utf-8')).hexdigest()


REF_SUBCLASSE = re.compile(r"\{@subclassFeature ([^|{}]+)\|([^|{}]+)\|([A-Z0-9]+)\|([^|{}]+)\|([A-Z0-9]+)\|([0-9]+)\}")


def _vinculo_subclasse_confirmado(notes, features, livro):
    """Exige referência estruturada unica e registro-alvo único no mesmo ZIP."""
    if not isinstance(notes, list) or not isinstance(features, (list, tuple)):
        return False
    matches = set()
    for note in notes:
        if isinstance(note, str):
            matches.update(REF_SUBCLASSE.findall(note))
    if len(matches) != 1:
        return False
    name, cls, cls_src, subcls, subcls_src, level = next(iter(matches))
    if cls_src != livro or subcls_src != livro or int(level) < 1:
        return False
    targets = [r for r in features if isinstance(r,dict)
               and r.get('category') == 'subclassFeature' and isinstance(r.get('data'),dict)
               and r['data'].get('name') == name
               and r['data'].get('className') == cls
               and r['data'].get('classSource') == livro
               and r['data'].get('subclassShortName') == subcls
               and r['data'].get('subclassSource') == livro
               and r['data'].get('source') == livro
               and r['data'].get('level') == int(level)]
    return len(targets) == 1


def auditar_um(livro, row, tipos, features=()):
    """Classifica somente a natureza documental; proposta de módulo não é aceite.

    Retorna objeto sanitizado incluindo motivo do bloqueio. Identidade derivada de
    fonte+âncora: nenhuma string original dos ZIPs sai da função.
    """
    if livro not in LIVROS:
        raise ValueError('livro_nao_autorizado')
    sha = _ancora(livro, row)
    d = row.get('data')
    if not isinstance(d, dict) or d.get('source') != livro or not isinstance(d.get('name'), str) or not d['name'].strip():
        raise ValueError('identidade_ou_fonte_inconsistente')
    cat = row.get('category')
    if not isinstance(tipos, dict):
        raise ValueError('catalogo_ausente')
    tipo, natureza, vinculo, proposta, ressalva = d.get('type'), None, None, None, None
    if cat == 'reward' and row['path'] == 'data/rewards.json':
        if livro == 'XDMG' and tipo in ('Charm', 'Blessing'):
            natureza, vinculo = 'recompensa_sobrenatural', 'reward_type_explicito_'+tipo.lower()
        elif livro == 'MTF' and tipo == 'Other':
            natureza, vinculo = 'recompensa_outros', 'reward_type_other_explicito'
        ressalva = 'nenhum_modulo_de_recompensas_autonomo_inequivoco'
    elif cat == 'object' and row['path'] == 'data/objects.json':
        if livro == 'XDMG' and d.get('objectType') == 'SW' and type(d.get('ac')) is int and type(d.get('hp')) is int and d['hp'] > 0:
            natureza, vinculo = 'objeto_SW_com_estatisticas', 'objectType_SW_ac_hp_explicitos'
            ressalva = 'objeto_nao_equivale_automaticamente_a_arma_ou_criatura'
        elif livro == 'TCE' and d.get('objectType') == 'U':
            if _vinculo_subclasse_confirmado(d.get('entries'), features, livro):
                natureza, vinculo = 'objeto_associado_caracteristica_subclasse', 'referencia_subclassFeature_unica_TCE'
                ressalva = 'vinculo_com_m03_nao_confere_identidade_modular_de_objeto'
    elif cat == 'item' and row['path'] == 'data/items.json':
        if livro == 'XGE' and d.get('tier') in ('minor','major') and d.get('rarity') in MAGICAS:
            natureza,vinculo,proposta = 'item_magico_indicado','tier_e_raridade_explicitos','m16'
            ressalva = 'proposta_estrutural_nao_promovida'
        elif livro == 'XMM' and d.get('rarity') == 'unknown (magic)' and isinstance(tipo,str) and tipo:
            natureza,vinculo,proposta = 'item_magico_indicado','raridade_literal_magic','m16'
            ressalva = 'proposta_estrutural_nao_promovida'
        elif livro == 'MTF' and d.get('rarity') == 'none' and tipo == 'G' and d.get('miscTags') == ['TT']:
            sections = d.get('entries')
            if isinstance(sections,list) and len(sections)==1:
                table=sections[0]
                if (isinstance(table,dict) and table.get('type')=='table'
                        and table.get('colLabels')==['d8','Trinket']
                        and isinstance(table.get('rows'),list) and len(table['rows'])==8):
                    natureza,vinculo,proposta = 'tabela_bugiganga','tabela_d8_tag_TT','m15'
                    ressalva = 'proposta_estrutural_nao_promovida'
        elif (livro == 'XPHB' and d.get('rarity')=='none' and d.get('weaponCategory') in ('simple','martial')
              and isinstance(tipo,str) and tipos.get(tipo+'|'+livro) == 'Melee Weapon'
              and isinstance(d.get('dmg1'),str) and re.fullmatch(r'[1-9][0-9]*d[1-9][0-9]*',d['dmg1'])
              and isinstance(d.get('dmgType'),str) and d['dmgType']):
            natureza,vinculo = 'arma_descrita_sem_categoria_de_inventario','marcadores_arma_sem_prova_equipamento_independente'
            ressalva = 'origem_de_habilidade_ou_arma_geral_nao_resolvida'
    elif cat == 'table' and row['path']=='data/tables.json' and livro=='MTF':
        cols, lines = d.get('colLabels'),d.get('rows')
        if cols == ['d20','Oddity'] and isinstance(lines,list) and len(lines)==20:
            natureza,vinculo = 'tabela_narrativa_d20','colunas_d20_oddity_20_linhas'
            ressalva = 'tabela_nao_possui_modulo_taxonomico_inequivoco'
    if natureza is None:
        natureza,vinculo,ressalva='nao_determinada','sem_prova_especifica','faltam_marcadores_inequivocos'
    return {'livro':livro, 'categoria':cat, 'ancora_sha256':sha,
            'natureza_documental':natureza,'evidencia':vinculo,
            'proposta_modulo_nao_aplicada':proposta,
            'motivo_bloqueio_modular':ressalva,
            'modulo_efetivo':None,'homologacao':False,'importacao':False,'publicacao':False}


def auditar_lote(items, tipos, features, *, esperado=40):
    if not isinstance(items,list) or len(items)>165 or len(items)!=esperado:
        raise ValueError('quantidade_residual_nao_confere')
    seen=set();rows=[]
    for livro,row in items:
        result=auditar_um(livro,row,tipos,features)
        key=(result['livro'],result['ancora_sha256'])
        if key in seen:raise ValueError('duplicata_de_identidade')
        seen.add(key);rows.append(result)
    rows.sort(key=lambda x:(x['livro'],x['categoria'],x['ancora_sha256']))
    cnt=Counter(x['natureza_documental'] for x in rows)
    proposals=Counter(x['proposta_modulo_nao_aplicada'] for x in rows if x['proposta_modulo_nao_aplicada'])
    return rows, {'formato':'hub-auditoria-40-residuais/1.0',
                  'total':len(rows),'por_natureza':dict(sorted(cnt.items())),
                  'propostas_modulares_nao_promovidas':dict(sorted(proposals.items())),
                  'novas_classificacoes_efetivas':0,'importacao':False,
                  'homologacao':False,'publicacao':False}
