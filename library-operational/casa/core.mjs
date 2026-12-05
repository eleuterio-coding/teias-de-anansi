// Registro consultivo sintético. Prioridade ordena exibição, nunca aplica efeitos.
const check=(ok,m)=>{if(!ok)throw Error(m)};
const exact=(v,ks)=>check(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k)),'Campos inesperados');
const id=v=>check(typeof v==='string'&&/^[a-z0-9][a-z0-9._-]{0,79}$/.test(v),'Identificador inválido');
const txt=(v,n)=>check(typeof v==='string'&&v.trim()&&v.length<=n&&v===v.normalize('NFC'),'Texto inválido');
const integer=(v,a,b)=>check(Number.isSafeInteger(v)&&v>=a&&v<=b,'Número inválido');
const clone=structuredClone;
export const campanhas=Object.freeze([{id:'teste-campanha-a',nome:'Campanha fictícia A'},{id:'teste-campanha-b',nome:'Campanha fictícia B'}].map(Object.freeze));
const same=(a,b)=>a.campanha===b.campanha&&a.sistema===b.sistema&&a.ruleset===b.ruleset&&a.edicao===b.edicao;
const scopeKey=x=>JSON.stringify([x.campanha,x.sistema,x.ruleset,x.edicao]);
export function contexto(c,escopo){
 check(c?.modo==='teste_sintetico'&&c.homologado===false&&c.bloquear_importacao===true&&Array.isArray(c.itens),'Catálogo sintético obrigatório');
 exact(escopo,['campanha','sistema','ruleset','edicao']);Object.values(escopo).forEach(id);
 check(campanhas.some(x=>x.id===escopo.campanha)&&c.itens.some(i=>i.sistema===escopo.sistema&&i.ruleset===escopo.ruleset&&i.edicao===escopo.edicao),'Escopo indisponível');return clone(escopo);
}
export const novo=()=>({formato:'hub-regras-casa/1.0',modo:'teste_sintetico',geracao:0,regras:[],homologado:false,bloquear_importacao:true});
function referencia(c,e,r){
 exact(r,['id','revisao']);const x=c.itens.find(i=>i.id===r.id&&i.revisao===r.revisao&&i.sistema===e.sistema&&i.ruleset===e.ruleset&&i.edicao===e.edicao);
 check(x&&x.bloquear_importacao===true,'Referência oficial ausente, obsoleta ou incompatível');return x;
}
function revisao(c,e,r){
 exact(r,['numero','titulo','texto','prioridade','alvo','referencia','origem','aplicada']);
 integer(r.numero,1,1000);txt(r.titulo,100);txt(r.texto,1000);integer(r.prioridade,0,100);id(r.alvo);
 check(r.origem==='fixture_sintetica'&&r.aplicada===false,'Conteúdo real ou aplicação bloqueada');
 if(r.referencia!==null)referencia(c,e,r.referencia);
}
function conflito(a,b){return a.id!==b.id&&same(a.escopo,b.escopo)&&(a.revisoes.at(-1).alvo===b.revisoes.at(-1).alvo||(a.revisoes.at(-1).referencia!==null&&a.revisoes.at(-1).referencia.id===b.revisoes.at(-1).referencia?.id))}
export function validar(s,c){
 exact(s,['formato','modo','geracao','regras','homologado','bloquear_importacao']);check(s.formato==='hub-regras-casa/1.0'&&s.modo==='teste_sintetico'&&s.homologado===false&&s.bloquear_importacao===true,'Estado não experimental');
 integer(s.geracao,0,1000000);check(Array.isArray(s.regras)&&s.regras.length<=100,'Limite de regras');const ids=new Set();
 for(const r of s.regras){exact(r,['id','escopo','revisoes','ativa']);id(r.id);check(!ids.has(r.id),'Regra duplicada');ids.add(r.id);contexto(c,r.escopo);check(Array.isArray(r.revisoes)&&r.revisoes.length>0&&r.revisoes.length<=100,'Histórico inválido');
  r.revisoes.forEach((v,i)=>{revisao(c,r.escopo,v);check(v.numero===i+1,'Sequência de revisões inválida')});
  check(r.ativa===null||r.ativa===r.revisoes.at(-1).numero,'Ativação desatualizada');
 }
 for(const a of s.regras.filter(r=>r.ativa!==null))check(!s.regras.some(b=>b.ativa!==null&&conflito(a,b)),'Conflito ativo');
 return s;
}
export function alterar(s,c,a,papel){
 validar(s,c);check(papel==='dm','Somente Mestre no ambiente sintético');check(a&&a.geracao===s.geracao,'Geração desatualizada');const n=clone(s);
 if(a.tipo==='cadastrar'){exact(a,['tipo','geracao','id','escopo','dados']);id(a.id);check(!n.regras.some(r=>r.id===a.id),'Regra duplicada');const e=contexto(c,a.escopo);const v={...a.dados,numero:1};revisao(c,e,v);n.regras.push({id:a.id,escopo:e,revisoes:[clone(v)],ativa:null})}
 else{const r=n.regras.find(r=>r.id===a.id);check(r,'Regra inexistente');check(a.revisao===r.revisoes.at(-1).numero,'Revisão desatualizada');
  if(a.tipo==='revisar'){exact(a,['tipo','geracao','id','revisao','dados']);const v={...a.dados,numero:a.revisao+1};revisao(c,r.escopo,v);r.revisoes.push(clone(v));r.ativa=null}
  else if(a.tipo==='ativar'){exact(a,['tipo','geracao','id','revisao']);check(r.ativa===null,'Já ativa');check(!n.regras.some(b=>b.ativa!==null&&conflito(r,b)),'Conflito com regra ativa: desative explicitamente antes');r.ativa=a.revisao}
  else if(a.tipo==='desativar'){exact(a,['tipo','geracao','id','revisao']);check(r.ativa!==null,'Já desativada');r.ativa=null}
  else throw Error('Operação bloqueada');
 }
 n.geracao++;return validar(n,c);
}
export function consultar(s,c,e){validar(s,c);contexto(c,e);return s.regras.filter(r=>same(r.escopo,e)).map(r=>({id:r.id,escopo:clone(r.escopo),atual:clone(r.revisoes.at(-1)),historico:clone(r.revisoes),ativa:r.ativa!==null,conflitos:s.regras.filter(b=>conflito(r,b)).map(b=>({id:b.id,titulo:b.revisoes.at(-1).titulo,ativa:b.ativa!==null})),aplicada:false})).sort((a,b)=>b.atual.prioridade-a.atual.prioridade||a.id.localeCompare(b.id))}
export function vinculoConsultivo(s,c,e,escopoAtual){contexto(c,e);check(escopoAtual&&e.sistema===escopoAtual.sistema&&e.ruleset===escopoAtual.ruleset&&e.edicao===escopoAtual.edicao,'Contexto de regras incompatível');return {escopo:clone(e),geracao:s.geracao,regras:consultar(s,c,e).filter(r=>r.ativa).map(r=>({id:r.id,revisao:r.atual.numero,titulo:r.atual.titulo,prioridade:r.atual.prioridade,referencia:r.atual.referencia,aplicada:false})),aplicacao_bloqueada:true}}
const K='hub-casa-fixture-v1',C='hub-casa-contexto-v1';
export function recuperar(storage,c){const raw=storage.getItem(K);if(raw===null)return novo();check(raw.length<=2000000,'Registro excessivo');return validar(JSON.parse(raw),c)}
export function gravar(storage,c,a,papel){const n=alterar(recuperar(storage,c),c,a,papel);storage.setItem(K,JSON.stringify(n));return n}
export function escolherContexto(storage,c,e){const v=contexto(c,e);storage.setItem(C,JSON.stringify(v));return v}
export function lerContexto(storage,c){const r=storage.getItem(C);if(r===null)return null;check(r.length<=1000,'Contexto inválido');return contexto(c,JSON.parse(r))}
