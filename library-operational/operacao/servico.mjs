// Serviço Node de laboratório. Não é servidor HTTP nem autenticação Firebase.
// Somente o harness confiável emite sessões; cliente nunca informa papel, catálogo ou dono.
import {readFileSync,writeFileSync,mkdirSync,renameSync,rmSync,rmdirSync,statSync} from 'node:fs';
import {resolve,join,sep} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {contextoFixado,mesmoContexto} from '../../contrato-operacao/contexto.mjs';
import {validarFicha,entidadesDisponiveis,escopos,lerValoresMesa} from '../personagens/core.mjs';
import {criarOrganizador} from '../combate/core.mjs';
import {novo,alterar,consultar,vinculoConsultivo} from '../casa/core.mjs';
const check=(v,m)=>{if(!v)throw Error(m)};
const clone=structuredClone,hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const exact=(o,ks)=>check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k)),'Campos não autorizados');
const id=v=>check(typeof v==='string'&&/^[a-z0-9][a-z0-9._-]{0,79}$/.test(v),'Identificador inválido');
const camps=['teste-campanha-a','teste-campanha-b'];
const initial=()=>({membros:[{uid:'teste-mestre',campanha:camps[0],papel:'dm',ativo:true},{uid:'teste-mestre',campanha:camps[1],papel:'dm',ativo:true},{uid:'teste-jogador-a',campanha:camps[0],papel:'player',ativo:true},{uid:'teste-jogador-b',campanha:camps[1],papel:'player',ativo:true},{uid:'teste-jogador-c',campanha:camps[0],papel:'player',ativo:true}],contextos:[],fichas:[],sessoes:[]});
const scope=x=>({sistema:x.sistema,ruleset:x.ruleset,edicao:x.edicao});
const latest=x=>x.revisoes.at(-1);
function membro(s,uid,camp,master=false){const m=s.membros.find(m=>m.uid===uid&&m.campanha===camp&&m.ativo===true);check(m&&(!master||m.papel==='dm'),'Vínculo de campanha negado');return m}
function ctx(s,camp,k){const x=s.contextos.find(x=>x.campanha===camp&&x.id===k);check(x,'Contexto inexistente');return x}
function current(x,geracao){check(x.catalogo.geracao===geracao,'Catálogo desatualizado: abra novo contexto explicitamente')}
const link=x=>vinculoConsultivo(x.regras,x.catalogo,{campanha:x.campanha,...x.escopo},x.escopo);
const meta=x=>contextoFixado(x.campanha,x.escopo,x.catalogo,x.regras.geracao);
function readFicha(s,m,k){const f=s.fichas.find(f=>f.campanha===m.campanha&&f.id===k);check(f&&(m.papel==='dm'||f.dono===m.uid),'Ficha ausente ou acesso negado');return f}
function readSessao(s,camp,k){const b=s.sessoes.find(b=>b.campanha===camp&&b.id===k);check(b,'Sessão inexistente');return b}
// Prévia calculada exclusivamente a partir da revisão e do combate persistidos.
function reconciliar(s,b,x,m,api,combatente,geracao_catalogo){
 check(b.encerrado===true&&!b.estado.motor.combat.round,'Encerre o combate antes de reconciliar');
 current(x,geracao_catalogo);check(mesmoContexto(b.meta,meta(x)),'Regras da Casa revisadas: reconciliação bloqueada');
 const t=b.transferencias.find(t=>t.combatente===combatente);check(t,'Combatente sem ficha persistida');
 check(!b.reconciliacoes?.some(r=>r.combatente===combatente),'Combatente já reconciliado');
 check(b.transferencias.filter(v=>v.id===t.id).length===1,'Ficha vinculada a mais de um combatente');
 const f=readFicha(s,m,t.id),v=latest(f);membro(s,f.dono,b.campanha);
 check(v.numero===t.revisao&&v.contexto===x.id&&mesmoContexto(v.meta,b.meta),'Revisão de ficha desatualizada');
 const u=api.resumo(b.estado,x.catalogo).combatentes.find(u=>u.id===combatente);check(u&&u.origem==='ficha','Combatente sem ficha persistida');
 const n=clone(v.ficha),alteracoes=[],mesa=lerValoresMesa(n);
 for(const [k,id,nome] of [['pv_total','mesa-pv-total','PV total de mesa'],['pv_atual','mesa-pv-atual','PV atual de mesa']]){
  const valor=String(u[k]);if(mesa[k]!==valor){
   alteracoes.push({campo:nome,antes:mesa[k]||'Não informado',depois:valor});
   const i=n.atributos.findIndex(a=>a.id===id),a={id,nome,valor,origem:'informado'};
   if(i<0)n.atributos.push(a);else n.atributos[i]=a;
  }
 }
 const rs=u.recursos_combate??u.recursos_ficha??[],orig=n.recursos??[];
 check(rs.length===orig.length,'Recursos divergentes da ficha');
 for(const r of orig){const q=rs.find(q=>q.id===r.id);check(q&&q.nome===r.nome&&q.maximo===r.maximo&&q.origem===r.origem,'Recurso divergente da ficha');
  if(r.atual!==q.atual){alteracoes.push({campo:'Recurso: '+r.nome+' ('+r.id+')',antes:r.atual+'/'+r.maximo,depois:q.atual+'/'+r.maximo});r.atual=q.atual}
 }
 const ms=u.marcadores_combate??u.marcadores_ficha??[],antes=n.marcadores??[];
 const descricao=m=>(m.tipo==='condicao'?'Condição: ':'Efeito: ')+m.nome+' · '+m.descricao;
 for(const a of antes){const q=ms.find(q=>q.id===a.id);if(!q||JSON.stringify(a)!==JSON.stringify(q))alteracoes.push({campo:'Marcador '+a.id,antes:descricao(a),depois:q?descricao(q):'Retirado'})}
 for(const q of ms)if(!antes.some(a=>a.id===q.id))alteracoes.push({campo:'Marcador '+q.id,antes:'Ausente',depois:descricao(q)});
 if(JSON.stringify(antes)!==JSON.stringify(ms)){if(ms.length)n.marcadores=clone(ms);else delete n.marcadores}
 validarFicha(n,x.catalogo);
 check(alteracoes.length>0,'Nenhuma alteração a reconciliar');
 return {f,v,n,alteracoes};
}
function apply(s,ev,api,geracao){
 const {uid,campanha,cmd,geracao_catalogo}=ev;const m=membro(s,uid,campanha);id(cmd.tipo);
 if(cmd.tipo==='contexto'){
  membro(s,uid,campanha,true);exact(cmd,['tipo','id','escopo','catalogo']);id(cmd.id);exact(cmd.escopo,['sistema','ruleset','edicao']);
  check(!s.contextos.some(x=>x.campanha===campanha&&x.id===cmd.id),'Contexto duplicado');
  const c=cmd.catalogo;check(c.geracao===geracao_catalogo,'Geração divergente');escopos(c);contextoFixado(campanha,cmd.escopo,c,0);
  s.contextos.push({id:cmd.id,campanha,escopo:clone(cmd.escopo),catalogo:clone(c),regras:novo()});return;
 }
 if(cmd.tipo==='revogar'){
  membro(s,uid,campanha,true);exact(cmd,['tipo','uid']);const target=s.membros.find(x=>x.campanha===campanha&&x.uid===cmd.uid&&x.papel==='player'&&x.ativo);check(target,'Vínculo de jogador inexistente');target.ativo=false;return;
 }
 if(cmd.tipo==='regra'){
  membro(s,uid,campanha,true);exact(cmd,['tipo','contexto','acao']);const x=ctx(s,campanha,cmd.contexto);current(x,geracao_catalogo);
  const a=cmd.acao;if(a.tipo==='cadastrar')check(JSON.stringify([a.escopo?.campanha,...Object.values(scope(a.escopo??{}))])===JSON.stringify([campanha,...Object.values(x.escopo)]),'Regra de outro contexto');
  x.regras=alterar(x.regras,x.catalogo,a,m.papel);return;
 }
 if(cmd.tipo==='ficha'){
  exact(cmd,['tipo','id','contexto','revisao_esperada','ficha']);id(cmd.id);const x=ctx(s,campanha,cmd.contexto);current(x,geracao_catalogo);
  const v=validarFicha(cmd.ficha,x.catalogo);check(JSON.stringify(scope(v.escopo))===JSON.stringify(x.escopo),'Ficha de outro escopo');
  let f=s.fichas.find(f=>f.campanha===campanha&&f.id===cmd.id);
  if(!f){check(cmd.revisao_esperada===0,'Revisão inicial divergente');f={id:cmd.id,campanha,dono:uid,revisoes:[]};s.fichas.push(f)}
  else{check(f.dono===uid||m.papel==='dm','Ficha de outro jogador');check(latest(f).numero===cmd.revisao_esperada,'Revisão de ficha desatualizada')}
  f.revisoes.push({numero:cmd.revisao_esperada+1,contexto:x.id,meta:meta(x),regras:link(x),ficha:clone(cmd.ficha)});return;
 }
 if(cmd.tipo==='sessao'){
  membro(s,uid,campanha,true);exact(cmd,['tipo','id','contexto']);id(cmd.id);const x=ctx(s,campanha,cmd.contexto);current(x,geracao_catalogo);check(!s.sessoes.some(b=>b.campanha===campanha&&b.id===cmd.id),'Sessão duplicada');
  s.sessoes.push({id:cmd.id,campanha,contexto:x.id,meta:meta(x),regras:link(x),estado:api.iniciar(x.catalogo,x.escopo),transferencias:[]});return;
 }
 if(cmd.tipo==='reconciliar'){
  membro(s,uid,campanha,true);exact(cmd,['tipo','sessao','combatente','revisao_esperada','geracao_previa','confirmado']);
  check(cmd.confirmado===true,'Confirmação explícita obrigatória');check(cmd.geracao_previa===geracao,'Prévia desatualizada');
  const b=readSessao(s,campanha,cmd.sessao),x=ctx(s,campanha,b.contexto),{f,v,n}=reconciliar(s,b,x,m,api,cmd.combatente,geracao_catalogo);
  check(v.numero===cmd.revisao_esperada,'Revisão de ficha desatualizada');
  f.revisoes.push({numero:v.numero+1,contexto:x.id,meta:meta(x),regras:link(x),ficha:n});
  (b.reconciliacoes??=[]).push({combatente:cmd.combatente,ficha:f.id,revisao_origem:v.numero,revisao_resultante:v.numero+1});return;
 }
 if(cmd.tipo==='incluir'||cmd.tipo==='acao'){
  membro(s,uid,campanha,true);const b=readSessao(s,campanha,cmd.sessao),x=ctx(s,campanha,b.contexto);
  check(!b.reconciliacoes?.length,'Sessão reconciliada: prepare nova sessão para alterar o combate');
  // Uma sessão em andamento pode terminar manualmente com o snapshot fixado.
  // Preparação/reinício/transferência exigem contexto ainda corrente.
  const vigente=()=>{current(x,geracao_catalogo);check(mesmoContexto(b.meta,meta(x)),'Regras da Casa revisadas: prepare nova sessão explicitamente')};
  if(cmd.tipo==='incluir'){
   exact(cmd,['tipo','sessao','combatente','ficha_ref']);vigente();let f=null;
   if(cmd.ficha_ref!==null){exact(cmd.ficha_ref,['id','revisao']);const r=readFicha(s,m,cmd.ficha_ref.id),v=latest(r);
    check(membro(s,r.dono,campanha)&&v.numero===cmd.ficha_ref.revisao&&v.contexto===x.id&&mesmoContexto(v.meta,b.meta),'Ficha ou contexto desatualizado');f=v.ficha;
   }
   check((cmd.combatente.origem==='ficha')===(f!==null),'Transferência exige referência de ficha persistida');
   b.estado=api.adicionar(b.estado,x.catalogo,cmd.combatente,f);
   if(b.encerrado)delete b.encerrado;
   if(f)b.transferencias.push({combatente:b.estado.motor.combat.seq,...clone(cmd.ficha_ref)});return;
  }
  exact(cmd,['tipo','sessao','acao']);if(!b.estado.motor.combat.round||cmd.acao.type==='start')vigente();
  const ativa=!!b.estado.motor.combat.round;
  b.estado=api.acao(b.estado,x.catalogo,cmd.acao);
  if(cmd.acao.type==='end'&&ativa&&!b.estado.motor.combat.round)b.encerrado=true;
  else if(b.estado.motor.combat.round||cmd.acao.type==='start')delete b.encerrado;
  b.transferencias=b.transferencias.filter(t=>b.estado.motor.combat.units.some(u=>u.id===t.combatente));return;
 }
 throw Error('Operação bloqueada');
}
export function abrirOperacao(diretorio,{biblioteca,S,E,criar=false}){
 const dir=resolve(diretorio),root=process.cwd();check(dir!==root&&!dir.startsWith(root+sep),'Diretório isolado obrigatório');
 const path=join(dir,'operacao.json'),lock=join(dir,'.escrita'),tokens=new Map(),api=criarOrganizador(S,E,validarFicha,entidadesDisponiveis,escopos),limite=8*1024*1024;
 const envelope=eventos=>({formato:'hub-operacao-fixture/1.0',eventos,sha256:hash(eventos),homologado:false,bloquear_importacao:true});
 if(criar){mkdirSync(dir,{mode:0o700});writeFileSync(path,JSON.stringify(envelope([])),{mode:0o600,flag:'wx'})}
 function read(){check(statSync(path).size<=limite,'Limite de armazenamento');const v=JSON.parse(readFileSync(path,'utf8'));exact(v,['formato','eventos','sha256','homologado','bloquear_importacao']);check(v.formato==='hub-operacao-fixture/1.0'&&v.homologado===false&&v.bloquear_importacao===true&&Array.isArray(v.eventos)&&v.eventos.length<=200&&hash(v.eventos)===v.sha256,'Integridade do histórico');const s=initial();v.eventos.forEach((ev,i)=>apply(s,ev,api,i));return {s,eventos:v.eventos}}
 read();
 // Exclusivo do harness Node, não expor este emissor a clientes.
 function sessaoFixture(uid){check(initial().membros.some(x=>x.uid===uid),'Identidade fictícia desconhecida');const token=randomUUID();tokens.set(token,uid);return token}
 function auth(token){const uid=tokens.get(token);check(uid,'Sessão inválida');return uid}
 function executar(token,campanha,geracao,comando){
  const uid=auth(token);check(camps.includes(campanha),'Campanha inválida');check(comando&&JSON.stringify(comando).length<=500000,'Comando excessivo');
  mkdirSync(lock,{mode:0o700});let temp;try{const {s,eventos}=read();membro(s,uid,campanha);check(geracao===eventos.length,'Conflito de geração');check(eventos.length<200,'Limite de eventos');
   const c=biblioteca.catalogoCriacao(),cmd=clone(comando);if(cmd.tipo==='contexto'){exact(cmd,['tipo','id','escopo']);cmd.catalogo=c}
   // Novas transferências duplicadas são recusadas antes de gerar evento; a reprodução de históricos antigos permanece compatível.
   if(cmd.tipo==='incluir'&&cmd.ficha_ref!==null&&cmd.ficha_ref?.id){
    membro(s,uid,campanha,true);const b=readSessao(s,campanha,cmd.sessao);
    check(!b.transferencias.some(t=>t.id===cmd.ficha_ref.id),'Ficha já vinculada nesta sessão: transferência duplicada');
   }
   const ev={uid,campanha,cmd,geracao_catalogo:c.geracao};apply(s,ev,api,eventos.length);const next=[...eventos,ev],bytes=JSON.stringify(envelope(next));check(Buffer.byteLength(bytes)<=limite,'Limite de armazenamento');temp=join(dir,'.tmp-'+randomUUID());writeFileSync(temp,bytes,{mode:0o600,flag:'wx',flush:true});renameSync(temp,path);temp=null;return {geracao:next.length,homologado:false,bloquear_importacao:true}
  }finally{if(temp)rmSync(temp,{force:true});rmdirSync(lock)}
 }
 function consultarCatalogo(token,campanha,filtros={}){const {s}=read();membro(s,auth(token),campanha);check(filtros&&typeof filtros==='object'&&!Array.isArray(filtros)&&Object.keys(filtros).every(k=>['camada','sistema','edicao','publicacao','modulo','busca','offset','limite'].includes(k)),'Filtros não autorizados');check(!Object.hasOwn(filtros,'camada')||filtros.camada==='biblioteca','Camada privada separada');return biblioteca.consulta({...filtros,camada:'biblioteca'})}
 function consultarEstado(token,campanha){
  const {s,eventos}=read(),m=membro(s,auth(token),campanha),geracao_catalogo=biblioteca.catalogoCriacao().geracao;
  return clone({geracao:eventos.length,geracao_catalogo,contextos:s.contextos.filter(x=>x.campanha===campanha).map(x=>({id:x.id,meta:meta(x),desatualizado:x.catalogo.geracao!==geracao_catalogo,regras:consultar(x.regras,x.catalogo,{campanha,...x.escopo}).filter(r=>m.papel==='dm'||r.ativa).map(r=>m.papel==='dm'?r:{id:r.id,atual:r.atual,ativa:true,aplicada:false})})),fichas:s.fichas.filter(f=>f.campanha===campanha&&(m.papel==='dm'||f.dono===m.uid)),sessoes:m.papel==='dm'?s.sessoes.filter(b=>b.campanha===campanha).map(b=>{const x=ctx(s,campanha,b.contexto);return {...b,resumo:api.resumo(b.estado,x.catalogo),previas_reconciliacao:b.transferencias.map(t=>{
   try{const {f,v,alteracoes}=reconciliar(s,b,x,m,api,t.combatente,geracao_catalogo);return {combatente:t.combatente,ficha:f.id,revisao:v.numero,geracao:eventos.length,alteracoes}}
   catch(e){return {combatente:t.combatente,bloqueio:e.message}}
  })}}):[],homologado:false,bloquear_importacao:true});
 }
 function consultarDados(token,campanha){
  const estado=consultarEstado(token,campanha),catalogo=biblioteca.catalogoCriacao(),projection=consultarCatalogo(token,campanha,{limite:100});
  const consistente=p=>p.geracao===catalogo.geracao&&p.total===catalogo.itens.length&&p.ultimo_digest===projection.ultimo_digest;
  check(estado.geracao_catalogo===catalogo.geracao&&consistente(projection)&&projection.total<=1000,'Catálogo mudou ou excede limite de laboratório');
  const itens=[...projection.itens];
  for(let offset=100;offset<projection.total;offset+=100){
   const pagina=consultarCatalogo(token,campanha,{limite:100,offset});
   check(consistente(pagina)&&pagina.itens.length===Math.min(100,projection.total-offset),'Catálogo mudou durante a paginação');itens.push(...pagina.itens);
  }
  const revisoes=new Map(catalogo.itens.map(i=>[i.id,i.revisao]));
  check(itens.length===projection.total&&new Set(itens.map(i=>i.id)).size===itens.length&&itens.every(i=>revisoes.get(i.id)===i.revisao),'Projeção incompleta ou inconsistente');
  return {estado,catalogo,projection:{...projection,itens}};
 }
 function consultarHistorico(token,campanha,filtro){
  exact(filtro,['tipo','offset','limite']);const {tipo,offset,limite}=filtro;
  check(['catalogo','fichas','regras','combate','operacoes'].includes(tipo)&&Number.isSafeInteger(offset)&&offset>=0&&Number.isSafeInteger(limite)&&limite>=1&&limite<=10,'Filtro de histórico inválido');
  const {s,eventos}=read(),m=membro(s,auth(token),campanha),rows=[];
  if(tipo==='catalogo')for(const v of biblioteca.historicoCompleto())rows.push({titulo:v.item.identidade.nome+' · '+v.revisao.slice(0,12)+(v.ativa?' (atual)':' (histórica)'),dados:v});
  if(tipo==='fichas')for(const f of s.fichas.filter(f=>f.campanha===campanha&&(m.papel==='dm'||f.dono===m.uid)))for(const v of f.revisoes)rows.push({titulo:f.id+' · Revisão '+v.numero+' · '+v.ficha.nome,dados:{id:f.id,dono:f.dono,...v}});
  if(['regras','combate','operacoes'].includes(tipo))membro(s,m.uid,campanha,true);
  if(tipo==='regras')for(const x of s.contextos.filter(x=>x.campanha===campanha))for(const r of x.regras.regras)for(const v of r.revisoes)rows.push({titulo:v.titulo+' · Revisão '+v.numero,dados:{contexto:x.id,id:r.id,escopo:r.escopo,ativa:r.ativa===v.numero,revisao:v}});
  if(tipo==='operacoes')eventos.forEach((ev,i)=>{if(ev.campanha===campanha)rows.push({titulo:'Operação '+(i+1)+' · '+ev.cmd.tipo,dados:{numero:i+1,...ev}})});
  if(tipo==='combate'){const past=initial();eventos.forEach((ev,i)=>{apply(past,ev,api,i);if(ev.campanha===campanha&&['sessao','incluir','acao','reconciliar'].includes(ev.cmd.tipo)){const b=readSessao(past,campanha,ev.cmd.tipo==='sessao'?ev.cmd.id:ev.cmd.sessao);rows.push({titulo:b.id+' · Operação '+(i+1)+' · '+ev.cmd.tipo,dados:clone(b)})}})}
  return clone({tipo,total:rows.length,itens:rows.slice(offset,offset+limite),geracao:eventos.length,geracao_catalogo:biblioteca.catalogoCriacao().geracao,homologado:false,bloquear_importacao:true});
 }
 return Object.freeze({sessaoFixture,executar,consultarCatalogo,consultarEstado,consultarDados,consultarHistorico});
}
