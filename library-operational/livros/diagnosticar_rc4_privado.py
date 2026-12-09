"""Diagnostico RC4 somente-leitura para seis pacotes privados; jamais importa registros."""
import argparse
import hashlib
import json
import zipfile
from pathlib import Path

CODES = ("XPHB", "XDMG", "XMM", "XGE", "TCE", "MTF")


def diagnosticar(manifesto, preflight, output=None):
    manifest = json.loads(Path(manifesto).read_text(encoding="utf-8"))
    previous = json.loads(Path(preflight).read_text(encoding="utf-8"))
    result = previous.get("resultado", previous)
    if (previous.get("exit_code", 0) != 0 or result.get("formato") != "hub-resultado-triagem/1.0"
            or result.get("admitidos") != 0 or result.get("bloquear_importacao") is not True
            or result.get("homologado") is not False):
        raise ValueError("Preflight oficial nao confirmado")
    entries = manifest.get("arquivos", [])
    rows = result.get("resultados", [])
    if (manifest.get("formato") != "hub-triagem-privada/1.0"
            or not (len(entries) == len(rows) == len(CODES))
            or {e.get("codigo") for e in entries} != set(CODES)
            or {r.get("codigo") for r in rows} != set(CODES)):
        raise ValueError("Lote privado incompleto ou duplicado")
    index = {r["codigo"]: r for r in rows}
    summaries = []
    for entry in entries:
        code = entry["codigo"]
        row = index[code]
        if (entry.get("sha256") != row.get("sha256") or not row.get("digest_esperado_conferido")
                or row.get("bloquear_importacao") is not True or row.get("admitido") is not False):
            raise ValueError("Integridade do lote nao comprovada")
        path = Path(entry["arquivo"]).resolve(strict=True)
        if not path.is_file() or path.suffix.lower() != ".zip":
            raise ValueError("ZIP privado invalido")
        with zipfile.ZipFile(path) as archive:
            names = set(archive.namelist())
            if not {"rc4/diagnostico.json", "rc4/selo.json", "manifesto.json"} <= names:
                raise ValueError("Metadados RC4 incompletos")
            diag = json.loads(archive.read("rc4/diagnostico.json"))
            seal = json.loads(archive.read("rc4/selo.json"))
            meta = json.loads(archive.read("manifesto.json"))
            files = seal.get("files")
            if not isinstance(files, dict) or not files:
                raise ValueError("Selo RC4 sem arquivos")
            for name, digest in files.items():
                if name not in names or hashlib.sha256(archive.read(name)).hexdigest() != digest:
                    raise ValueError("Divergencia de selo RC4")
            if diag != meta.get("rc4") or diag.get("scope", {}).get("publication") != code:
                raise ValueError("Manifesto e diagnostico RC4 divergentes")
            summary = {
                "codigo": code,
                "selo_rc4_interno_valido": True,
                "status_plano": diag.get("planStatus"),
                "snapshot_input": diag.get("snapshotInput"),
                "release_integrity": diag.get("releaseIntegrity"),
                "edicao": diag.get("scope", {}).get("edition"),
                "quantidade_bloqueada": diag.get("operations", {}).get("bloqueado"),
                "erros_codificados": ["escopo_contrato_incompativel" if "Escopo/contrato" in msg
                                      else "contrato_local_ausente" if "contrato local" in msg
                                      else "revisao_1_9_bloqueada" if "Revisão 1.9" in msg
                                      else "outro_erro" for msg in diag.get("errors", [])],
                "liberado_para_importacao": False,
            }
            summaries.append(summary)
    output_data = {
        "formato": "hub-diagnostico-rc4-privado/1.0",
        "total": len(summaries),
        "selos_internos_validos": sum(x["selo_rc4_interno_valido"] for x in summaries),
        "pacotes_bloqueados": sum(x["status_plano"] == "bloqueado" for x in summaries),
        "snapshot_ausente": sum(x["snapshot_input"] == "ausente" for x in summaries),
        "release_integrity_divergente": sum(x["release_integrity"] == "divergente" for x in summaries),
        "liberado_para_importacao": False,
        "gravacao_persistente_realizada": False,
        "pacotes": summaries,
    }
    if output:
        Path(output).write_text(json.dumps(output_data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return output_data


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifesto", required=True)
    parser.add_argument("--preflight", required=True)
    parser.add_argument("--saida")
    args = parser.parse_args()
    try:
        data = diagnosticar(args.manifesto, args.preflight, args.saida)
    except (ValueError, OSError, KeyError, zipfile.BadZipFile, TypeError):
        parser.exit(1, "Diagnostico RC4 recusado: preflight, manifesto ou selo inconsistente.\n")
    print(json.dumps({k: v for k, v in data.items() if k != "pacotes"}, ensure_ascii=False))
