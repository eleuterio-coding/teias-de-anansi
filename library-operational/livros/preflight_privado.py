"""Triagem técnica privada dos ZIPs personalizados: não admite nem extrai conteúdo."""
import argparse
import hashlib
import json
import re
import stat
import unicodedata
import zipfile
import zlib
import lzma
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[2]
MAX_FILE = 256 * 1024 * 1024
MAX_EXPANDED = 512 * 1024 * 1024
MAX_MEMBER = 128 * 1024 * 1024
MAX_ENTRIES = 10000

def preflight(codigo, arquivo, esperado=None):
    policy = json.loads((ROOT / "SOURCE-POLICY.json").read_text(encoding="utf-8"))
    reuse = policy["privateCandidateReuse"]
    if (codigo not in reuse["allowedCodes"] or not reuse["authorized"]
            or policy["approvedSources"] or policy["importAllowed"]
            or reuse["allowNormativeAdmission"] or reuse["allowPublicBookPayload"]):
        raise ValueError("Escopo de triagem inválido")
    if esperado is not None and not re.fullmatch(r"[a-f0-9]{64}", esperado):
        raise ValueError("SHA-256 esperado inválido")
    path = Path(arquivo).resolve(strict=True)
    if path.is_relative_to(ROOT) or not path.is_file():
        raise ValueError("Arquivo privado externo ao repositório obrigatório")
    try:
        with path.open("rb") as fp:
            def digest():
                fp.seek(0)
                h = hashlib.sha256()
                size = 0
                for block in iter(lambda: fp.read(1024 * 1024), b""):
                    size += len(block)
                    if size > MAX_FILE:
                        raise ValueError("Arquivo excede limite técnico")
                    h.update(block)
                return h.hexdigest(), size

            sha, size = digest()
            if esperado is not None and sha != esperado:
                raise ValueError("SHA-256 divergente")
            fp.seek(0)
            with zipfile.ZipFile(fp) as z:
                entries = z.infolist()
                if not (1 <= len(entries) <= MAX_ENTRIES):
                    raise ValueError("Quantidade de entradas inválida")
                names = set()
                total = 0
                count = 0
                for e in entries:
                    name = e.orig_filename
                    posix = PurePosixPath(name)
                    key = unicodedata.normalize("NFC", name.rstrip("/")).casefold()
                    mode = (e.external_attr >> 16) & 0xFFFF
                    if (not key or "\\" in name or ":" in name or "\0" in name
                            or posix.is_absolute() or any(p in ("", ".", "..") for p in name.rstrip("/").split("/"))
                            or key in names or stat.S_IFMT(mode) not in (0, stat.S_IFREG, stat.S_IFDIR)
                            or e.flag_bits & 1):
                        raise ValueError("Entrada ZIP insegura ou duplicada")
                    names.add(key)
                    if e.is_dir():
                        if e.file_size:
                            raise ValueError("Diretório ZIP inválido")
                        continue
                    if e.file_size > MAX_MEMBER or total + e.file_size > MAX_EXPANDED:
                        raise ValueError("Limite descompactado excedido")
                    count += 1
                    actual = 0
                    with z.open(e) as member:
                        for block in iter(lambda: member.read(1024 * 1024), b""):
                            actual += len(block)
                            if actual > e.file_size:
                                raise ValueError("Tamanho ZIP divergente")
                    if actual != e.file_size:
                        raise ValueError("Tamanho ZIP divergente")
                    total += actual
                if count == 0:
                    raise ValueError("ZIP sem arquivos")
            if digest() != (sha, size):
                raise ValueError("Arquivo mudou durante a triagem")
    except (OSError, zipfile.BadZipFile, NotImplementedError, RuntimeError, EOFError, zlib.error, lzma.LZMAError) as exc:
        raise ValueError("Falha de leitura ou integridade ZIP") from exc
    return {"codigo": codigo, "sha256": sha, "bytes": size, "arquivos_zip": count,
            "bytes_descompactados": total, "digest_esperado_conferido": esperado is not None,
            "estado": "triagem_zip_integridade", "admitido": False, "homologado": False,
            "bloquear_importacao": True, "fidelidade_documental": "pendente",
            "execucao_mecanica": "bloqueada"}

def preflight_lote(manifesto):
    """Manifesto privado explícito; não descobre, importa ou admite arquivos."""
    path = Path(manifesto).resolve(strict=True)
    if path.is_relative_to(ROOT) or not path.is_file():
        raise ValueError("Manifesto privado externo ao repositório obrigatório")
    with path.open("rb") as fp:
        raw = fp.read(65537)
    if len(raw) > 65536:
        raise ValueError("Manifesto excede limite")
    def unique(pairs):
        result = {}
        for k, v in pairs:
            if k in result:
                raise ValueError("Chave duplicada no manifesto")
            result[k] = v
        return result
    manifest = json.loads(raw, object_pairs_hook=unique)
    codes = json.loads((ROOT / "SOURCE-POLICY.json").read_text(encoding="utf-8"))["privateCandidateReuse"]["allowedCodes"]
    if (not isinstance(manifest, dict) or set(manifest) != {"formato", "arquivos"}
            or manifest["formato"] != "hub-triagem-privada/1.0"
            or not isinstance(manifest["arquivos"], list)
            or not 1 <= len(manifest["arquivos"]) <= len(codes)):
        raise ValueError("Manifesto de triagem inválido")
    seen, digests, paths, rows = set(), set(), set(), []
    for entry in manifest["arquivos"]:
        if (not isinstance(entry, dict) or set(entry) != {"codigo", "arquivo", "sha256"}
                or not all(isinstance(v, str) for v in entry.values())):
            raise ValueError("Entrada de manifesto inválida")
        code, file, expected = entry["codigo"], Path(entry["arquivo"]), entry["sha256"]
        if code not in codes or code in seen or expected in digests or not file.is_absolute():
            raise ValueError("Código, digest ou caminho de lote inválido ou duplicado")
        resolved = file.resolve(strict=True)
        if resolved in paths:
            raise ValueError("Arquivo repetido no lote")
        rows.append(preflight(code, resolved, expected))
        seen.add(code)
        digests.add(expected)
        paths.add(resolved)
    return {"formato": "hub-resultado-triagem/1.0", "resultados": rows,
            "codigos_nao_apresentados": [code for code in codes if code not in seen],
            "admitidos": 0, "homologado": False, "bloquear_importacao": True}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("codigo", nargs="?")
    parser.add_argument("arquivo", nargs="?")
    parser.add_argument("--lote")
    parser.add_argument("--sha256")
    args = parser.parse_args()
    try:
        if args.lote is not None:
            if args.codigo is not None or args.arquivo is not None or args.sha256 is not None:
                raise ValueError("Use somente --lote")
            result = preflight_lote(args.lote)
        else:
            if args.codigo is None or args.arquivo is None:
                raise ValueError("Código e arquivo obrigatórios")
            result = preflight(args.codigo, args.arquivo, args.sha256)
    except (ValueError, OSError):
        parser.exit(1, "Triagem recusada; verifique o arquivo privado e os limites técnicos.\n")
    print(json.dumps(result, ensure_ascii=False))
