// Biblioteca experimental: somente fixtures do contrato PT-BR. Sem Firebase e sem rede.
import {readFileSync,writeFileSync,renameSync,mkdirSync,rmSync,statSync,existsSync,rmdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {validarPacote,canonico} from '../../contrato-livros/validar.mjs';
const exigir=(v,m)=>{if(!v)throw Error(m)};
const sha=b=>createHash('sha256').update(b).digest('hex');
const max=32*1024*1024,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const key=(...a)=>JSON.stringify(a);
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
const eq=(a,b)=>canonico(a).equals(canonico(b));
const empty=()=>({formato:'hub-biblioteca-experimental/1.0',geracao:0,eventos:[],bloquear_importacao:true});
function envelope(s){return {estado:s,sha256:sha(canonico(s))}}
function pacote(bytes,documentos){
 const copia=Buffer.from(bytes), docs=new Map();
 exigir(documentos instanceof Map,'documentos externos obrigatórios');
 const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(copia));
 exigir(Array.isArray(p.fontes)&&p.fontes.length<=100,'fontes inválidas');
 for(const f of p.fontes){const b=documentos.get(f.id);exigir(b instanceof Uint8Array&&b.length<=65536,'fixture documental ausente ou grande');docs.set(f.id,Buffer.from(b))}
 const r=validarPacote(copia,docs);
 return {digest:r.sha256,pacote:copia.toString('base64'),documentos:p.fontes.map(f=>({id:f.id,bytes:docs.get(f.id).toString('base64')}))};
}
function abrirPacote(x){
 const b=Buffer.from(x.pacote,'base64'),d=new Map(x.documentos.map(f=>[f.id,Buffer.from(f.bytes,'base64')]));
 exigir(eq(pacote(b,d),x),'pacote armazenado divergente');
 return JSON.parse(b);
}
function reconstruir(s,{comVinculos=false}={}){
 exigir(s.formato==='hub-biblioteca-experimental/1.0'&&s.bloquear_importacao===true&&Array.isArray(s.eventos)&&s.eventos.length<=200&&s.geracao===s.eventos.length,'estado inválido');
 const vinculos=new Map(),catalogo=new Map(),historico=new Map(),fontes=new Map(),publicacoes=new Map(),pilhas=new Map([['biblioteca',[]],['regras_da_casa',[]]]);
 for(const [indice,e] of s.eventos.entries()){
  exigir(pilhas.has(e.camada),'camada inválida');const pilha=pilhas.get(e.camada);
  if(e.acao==='reverter'){exigir(pilha.length&&pilha.at(-1).digest===e.alvo,'reversão inválida');pilha.pop();continue}
  exigir(e.acao==='registrar','evento inválido');
  const p=abrirPacote(e.dados);exigir(p.camada===e.camada,'camada divergente');
  for(const f of p.fontes){
   const fk=key(e.camada,f.id),pk=key(e.camada,f.publicacao_id),old=fontes.get(fk),pub=publicacoes.get(pk);
   exigir(!old||eq(old,f),'conflito de fonte: '+f.id);
   exigir(!pub||pub.sistema===f.sistema,'conflito de sistema da publicação');
   fontes.set(fk,f);publicacoes.set(pk,{sistema:f.sistema});
  }
  const locais=comVinculos?new Map(p.itens.map(i=>[i.identidade.id,i.identidade.revisao_sha256])):null;
  for(const i of p.itens){
   const k=key(e.camada,i.identidade.id),v=historico.get(k)??new Map(),rev=i.identidade.revisao_sha256;
   exigir(!v.has(rev)||eq(v.get(rev),i),'revisão imutável divergente');v.set(rev,i);historico.set(k,v);
   if(comVinculos&&i.relacoes.length){
    const vk=key(e.camada,i.identidade.id,rev),ocorrencias=vinculos.get(vk)??[];
    ocorrencias.push({geracao_registro:indice+1,digest_pacote:e.dados.digest,relacoes:i.relacoes.map(r=>({...r,revisao_alvo_no_pacote:r.estado==='candidato_local'?locais.get(r.alvo_id)??null:null}))});vinculos.set(vk,ocorrencias);
   }
  }
  pilha.push({digest:e.dados.digest,p});
 }
 const ativas=new Map(),publicacoesAtivas=new Map();
 for(const [camada,pilha] of pilhas)for(const {p} of pilha){
  for(const f of p.fontes){ativas.set(key(camada,f.id),{camada,...f});const k=key(camada,f.publicacao_id),a=publicacoesAtivas.get(k)??{camada,publicacao_id:f.publicacao_id,titulo:f.titulo,sistema:f.sistema,edicoes:[],fontes:[]};a.edicoes=[...new Set([...a.edicoes,...f.edicoes])].sort();a.fontes=[...new Set([...a.fontes,f.id])].sort();publicacoesAtivas.set(k,a)}
  for(const i of p.itens)catalogo.set(key(camada,i.identidade.id),{camada,item:i});
 }
 const vistos=new Set(),ativos=new Set();
 function visitar(k){exigir(!ativos.has(k),'ciclo entre revisões ativas');if(vistos.has(k))return;ativos.add(k);const {camada,item:i}=catalogo.get(k);for(const r of i.relacoes.filter(r=>r.tipo==='depende_de'&&r.estado==='candidato_local')){const t=key(camada,r.alvo_id),v=catalogo.get(t);exigir(v&&eq([v.item.compatibilidade.sistema,v.item.compatibilidade.ruleset,v.item.compatibilidade.edicao],[i.compatibilidade.sistema,i.compatibilidade.ruleset,i.compatibilidade.edicao]),'dependência ativa incompatível');visitar(t)}ativos.delete(k);vistos.add(k)}
 for(const k of catalogo.keys())visitar(k);
 return {catalogo,historico,ativas,publicacoesAtivas,pilhas,vinculos};
}
function read(path){
 exigir(statSync(path).size<=max,'armazenamento excede limite');
 const b=readFileSync(path),v=JSON.parse(b);exigir(Buffer.from(b).equals(canonico(v))&&hex(v.sha256)&&v.sha256===sha(canonico(v.estado)),'integridade do armazenamento');
 reconstruir(v.estado);return v.estado;
}
export function abrirBiblioteca(diretorio,{criar=false}={}){
 const dir=resolve(diretorio),path=join(dir,'biblioteca.json'),lock=join(dir,'.escrita');
 if(criar){mkdirSync(dir,{recursive:false,mode:0o700});writeFileSync(path,canonico(envelope(empty())),{flag:'wx',mode:0o600})}
 read(path);
 const transacao=fn=>{mkdirSync(lock,{mode:0o700});let temp;
 try{const s=read(path),r=fn(s);if(!r.alterado)return r;reconstruir(s);const bytes=canonico(envelope(s));exigir(bytes.length<=max,'armazenamento excede limite');temp=join(dir,'.tmp-'+randomUUID());writeFileSync(temp,bytes,{flag:'wx',mode:0o600,flush:true});renameSync(temp,path);return r}finally{if(temp&&existsSync(temp))rmSync(temp);rmdirSync(lock)}};
 function registrar(bytes,documentos,geracaoEsperada){
  const dados=pacote(bytes,documentos),p=abrirPacote(dados);
  return transacao(s=>{exigir(Number.isSafeInteger(geracaoEsperada)&&s.geracao===geracaoEsperada,'conflito de geração');const a=reconstruir(s);
   const contagem={novos:0,inalterados:0,revisoes:0};
   for(const i of p.itens){const old=a.catalogo.get(key(p.camada,i.identidade.id))?.item;if(!old)contagem.novos++;else if(old.identidade.revisao_sha256===i.identidade.revisao_sha256)contagem.inalterados++;else contagem.revisoes++}
   if(a.pilhas.get(p.camada).some(x=>x.digest===dados.digest)&&contagem.inalterados===p.itens.length)return {alterado:false,geracao:s.geracao,...contagem,bloquear_importacao:true};
   s.eventos.push({acao:'registrar',camada:p.camada,dados});s.geracao++;return {alterado:true,geracao:s.geracao,...contagem,bloquear_importacao:true};
  });
 }
 function reverter(camada,geracaoEsperada,digestEsperado){return transacao(s=>{exigir(s.geracao===geracaoEsperada,'conflito de geração');const pilha=reconstruir(s).pilhas.get(camada);exigir(pilha?.length&&pilha.at(-1).digest===digestEsperado,'alvo de reversão divergente');s.eventos.push({acao:'reverter',camada,alvo:digestEsperado});s.geracao++;return {alterado:true,geracao:s.geracao,bloquear_importacao:true}})}
 function consulta({camada='biblioteca',sistema='',edicao='',publicacao='',modulo='',busca='',offset=0,limite=25}={}){
  exigir(['biblioteca','regras_da_casa'].includes(camada)&&[sistema,edicao,publicacao,modulo,busca].every(v=>typeof v==='string'&&v.length<=256)&&Number.isSafeInteger(offset)&&offset>=0&&Number.isSafeInteger(limite)&&limite>=1&&limite<=100,'filtros inválidos');
  const s=read(path),a=reconstruir(s),q=norm(busca);
  const rows=[...a.catalogo.values()].filter(v=>v.camada===camada).map(({item:i})=>({id:i.identidade.id,revisao:i.identidade.revisao_sha256,nome:i.identidade.nome,aliases:i.identidade.aliases,modulo:i.identidade.modulo,sistema:i.compatibilidade.sistema,edicao:i.compatibilidade.edicao,publicacao:i.fonte.publicacao_id,fonte:i.fonte.fonte_id,localizadores:i.fonte.localizadores,resumo:i.conteudo.resumo,pendencias:i.controle.pendencias,relacoes_pendentes:i.relacoes.filter(r=>r.estado==='pendente').length,bloquear_importacao:true})).filter(i=>(!sistema||i.sistema===sistema)&&(!edicao||i.edicao===edicao)&&(!publicacao||i.publicacao===publicacao)&&(!modulo||i.modulo===modulo)&&norm([i.nome,...i.aliases,i.resumo,i.id].join(' ')).includes(q)).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR')||a.id.localeCompare(b.id));
  return {geracao:s.geracao,total:rows.length,itens:rows.slice(offset,offset+limite),publicacoes:[...a.publicacoesAtivas.values()].filter(p=>p.camada===camada),fontes:[...a.ativas.values()].filter(f=>f.camada===camada),ultimo_digest:a.pilhas.get(camada).at(-1)?.digest??null,bloquear_importacao:true,homologado:false};
 }
 function revisoes(camada,id){exigir(['biblioteca','regras_da_casa'].includes(camada)&&hex(id),'identidade inválida');return [...(reconstruir(read(path)).historico.get(key(camada,id))?.values()??[])].map(i=>({id,revisao:i.identidade.revisao_sha256,nome:i.identidade.nome,bloquear_importacao:true}))}
 function historicoCompleto(){
  const a=reconstruir(read(path),{comVinculos:true}),rows=[];
  for(const [k,versions] of a.historico){const [camada,id]=JSON.parse(k);if(camada!=='biblioteca')continue;
   for(const [rev,item] of versions){
    // Evidência consultiva, não resolução mecânica. Uma mesma revisão de origem
    // pode ocorrer em pacotes diferentes com revisões distintas do alvo.
    const observacoes=(a.vinculos.get(key(camada,id,rev))??[]).map(o=>({...o,relacoes:o.relacoes.map(r=>{
     const atual=r.estado==='candidato_local'?a.catalogo.get(key(camada,r.alvo_id))?.item.identidade.revisao_sha256??null:null;
     const comparacao=r.estado==='pendente'?'pendente_documental':atual===null?'alvo_ausente_no_catalogo':atual===r.revisao_alvo_no_pacote?'mesma_revisao':'revisao_diferente';
     return {...r,revisao_alvo_ativa:atual,comparacao};
    })}));
    rows.push({id,revisao:rev,ativa:a.catalogo.get(k)?.item.identidade.revisao_sha256===rev,item,evidencia_relacoes:{modo:'consulta_sintetica',observacoes,homologado:false,bloquear_importacao:true}});
   }
  }return rows;
 }
 function catalogoCriacao(){
  const s=read(path),a=reconstruir(s);
  const itens=[...a.catalogo.values()].filter(v=>v.camada==='biblioteca').map(({item:i})=>({
   id:i.identidade.id,revisao:i.identidade.revisao_sha256,nome:i.identidade.nome,modulo:i.identidade.modulo,subtipo:i.identidade.subtipo,
   sistema:i.compatibilidade.sistema,ruleset:i.compatibilidade.ruleset,edicao:i.compatibilidade.edicao,
   publicacao:i.fonte.publicacao_id,fonte:i.fonte.fonte_id,localizadores:i.fonte.localizadores,
   pendencias:i.controle.pendencias,relacoes:i.relacoes,bloquear_importacao:true
  }));
  return {formato:'hub-catalogo-criacao/1.0',modo:'teste_sintetico',geracao:s.geracao,itens,bloquear_importacao:true,homologado:false};
 }
 return Object.freeze({registrar,reverter,consulta,revisoes,historicoCompleto,catalogoCriacao});
}
