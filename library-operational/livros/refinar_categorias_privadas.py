"""Somente mapeamento conservador de candidatos; não permite importação nem regras."""
TRADES = frozenset({'Trade Good', 'Trade Bar'})


def resolver_extra(code, rec, tipos=None):
    """Evidencias locais inequívocas, sem inferir por título ou ano do livro."""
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
    if cat == 'boon' and rec.get('path') == 'data/cultsboons.json' and data.get('type') == 'Demonic' and code == 'MTF':
        return 'm23', 'boon_culto_com_caminho_explicito'
    return None, 'sem_correspondencia_univoca'
