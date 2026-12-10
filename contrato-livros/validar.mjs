// Validador isolado Node, sem persistência, download ou execução mecânica.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const schema=JSON.parse(readFileSync(new URL('./contrato.schema.json',import.meta.url),'utf8'));
export const taxonomia=JSON.parse(readFileSync(new URL('./taxonomia.json',import.meta.url),'utf8'));
const modulos=new Set(taxonomia.modulos.map(m=>m.id));
const exigir=(ok,m)=>{if(!ok)throw Error(m)};
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const hash=v=>createHash('sha256').update(v).digest('hex');
const forbidden=new Set(['__proto__','constructor','prototype']);
function canon(v,depth=0){
 exigir(depth<=32,'profundidade excedida');
 if(v===null||typeof v==='boolean')return JSON.stringify(v);
 if(typeof v==='number'){exigir(Number.isSafeInteger(v)&&!Object.is(v,-0),'número fora do contrato');return JSON.stringify(v)}
 if(typeof v==='string'){exigir(v.normalize('NFC')===v&&!/[\uD800-\uDFFF]/u.test(v),'texto não NFC ou inválido');return JSON.stringify(v)}
 if(Array.isArray(v)){exigir(v.length<=1000,'lista longa');return '['+v.map(x=>canon(x,depth+1)).join(',')+']'}
 exigir(obj(v),'tipo inválido');
 const keys=Object.keys(v).sort();exigir(keys.length<=200,'objeto longo');
 return '{'+keys.map(k=>{exigir(/^[a-z][a-z0-9_]{0,79}$/.test(k)&&!forbidden.has(k),'chave inválida');return JSON.stringify(k)+':'+canon(v[k],depth+1)}).join(',')+'}';
}
export const canonico=v=>Buffer.from(canon(v),'utf8');
export function idLogico(i){return hash(canonico([i.compatibilidade.sistema,i.compatibilidade.ruleset,i.compatibilidade.edicao,i.fonte.publicacao_id,i.identidade.ancora_id]))}
export function revisao(i){const copia=structuredClone(i);delete copia.identidade.revisao_sha256;return hash(canonico(copia))}
function forma(v,s,p='$'){
 if(s.$ref)return forma(v,schema.$defs[s.$ref.split('/').at(-1)],p);
 if(s.anyOf){exigir(s.anyOf.some(q=>{try{forma(v,q,p);return true}catch{return false}}),p+' tipo alternativo inválido');return}
 if(Object.hasOwn(s,'const'))exigir(v===s.const,p+' constante inválida');
 if(s.enum)exigir(s.enum.includes(v),p+' valor não permitido');
 if(s.type==='null')exigir(v===null,p+' nulo esperado');
 if(s.type==='boolean')exigir(typeof v==='boolean',p+' booleano esperado');
 if(s.type==='integer')exigir(Number.isSafeInteger(v)&&v>=s.minimum&&v<=s.maximum,p+' inteiro fora do limite');
 if(s.type==='string'){exigir(typeof v==='string',p+' texto esperado');const n=[...v].length;exigir(n>=(s.minLength??0)&&n<=(s.maxLength??Infinity),p+' comprimento');if(s.pattern)exigir(new RegExp(s.pattern,'u').test(v),p+' padrão')}
 if(s.type==='array'){exigir(Array.isArray(v)&&v.length>=(s.minItems??0)&&v.length<=(s.maxItems??Infinity),p+' lista inválida');if(s.items)v.forEach((x,i)=>forma(x,s.items,p+'.'+i))}
 if(s.type==='object'){exigir(obj(v)&&Object.keys(v).length<=(s.maxProperties??Infinity),p+' objeto esperado');for(const k of s.required??[])exigir(Object.hasOwn(v,k),p+' campo obrigatório '+k);for(const k of Object.keys(v)){if(s.propertyNames)forma(k,s.propertyNames,p+' chave');if(Object.hasOwn(s.properties??{},k))forma(v[k],s.properties[k],p+'.'+k);else if(s.additionalProperties===false)throw Error(p+' campo não previsto '+k);else if(obj(s.additionalProperties))forma(v[k],s.additionalProperties,p+'.'+k)}}
}
const unico=(a,label)=>{exigir(new Set(a).size===a.length,'duplicidade: '+label)};
const normaliza=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
export function validarPacote(bytes,documentos){
 exigir(bytes instanceof Uint8Array&&bytes.length>0&&bytes.length<=8*1024*1024,'limite de pacote');
 const texto=new TextDecoder('utf-8',{fatal:true}).decode(bytes),p=JSON.parse(texto);
 exigir(Buffer.from(bytes).equals(canonico(p)),'JSON não canônico, duplicado ou alterado');
 forma(p,schema);
 // Não há registro de fontes reais admitidas. Nem flags do produtor nem um PDF fornecido
 // ao chamador substituem autorização externa, revisão documental e direitos.
 exigir(p.modo==='teste_sintetico','fontes reais ainda não admitidas');
 exigir(documentos instanceof Map,'documentos de teste externos obrigatórios');
 unico(p.fontes.map(f=>f.id),'fonte');unico(p.itens.map(i=>i.identidade.id),'identidade lógica');
 const fontes=new Map(p.fontes.map(f=>[f.id,f])),itens=new Map(p.itens.map(i=>[i.identidade.id,i]));
 for(const f of p.fontes){
  exigir(f.origem==='fixture_sintetica'&&f.publicacao_id.startsWith('teste-'),'fonte não sintética');
  exigir(f.inicio_publicacao<=f.fim_publicacao&&f.fim_publicacao<=f.paginas_pdf,'intervalo de publicação');
  unico(f.edicoes,'edição de fonte');
  const b=documentos.get(f.id);exigir(b instanceof Uint8Array&&hash(b)===f.sha256,'digest documental divergente');
  exigir(Buffer.from(b).toString('utf8').startsWith('FIXTURE SINTÉTICA SEM REGRAS\n'),'documento não é fixture');
 }
 let pendentes=0,locais=0;
 const grafo=new Map();
 for(const i of p.itens){
  const k=i.identidade,c=i.compatibilidade,f=fontes.get(i.fonte.fonte_id),l=i.fonte.localizadores;
  exigir(k.nome.trim()&&i.conteudo.resumo.trim()&&i.conteudo.descricao.trim()&&i.conteudo.texto_integral.trim(),'conteúdo vazio');
  exigir(f&&f.publicacao_id===i.fonte.publicacao_id&&f.sistema===c.sistema&&f.edicoes.includes(c.edicao),'fonte incompatível');
  exigir(i.classificacao.natureza==='sintetica','natureza não sintética');
  exigir(k.id===idLogico(i)&&k.revisao_sha256===revisao(i),'identidade ou revisão divergente');
  if(c.sistema==='dnd5e'){
   exigir(modulos.has(k.modulo.toUpperCase())&&k.modulo===k.modulo.toLowerCase(),'módulo D&D inválido');
   exigir(['5e','5.5e'].includes(c.ruleset)&&c.edicao===(c.ruleset==='5e'?'2014':'2024'),'edição D&D incompatível');
   if(k.subtipo==='dragonmark')exigir(k.modulo==='m06','Dragonmark fora de Talentos');
  }else exigir(k.modulo.startsWith('nativo-'),'módulo de outro sistema não pode ser mapeado automaticamente');
  unico(l.map(x=>x.id),'localizador');const ls=new Set(l.map(x=>x.id));
  for(const x of l)exigir(x.pagina_pdf>=f.inicio_publicacao&&x.pagina_pdf<=f.fim_publicacao,'página fora da publicação');
  unico(i.conteudo.localizador_ids,'localizador de conteúdo');for(const x of i.conteudo.localizador_ids)exigir(ls.has(x),'conteúdo sem localizador');
  unico(i.mecanica.dados_especificos.map(x=>x.campo),'campo mecânico');
  for(const x of i.mecanica.dados_especificos)exigir(ls.has(x.localizador_id),'campo sem localizador');
  const deps=[];unico(i.relacoes.map(r=>canon([r.tipo,r.alvo_id,r.localizador_id])),'relação');
  for(const r of i.relacoes){
   exigir(ls.has(r.localizador_id)&&r.alvo_id!==k.id,'relação inválida');
   if(r.estado==='pendente'){pendentes++;continue}
   const t=itens.get(r.alvo_id);exigir(t,'alvo local ausente');locais++;
   if(r.tipo==='depende_de'){
    exigir(t.compatibilidade.sistema===c.sistema&&t.compatibilidade.ruleset===c.ruleset&&t.compatibilidade.edicao===c.edicao,'dependência entre versões ou sistemas');
    deps.push(r.alvo_id);
   }
  }
  grafo.set(k.id,deps);
 }
 const ativos=new Set(),vistos=new Set();
 function visitar(k){exigir(!ativos.has(k),'ciclo de dependências');if(vistos.has(k))return;ativos.add(k);for(const t of grafo.get(k))visitar(t);ativos.delete(k);vistos.add(k)}
 for(const k of grafo.keys())visitar(k);
 return Object.freeze({valido:true,modo:p.modo,camada:p.camada,itens:p.itens.length,fontes:p.fontes.length,relacoes_locais:locais,relacoes_pendentes:pendentes,sha256:hash(bytes),homologado:false,bloquear_importacao:true});
}
// Consulta de dados sintéticos: não é autorização, nem acesso autenticado, nem persistência.
export function consultarSinteticos(bytes,documentos,{sistema,edicao,modulo,consulta='',camada='biblioteca'}={}){
 const resultado=validarPacote(bytes,documentos),p=JSON.parse(Buffer.from(bytes).toString('utf8'));
 exigir(resultado.camada===camada,'camada diferente');
 exigir(typeof sistema==='string'&&typeof edicao==='string'&&typeof consulta==='string'&&consulta.length<=256,'filtros');
 return p.itens.filter(i=>i.compatibilidade.sistema===sistema&&i.compatibilidade.edicao===edicao&&(!modulo||i.identidade.modulo===modulo)&&normaliza(i.identidade.nome).includes(normaliza(consulta))).map(i=>({id:i.identidade.id,nome:i.identidade.nome,modulo:i.identidade.modulo,edicao:i.compatibilidade.edicao,bloquear_importacao:true}));
}
