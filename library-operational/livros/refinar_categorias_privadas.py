"""Mapeamento consultivo baseado exclusivamente em campos e vínculos internos dos ZIPs.

Não admite livros, não atribui edições nem fontes normativas e não executa regras.
"""
import json

TRADES = frozenset({'Trade Good', 'Trade Bar'})


def catalogo_progressoes(archives):
    """Liga featureType a M02/M03 apenas se um registro class/subclass o referenciar.

    Divergência entre classe e subclasse permanece None e nunca é resolvida por palpite.
    """
    found = {}
    for _code, archive in archives.items():
        for line in archive.open('entidades-candidatas.jsonl'):
            r = json.loads(line)
            kind = r.get('category')
            if kind not in ('class', 'subclass'):
                continue
            module = 'm02' if kind == 'class' else 'm03'
            data = r.get('data', {})
            for progression in data.get('optionalfeatureProgression', []) or []:
                if not isinstance(progression, dict):
                    continue
                for token in progression.get('featureType', []) or []:
                    if not isinstance(token, str) or not token:
                        continue
                    if token in found and found[token] != module:
                        found[token] = None
                    else:
                        found.setdefault(token, module)
    return found


def resolver_extra(code, rec, tipos=None, progressoes=None):
    """Retorna módulo e tipo de evidência; jamais classifica pelo nome traduzido."""
    cat = rec.get('category')
    data = rec.get('data', {})
    if not isinstance(data, dict):
        return None, 'dados_invalidos'
    if cat in ('item', 'itemGroup', 'baseitem') and isinstance(tipos, dict):
        t = data.get('type')
        label = tipos.get(t) if isinstance(t, str) else None
        if label in TRADES:
            return 'm14', 'tipo_comercial_documentado'
        if label == 'Tack and Harness':
            return 'm13', 'tipo_arreio_documentado'
        if label == 'Spellcasting Focus':
            return 'm11', 'tipo_foco_documentado'
        if label == 'Shield':
            return 'm09', 'tipo_escudo_documentado'
    # Tipos explicitamente associados a itens mágicos e raridade declarada. Não
    # converter tipos auxiliares, artefatos sem fonte ou itens sem raridade.
    if cat in ("item", "itemGroup") and code == "XDMG" and isinstance(tipos, dict):
        raw = data.get("type")
        label = tipos.get(raw) if isinstance(raw, str) else None
        if (label in {"Potion", "Scroll", "Ring"}
                and data.get("source") == "XDMG"
                and data.get("rarity") in {"uncommon", "rare", "very rare", "legendary", "varies"}):
            return "m16", "tipo_item_magico_e_raridade_explicitos"
    if cat == 'optionalfeature':
        classes = set()
        for pre in data.get('prerequisite') or []:
            if not isinstance(pre, dict):
                continue
            level = pre.get('level')
            cls = level.get('class') if isinstance(level, dict) else None
            name = cls.get('name') if isinstance(cls, dict) else None
            if isinstance(name, str) and name.strip():
                classes.add(name.strip())
        if len(classes) == 1 and isinstance(data.get('featureType'), list) and data['featureType']:
            return 'm02', 'pre_requisito_classe_explicito'
        types = data.get('featureType')
        if isinstance(types, list) and types and isinstance(progressoes, dict):
            modules = {progressoes.get(token) for token in types if isinstance(token, str)}
            if len(modules) == 1 and None not in modules:
                value = modules.pop()
                if value in ('m02', 'm03'):
                    return value, 'progressao_classe_subclasse_no_pacote'
    if (cat == 'boon' and rec.get('path') == 'data/cultsboons.json'
            and data.get('type') == 'Demonic' and code == 'MTF'):
        return 'm23', 'boon_culto_com_caminho_explicito'
    return None, 'sem_correspondencia_univoca'
