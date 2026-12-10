"""Produtor de fixture sintética. Não extrai livros nem admite fontes reais."""
import hashlib,json,unicodedata
from pathlib import Path
def canonico(v):
    return json.dumps(v,sort_keys=True,ensure_ascii=False,separators=(",",":"),allow_nan=False).encode("utf-8")
def hash_(v):return hashlib.sha256(v).hexdigest()
def id_logico(i):
    c=i["compatibilidade"]
    return hash_(canonico([c["sistema"],c["ruleset"],c["edicao"],i["fonte"]["publicacao_id"],i["identidade"]["ancora_id"]]))
def assinar(i):
    i["identidade"]["id"]=id_logico(i)
    i["identidade"].pop("revisao_sha256",None)
    i["identidade"]["revisao_sha256"]=hash_(canonico(i))
    return i
def gerar(destino):
    d=Path(destino);d.mkdir(parents=True,exist_ok=False)
    fontes=[];itens=[]
    for n,sistema,ruleset,edicao,modulo in [(1,"dnd5e","5e","2014","m06"),(2,"dnd5e","5.5e","2024","m06"),(3,"sistema-ficticio","outro","teste-v1","nativo-teste")]:
        fid=f"teste-fonte-{n}";pid=f"teste-publicacao-{n}"
        b=f"FIXTURE SINTÉTICA SEM REGRAS\nDocumento fictício {n}.\n".encode()
        (d/(fid+".bin")).write_bytes(b)
        fontes.append(dict(id=fid,publicacao_id=pid,titulo=f"Publicação fictícia {n}",sistema=sistema,edicoes=[edicao],idioma="pt-BR",ano_publicacao=2026,origem="fixture_sintetica",sha256=hash_(b),paginas_pdf=2,inicio_publicacao=1,fim_publicacao=2,direitos="pendente_revisao"))
        i=dict(identidade=dict(ancora_id="ancora-a",nome="Árvore de teste",nome_original="",aliases=["Árvore"],slug="arvore-de-teste",modulo=modulo,subtipo="dragonmark" if n<3 else "teste"),classificacao=dict(categorias=["Teste"],tags=["Sintético"],status="atual",natureza="sintetica"),conteudo=dict(resumo="Exemplo fictício.",descricao="Não representa regra de RPG.",texto_integral="Dados sintéticos.",localizador_ids=["l1"]),mecanica=dict(automacao=dict(nivel="bloqueada",escopo="Nenhuma execução",operacoes_externas=[],justificativa="Teste de transporte"),dados_especificos=[dict(campo="metrica",valor={"quantidade":7,"rotulo":"Ação fictícia","opcoes":[True,None,{"fracao":"1/2"}]},localizador_id="l1")]),fonte=dict(fonte_id=fid,publicacao_id=pid,localizadores=[dict(id="l1",pagina_pdf=1,pagina_original="1",ancora="Texto fictício")]),compatibilidade=dict(sistema=sistema,ruleset=ruleset,edicao=edicao,setting=""),relacoes=[],assets=[],controle=dict(completo=False,revisao_manual=True,pendencias=["Sem homologação"],bloquear_importacao=True))
        itens.append(assinar(i))
    import copy
    adicional=copy.deepcopy(itens[1]);adicional["identidade"]["ancora_id"]="ancora-b";adicional["identidade"]["nome"]="Vínculo fictício";adicional["relacoes"]=[dict(tipo="depende_de",alvo_id=itens[1]["identidade"]["id"],estado="candidato_local",motivo="Vínculo sintético",localizador_id="l1"),dict(tipo="referencia",alvo_id=None,estado="pendente",motivo="Alvo não disponível",localizador_id="l1")]
    itens.append(assinar(adicional))
    p=dict(versao="hub-extractor-livros/1.0-candidato",modo="teste_sintetico",camada="biblioteca",idioma="pt-BR",homologado=False,bloquear_importacao=True,fontes=fontes,itens=itens)
    (d/"pacote.json").write_bytes(canonico(p))
    return p
if __name__=="__main__":
    import sys
    gerar(sys.argv[1])
