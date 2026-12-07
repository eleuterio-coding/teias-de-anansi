// Infraestrutura estrutural pura: nenhum cálculo, concessão ou regra mecânica.
export const etapas=['Identificação','Entidades','Atributos','Escolhas','Progressão','Regras da Casa','Revisão'];
const exigir=(ok,m)=>{if(!ok)throw Error(m)};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,ks)=>exigir(obj(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k)),'Campos inesperados ou ausentes');
const texto=(x,max=200)=>exigir(typeof x==='string'&&x.trim().length>0&&x.length<=max&&x.normalize('NFC')===x,'Texto obrigatório ou inválido');
const id=x=>exigir(typeof x==='string'&&/^[a-z0-9][a-z0-9._-]{0,127}$/.test(x),'ID inválido');
const hex=x=>exigir(typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),'Revisão ou identidade inválida');
const lista=(x,max)=>exigir(Array.isArray(x)&&x.length<=max,'Lista inválida');
const unico=(xs)=>exigir(new Set(xs).size===xs.length,'Identidade duplicada');
const chave=c=>JSON.stringify([c.sistema,c.ruleset,c.edicao]);
const scope=c=>{exact(c,['sistema','ruleset','edicao']);for(const k of Object.keys(c))id(c[k]);return c};
const ref=r=>{exact(r,['id','revisao']);hex(r.id);hex(r.revisao)};
const registro=(r,keys)=>{exact(r,keys);id(r.id);texto(r.nome)};
function catalogo(c){
 exigir(c?.formato==='hub-catalogo-criacao/1.0'&&c.modo==='teste_sintetico'&&c.bloquear_importacao===true&&c.homologado===false&&Number.isSafeInteger(c.geracao)&&c.geracao>=0,'Catálogo experimental obrigatório');
 lista(c.itens,10000);unico(c.itens.map(i=>i.id));
 for(const i of c.itens){hex(i.id);hex(i.revisao);texto(i.nome);scope({sistema:i.sistema,ruleset:i.ruleset,edicao:i.edicao});id(i.modulo);exigir(i.bloquear_importacao===true&&Array.isArray(i.relacoes)&&Array.isArray(i.pendencias),'Registro sem bloqueio ou evidência')}
 return new Map(c.itens.map(i=>[i.id,i]));
}
export function escopos(c){catalogo(c);return [...new Map(c.itens.map(i=>[chave(i),{sistema:i.sistema,ruleset:i.ruleset,edicao:i.edicao}])).values()]}
export function entidadesDisponiveis(c,escopo){scope(escopo);return [...catalogo(c).values()].filter(i=>chave(i)===chave(escopo))}
export function novaFicha(escopo,nome){
 scope(escopo);texto(nome,100);
 return {formato:'hub-ficha-rascunho/1.0',modo:'teste_sintetico',nome,escopo:{...escopo},entidades:[],atributos:[],escolhas:[],progressao:[],regras_da_casa:[],homologado:false,bloquear_importacao:true};
}
export function validarFicha(f,c){
 const mapa=catalogo(c);exact(f,['formato','modo','nome','escopo','entidades','atributos','escolhas','progressao','regras_da_casa','homologado','bloquear_importacao']);
 exigir(f.formato==='hub-ficha-rascunho/1.0'&&f.modo==='teste_sintetico'&&f.homologado===false&&f.bloquear_importacao===true,'Ficha fora do escopo');
 texto(f.nome,100);scope(f.escopo);exigir(escopos(c).some(x=>chave(x)===chave(f.escopo)),'Sistema ou edição indisponível');
 lista(f.entidades,100);f.entidades.forEach(ref);unico(f.entidades.map(r=>r.id));
 const selecionadas=new Set(f.entidades.map(r=>r.id)),pendencias=[],entidades=[];
 for(const r of f.entidades){
  const i=mapa.get(r.id);exigir(i&&chave(i)===chave(f.escopo),'Entidade ausente ou de outro sistema/edição');
  exigir(i.revisao===r.revisao,'Revisão da entidade desatualizada; selecione explicitamente a versão atual');
  const dependencias=i.relacoes.map(d=>({tipo:d.tipo,alvo_id:d.alvo_id,estado:d.estado,motivo:d.motivo,alvo_no_catalogo:d.alvo_id!==null&&mapa.has(d.alvo_id),alvo_selecionado:selecionadas.has(d.alvo_id)}));
  for(const d of dependencias)if(d.estado==='pendente')pendencias.push('Referência documental pendente: '+i.nome+' — '+d.motivo);
  entidades.push({id:i.id,revisao:i.revisao,nome:i.nome,modulo:i.modulo,publicacao:i.publicacao,localizadores:i.localizadores,dependencias,pendencias:i.pendencias});
 }
 lista(f.atributos,50);unico(f.atributos.map(x=>x.id));
 for(const a of f.atributos){registro(a,['id','nome','valor','origem']);texto(a.valor,100);exigir(a.origem==='informado','Atributos calculados bloqueados')}
 const ca=f.atributos.find(a=>a.id==='mesa-ca-informada');if(ca){exigir(ca.nome==='CA de mesa','Identidade de CA inválida');validarCAMesa(ca.valor)}
 lista(f.escolhas,50);unico(f.escolhas.map(x=>x.id));
 for(const e of f.escolhas){registro(e,['id','nome','opcoes','selecionada','origem']);lista(e.opcoes,30);exigir(e.opcoes.length>0,'Escolha sem opções');e.opcoes.forEach(o=>texto(o));unico(e.opcoes);exigir(e.selecionada===null||e.opcoes.includes(e.selecionada),'Escolha fora das opções declaradas');exigir(e.origem==='informado','Escolha automática bloqueada');if(e.selecionada===null)pendencias.push('Escolha não preenchida: '+e.nome)}
 validarEscolhaRC03(f);
 lista(f.progressao,100);unico(f.progressao.map(x=>x.id));
 for(const p of f.progressao){registro(p,['id','nome','patamar','notas','origem']);texto(p.patamar,100);texto(p.notas,1000);exigir(p.origem==='informado','Progressão automática bloqueada')}
 lista(f.regras_da_casa,50);unico(f.regras_da_casa.map(x=>x.id));
 for(const n of f.regras_da_casa){registro(n,['id','nome','texto','aplicada']);texto(n.texto,1000);exigir(n.aplicada===false,'Aplicação de Regra da Casa bloqueada')}
 if(f.regras_da_casa.length)pendencias.push('Regras da Casa apenas anotadas; não aplicadas');
 return {valido_estruturalmente:true,nome:f.nome,escopo:{...f.escopo},entidades,atributos:structuredClone(f.atributos),escolhas:structuredClone(f.escolhas),progressao:structuredClone(f.progressao),regras_da_casa:structuredClone(f.regras_da_casa),pendencias:['Dados sintéticos; elegibilidade, pré-requisitos, cálculos, recursos, concessões e ficha final não homologados.',...pendencias],geracao_catalogo:c.geracao,completo:false,homologado:false,bloquear_importacao:true};
}
export function guardarRascunho(storage,f,c){const r=validarFicha(f,c);storage.setItem('hub-ficha-fixture-v1',JSON.stringify(f));return r}
export function recuperarRascunho(storage,c){const s=storage.getItem('hub-ficha-fixture-v1');if(s===null)return null;exigir(s.length<=500000,'Rascunho excessivo');const f=JSON.parse(s);validarFicha(f,c);return f}
export function descartarRascunho(storage){storage.removeItem('hub-ficha-fixture-v1')}

// Valores de mesa adjudicados por uma pessoa, não derivados de regras.
// O envelope existente e sua versão são preservados; os IDs são reservados apenas para esta projeção.
const camposManuais=Object.freeze([
 ['iniciativa','mesa-iniciativa','Iniciativa de mesa',-999,999],
 ['pv_total','mesa-pv-total','PV total de mesa',1,999999],
 ['pv_atual','mesa-pv-atual','PV atual de mesa',0,999999]
]);
const validarCAMesa=raw=>{exigir(typeof raw==='string'&&/^-?\d{1,7}$/.test(raw)&&Number.isSafeInteger(Number(raw))&&Math.abs(Number(raw))<=999999,'CA de mesa: informe inteiro entre -999999 e 999999');return String(Number(raw))};
export function lerValoresMesa(f){
 const v=Object.fromEntries(camposManuais.map(([k,id])=>[k,f.atributos.find(a=>a.id===id)?.valor??'']));
 const ca=f.atributos.find(a=>a.id==='mesa-ca-informada');if(ca)v.ca_informada=ca.valor;return v;
}
export function validarValoresMesa(v){
 exact(v,[...camposManuais.map(([k])=>k),...(Object.hasOwn(v??{},'ca_informada')?['ca_informada']:[])]);
 const result={};
 for(const [k,,nome,min,max] of camposManuais){
  const raw=v[k];
  exigir(typeof raw==='string'&&/^-?\d{1,7}$/.test(raw),nome+': informe um inteiro explicitamente');
  const n=Number(raw);
  exigir(Number.isSafeInteger(n)&&n>=min&&n<=max,nome+': valor fora dos limites do organizador');
  result[k]=String(n);
 }
 exigir(Number(result.pv_atual)<=Number(result.pv_total),'PV atual excede PV total');
 if(Object.hasOwn(v,'ca_informada')&&v.ca_informada!=='')result.ca_informada=validarCAMesa(v.ca_informada);
 return result;
}
export function registrarValoresMesa(f,c,v){
 validarFicha(f,c);
 const valores=validarValoresMesa(v),n=structuredClone(f);
 if(!Object.hasOwn(v,'ca_informada')&&Object.hasOwn(lerValoresMesa(f),'ca_informada'))valores.ca_informada=validarCAMesa(lerValoresMesa(f).ca_informada);
 const reservados=new Set([...camposManuais.map(([,id])=>id),'mesa-ca-informada']);
 n.atributos=n.atributos.filter(a=>!reservados.has(a.id));
 for(const [k,id,nome] of camposManuais)n.atributos.push({id,nome,valor:valores[k],origem:'informado'});
 if(Object.hasOwn(valores,'ca_informada'))n.atributos.push({id:'mesa-ca-informada',nome:'CA de mesa',valor:valores.ca_informada,origem:'informado'});
 validarFicha(n,c);
 return n;
}
export function prepararValoresMesa(f,c){
 const r=validarFicha(f,c);
 exigir(!r.regras_da_casa.length,'Anotações de Regras da Casa pendentes: transferência bloqueada');
 return validarValoresMesa(lerValoresMesa(f));
}

// RC-03-08-20261204: somente escolha informada, sem aplicação ao valor-base.
// IDs reservados no envelope existente; não confundir com execução de regras de livro.
export const atributosRC03=Object.freeze(['Força','Destreza','Constituição','Inteligência','Sabedoria','Carisma']);
const camposRC03=Object.freeze([['mais2','rc03-mais2','Conjunto 03: +2'],['mais1','rc03-mais1','Conjunto 03: +1']]);
export const escopoRC03=e=>e.sistema==='dnd5e'&&e.ruleset==='5.5e'&&e.edicao==='2024';
export const escolhaRC03Reservada=id=>camposRC03.some(([,k])=>k===id);
export function lerEscolhaRC03(f){return Object.fromEntries(camposRC03.map(([k,id])=>[k,f.escolhas.find(e=>e.id===id)?.selecionada??'']))}
function validarEscolhaRC03(f){
 const entries=f.escolhas.filter(e=>escolhaRC03Reservada(e.id));
 if(!entries.length)return;
 exigir(escopoRC03(f.escopo)&&entries.length===2,'Conjunto 03 exige o par de escolhas no perfil 2024');
 for(const [,id,nome] of camposRC03){const e=entries.find(x=>x.id===id);exigir(e&&e.nome===nome&&JSON.stringify(e.opcoes)===JSON.stringify(atributosRC03)&&atributosRC03.includes(e.selecionada),'Escolha do conjunto 03 inválida')}
 const v=lerEscolhaRC03(f);exigir(v.mais2!==v.mais1,'Conjunto 03 exige atributos distintos');
}
export function registrarEscolhaRC03(f,c,v){
 validarFicha(f,c);exact(v,['mais2','mais1']);
 exigir(escopoRC03(f.escopo),'Conjunto 03 disponível apenas no perfil 2024');
 exigir(atributosRC03.includes(v.mais2)&&atributosRC03.includes(v.mais1)&&v.mais2!==v.mais1,'Conjunto 03 exige dois atributos distintos');
 const n=structuredClone(f);n.escolhas=n.escolhas.filter(e=>!escolhaRC03Reservada(e.id));
 for(const [k,id,nome] of camposRC03)n.escolhas.push({id,nome,opcoes:[...atributosRC03],selecionada:v[k],origem:'informado'});
 validarFicha(n,c);return n;
}
export function removerEscolhaRC03(f,c){validarFicha(f,c);const n=structuredClone(f);n.escolhas=n.escolhas.filter(e=>!escolhaRC03Reservada(e.id));validarFicha(n,c);return n}

// Prévia aritmética transitória da escolha registrada: não valida valores-base,
// não presume o conjunto 06 e não grava, aplica ou acumula efeitos.
export function preverDistribuicaoRC03(f,c,bases){
 validarFicha(f,c);exact(bases,['mais2','mais1']);
 const v=lerEscolhaRC03(f);
 exigir(escopoRC03(f.escopo)&&v.mais2&&v.mais1,'Registre a escolha do conjunto 03 primeiro');
 return camposRC03.map(([k],i)=>{
  const raw=bases[k],bonus=i===0?2:1;
  exigir(typeof raw==='string'&&/^-?\d{1,7}$/.test(raw)&&Number.isSafeInteger(Number(raw))&&Math.abs(Number(raw))<=999999,'Informe valores-base inteiros explicitamente');
  const base=Number(raw);
  return {atributo:v[k],base,bonus,total:base+bonus};
 });
}
