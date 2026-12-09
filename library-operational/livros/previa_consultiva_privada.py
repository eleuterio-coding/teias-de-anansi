"""Projeta metadados de seis ZIPs privados nos NOVE BLOCOS candidatos do contrato.

A PREVIA NAO e um pacote valido de importacao: campos sem evidencia ficam nulos;
nao promove fontes, nao resolve mecanicas, nao grava catalogo ou dados no backend.
Sem downloads e sem extracao de ZIP para disco.
"""
import argparse
import hashlib
import json
import os
import stat
import unicodedata
import zipfile
from collections import Counter
from refinar_categorias_privadas import resolver_extra, catalogo_progressoes
from pathlib import Path

CODES = ("XPHB", "XDMG", "XMM", "XGE", "TCE", "MTF")
# Somente mapeamento nominal preexistente no checkpoint privado, nao semantico.
MAPPING = {
    "background": "m05", "class": "m02", "classFeature": "m02",
    "facility": "m25",
    "action": "m01", "condition": "m01", "disease": "m01",
    "hazard": "m01", "sense": "m01", "skill": "m01",
    "status": "m01", "trap": "m01", "variantrule": "m01",
    "cult": "m23", "deity": "m23", "feat": "m06",
    "itemMastery": "m07", "language": "m20", "monster": "m08",
    "race": "m04", "spell": "m17", "subclass": "m03",
    "subclassFeature": "m03", "subrace": "m04", "vehicle": "m13",
}
REQUIRED_BLOCKS = ("identidade", "classificacao", "conteudo", "mecanica", "fonte",
                   "compatibilidade", "relacoes", "assets", "controle")


def _read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def validar_escopo(manifesto, preflight, politica, taxonomia):
    p = _read_json(politica)
    a = p.get("ownerDocumentaryAcceptance", {})
    reuse = p.get("privateCandidateReuse", {})
    if not (a.get("accepted") is True and set(a.get("codes", [])) == set(CODES)
            and p.get("importAllowed") is False and p.get("allowPublicBookPayload") is False
            and p.get("productionAdapter") is False and p.get("approvedSources") == []
            and reuse.get("authorized") is True and reuse.get("allowImport") is False
            and reuse.get("allowMechanicalExecution") is False):
        raise ValueError("Politica privada/operacional incompatível")
    m = _read_json(manifesto)
    raw_pf = _read_json(preflight)
    pf = raw_pf.get("resultado", raw_pf)
    rows = pf.get("resultados", [])
    if (raw_pf.get("exit_code", 0) != 0 or m.get("formato") != "hub-triagem-privada/1.0"
            or pf.get("formato") != "hub-resultado-triagem/1.0"
            or pf.get("bloquear_importacao") is not True or pf.get("homologado") is not False
            or pf.get("admitidos") != 0 or not (len(rows) == len(m.get("arquivos", [])) == 6)):
        raise ValueError("Preflight oficial invalido")
    incoming = {e.get("codigo"): e for e in m["arquivos"]}
    checked = {e.get("codigo"): e for e in rows}
    if set(incoming) != set(CODES) or set(checked) != set(CODES):
        raise ValueError("Livros faltando ou duplicados")
    for code in CODES:
        e, r = incoming[code], checked[code]
        if (e.get("sha256") != r.get("sha256") or not r.get("digest_esperado_conferido")
                or r.get("bloquear_importacao") is not True or r.get("admitido") is not False):
            raise ValueError("Manifesto ou hash divergente")
        if not Path(e.get("arquivo", "")).is_absolute():
            raise ValueError("Caminho privado nao absoluto")
    tax = _read_json(taxonomia)
    modulos = {v["id"].lower() for v in tax.get("modulos", [])}
    if tax.get("versao") != "hub-taxonomia/1.0-candidata" or not set(MAPPING.values()) <= modulos:
        raise ValueError("Taxonomia bilateral nao confere")
    return incoming


def catalogo_tipos(archives):
    """Consulta somente as definicoes historicas presentes nos mesmos ZIPs."""
    found = {}
    for code, archive in archives.items():
        for line in archive.open("entidades-candidatas.jsonl"):
            record = json.loads(line)
            if record.get("category") != "itemType":
                continue
            data = record.get("data", {})
            abbr, source, name = (data.get("abbreviation"), data.get("source"),
                                  data.get("name"))
            if not all(isinstance(v, str) and v for v in (abbr, source, name)):
                continue
            if source != code:
                continue
            key = abbr + "|" + source
            if key in found and found[key] != name:
                raise ValueError("Definicao historica de tipo conflitante")
            found[key] = name
    return found


def modulo_observado(code, record, tipos=None, progressoes=None):
    """Apenas marcadores explicitos. Atribuicoes aqui NAO homologam entidades."""
    cat, data = record["category"], record["data"]
    if cat in MAPPING:
        if cat == "facility" and not (code == "XDMG" and record.get("path") == "data/bastions.json"
                                     and data.get("source") == "XDMG"):
            return None, "bastiao_escopo_incompativel"
        return MAPPING[cat], "categoria_historica"
    if cat == "baseitem":
        weapon = data.get("weapon") is True or isinstance(data.get("weaponCategory"), str)
        armor = data.get("armor") is True
        if weapon and not armor:
            return "m10", "campo_arma_explicito"
        if armor and not weapon:
            return "m09", "campo_armadura_explicito"
        if weapon and armor:
            return None, "campos_equipamento_conflitantes"
    if cat in ("item", "itemGroup"):
        rarity = data.get("rarity")
        if rarity != "none" and isinstance(rarity, str) and rarity and (
            data.get("wondrous") is True or bool(data.get("reqAttune")) or
            isinstance(data.get("lootTables"), list) and bool(data["lootTables"])
        ):
            return "m16", "marcador_item_magico_explicito"
    if cat in ("item", "itemGroup", "baseitem") and isinstance(tipos, dict):
        raw = data.get("type")
        if isinstance(raw, str) and raw and raw in tipos:
            label = tipos[raw]
            if label == "Mount" or label.startswith("Vehicle ("):
                return "m13", "tipo_veiculo_no_pacote"
            if label in {"Instrument", "Artisan's Tools", "Gaming Set", "Tool"}:
                return "m12", "tipo_ferramenta_no_pacote"
            if label in {"Adventuring Gear", "Food and Drink"}:
                return "m11", "tipo_equipamento_no_pacote"
    if cat == "optionalfeature" and data.get("isClassFeatureVariant") is True and (
        isinstance(data.get("featureType"), list) and bool(data["featureType"])
    ):
        return "m02", "variante_classe_explicita"
    if cat == "legendaryGroup" and record.get("path") == "data/bestiary/legendarygroups.json" and (
        isinstance(data.get("regionalEffects"), list) or
        isinstance(data.get("lairActions"), list)
    ):
        return "m08", "grupo_bestiario_explicito"
    candidato, evidencia_extra = resolver_extra(code, record, tipos, progressoes)
    if candidato is not None:
        return candidato, evidencia_extra
    return None, "categoria_sem_modulo_inequivoco"


def projetar_registro(code, record, tipos=None, progressoes=None):
    if not isinstance(record, dict) or record.get("partition") != "entidade_candidata":
        raise ValueError("Registro nao e entidade candidata")
    for key in ("id", "path", "pointer", "category", "data", "selection"):
        if key not in record:
            raise ValueError("Registro sem campo estrutural " + key)
    cat, data = record["category"], record["data"]
    if not isinstance(cat, str) or not isinstance(data, dict):
        raise ValueError("Formato invalido de categoria ou dados")
    modulo, evidencia = modulo_observado(code, record, tipos, progressoes)
    if modulo is None:
        return None, evidencia
    name = data.get("name")
    if not isinstance(name, str) or not name.strip():
        return None, "nome_ausente"
    for key in ("id", "path", "pointer", "selection"):
        if not isinstance(record[key], str) or not record[key]:
            return None, "localizador_historico_invalido"
    path, pointer = record["path"], record["pointer"]
    if record["id"] != path + "#" + pointer or not pointer.startswith("/") or not path.endswith(".json"):
        return None, "localizador_historico_inconsistente"
    raw_page = data.get("page")
    page = raw_page if type(raw_page) is int and raw_page > 0 else None
    old_source = data.get("source")
    old_source = old_source if isinstance(old_source, str) and old_source else None
    name = unicodedata.normalize("NFC", name.strip())
    anchor = hashlib.sha256((code + "|" + path + "|" + pointer).encode("utf-8")).hexdigest()
    # Não preencher idLogico/revisao com valores inventados ou versao inferida.
    item = {
        "identidade": {"id": None, "revisao_sha256": None, "ancora_id": anchor,
                       "nome": name, "nome_original": None, "aliases": [], "slug": None,
                       "modulo": modulo, "subtipo": cat},
        "classificacao": {"categorias": [cat], "tags": [], "status": None, "natureza": None},
        "conteudo": {"resumo": None, "descricao": None,
                     "texto_integral": None, "localizador_ids": []},
        "mecanica": {"automacao": {"nivel": "bloqueada", "escopo": "nenhum",
                                   "operacoes_externas": [], "justificativa": "somente consulta estrutural"},
                     "dados_especificos": []},
        "fonte": {"fonte_id": None, "publicacao_id": None,
                  "localizadores": [{"id": "historico", "pagina_pdf": None,
                                    "pagina_original": None, "ancora": pointer}]},
        "compatibilidade": {"sistema": "dnd5e", "ruleset": None,
                            "edicao": None, "setting": None},
        "relacoes": [], "assets": [],
        "controle": {"completo": False, "revisao_manual": True,
                     "pendencias": ["fonte_documental_nao_confirmada", "edicao_nao_confirmada",
                                    "revisao_logica_nao_calculavel", "localizador_pdf_ausente",
                                    "conteudo_nao_convertido", "mecanicas_nao_convertidas",
                                    "relacoes_nao_reconciliadas", "rc4_bloqueado"],
                     "bloquear_importacao": True},
    }
    assert tuple(item) == REQUIRED_BLOCKS
    # Metadados legados fora do item contratual. Página é índice informado, não página PDF.
    return {"formato": "hub-previa-consultiva/1.0", "livro": code,
            "rastreio_historico": {"arquivo": path, "ponteiro": pointer,
                                    "id_historico": record["id"], "fonte_tag_legada": old_source,
                                    "pagina_reportada": page, "selecao": record["selection"]},
            "evidencia_modulo": evidencia,
            "item_candidato": item, "valido_contrato_oficial": False,
            "bloquear_importacao": True}, None


def validar_destinos_privados(saida, resumo):
    # Resolve symlinks e '..', e impede que um caminho lexical /mnt/data/..
    # grave fora do diretorio privado. Nao segue symlink de arquivo preexistente.
    private_root = Path("/mnt/data").resolve(strict=False)
    outputs = [Path(s).resolve(strict=False) for s in (saida, resumo)]
    if outputs[0] == outputs[1] or any(x.exists() for x in outputs):
        raise ValueError("Destino preexistente ou duplicado")
    for x in outputs:
        if not x.is_relative_to(private_root) or x == private_root:
            raise ValueError("Saida deve ficar na area privada /mnt/data")
        if not x.parent.is_dir() or x.parent.is_symlink():
            raise ValueError("Diretorio privado de saida deve existir")
    return outputs


def executar(manifesto, preflight, politica, taxonomia, saida, resumo):
    paths = validar_escopo(manifesto, preflight, politica, taxonomia)
    outputs = validar_destinos_privados(saida, resumo)
    counts, issues = Counter(), Counter()
    hashes = set()
    # Escrita estritamente fora do repositório publico e em arquivos privados novos.
    fd = os.open(outputs[0], os.O_WRONLY | os.O_CREAT | os.O_EXCL, stat.S_IRUSR | stat.S_IWUSR)
    try:
        from contextlib import ExitStack
        with os.fdopen(fd, "w", encoding="utf-8") as target, ExitStack() as stack:
            archives = {}
            for code in CODES:
                entry = paths[code]
                file = Path(entry["arquivo"]).resolve(strict=True)
                if file.suffix.lower() != ".zip" or not file.is_relative_to(Path("/mnt/data")):
                    raise ValueError("ZIP deve estar na area privada")
                digest = hashlib.sha256()
                with file.open("rb") as source:
                    for chunk in iter(lambda: source.read(1048576), b""):
                        digest.update(chunk)
                if digest.hexdigest() != entry["sha256"]:
                    raise ValueError("ZIP alterado depois do preflight")
                archives[code] = stack.enter_context(zipfile.ZipFile(file))
            tipos = catalogo_tipos(archives)
            progressoes = catalogo_progressoes(archives)
            for code in CODES:
                archive = archives[code]
                if "entidades-candidatas.jsonl" not in archive.namelist():
                    raise ValueError("Pacote sem entidades-candidatas.jsonl")
                with archive.open("entidades-candidatas.jsonl") as raw:
                    for line in raw:
                        row = json.loads(line)
                        candidate, issue = projetar_registro(code, row, tipos, progressoes)
                        counts["total"] += 1
                        if issue:
                            issues[issue] += 1
                            continue
                        anchor = candidate["item_candidato"]["identidade"]["ancora_id"]
                        if anchor in hashes:
                            raise ValueError("Identidade candidata duplicada")
                        hashes.add(anchor)
                        target.write(json.dumps(candidate, ensure_ascii=False, separators=(",", ":")) + "\n")
                        counts["projetadas"] += 1
                        counts["livro_" + code] += 1
                        counts["modulo_" + candidate["item_candidato"]["identidade"]["modulo"]] += 1
                        counts["evidencia_" + candidate["evidencia_modulo"]] += 1
    except BaseException:
        outputs[0].unlink(missing_ok=True)
        raise
    stats = {"formato": "hub-previa-consultiva-resumo/1.0",
             "candidatas": counts["total"], "projetadas": counts["projetadas"],
             "nao_projetadas": counts["total"]-counts["projetadas"],
             "por_livro": {c: counts["livro_" + c] for c in CODES},
             "por_modulo": {k[7:]: v for k, v in sorted(counts.items()) if k.startswith("modulo_")},
             "por_evidencia": {k[10:]: v for k, v in sorted(counts.items()) if k.startswith("evidencia_")},
             "motivos_nao_projetadas": dict(sorted(issues.items())),
             "schema_bilateral_valido": False, "transformacao_consultiva": True,
             "bloquear_importacao": True, "persistencia": False,
             "conteudo_privado_fora_git": True, "regras_executaveis": False}
    # Checkpoint agregado tambem fica privado ate revisao de publicidade.
    fd = os.open(outputs[1], os.O_WRONLY | os.O_CREAT | os.O_EXCL, stat.S_IRUSR | stat.S_IWUSR)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False, indent=2)
        f.write("\n")
    return stats


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--manifesto", required=True)
    a.add_argument("--preflight", required=True)
    a.add_argument("--politica", required=True)
    a.add_argument("--taxonomia", required=True)
    a.add_argument("--saida", required=True)
    a.add_argument("--resumo", required=True)
    x = a.parse_args()
    try:
        stats = executar(x.manifesto, x.preflight, x.politica, x.taxonomia, x.saida, x.resumo)
    except (OSError, ValueError, KeyError, TypeError, zipfile.BadZipFile) as exc:
        a.exit(1, "Previa consultiva recusada: " + str(exc) + "\n")
    print(json.dumps(stats, ensure_ascii=False))
