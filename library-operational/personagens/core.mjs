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
 const mapa=catalogo(c);exact(f,['formato','modo','nome','escopo','entidades','atributos','escolhas','progressao','regras_da_casa','homologado','bloquear_importacao',...(Object.hasOwn(f??{},'inventario')?['inventario']:[]),...(Object.hasOwn(f??{},'recursos')?['recursos']:[]),...(Object.hasOwn(f??{},'conjuracao')?['conjuracao']:[]),...(Object.hasOwn(f??{},'trilhas')?['trilhas']:[]),...(Object.hasOwn(f??{},'marcadores')?['marcadores']:[])]);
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
 const progressao=f.progressao.map(p=>{registro(p,['id','nome','patamar','notas','origem',...(Object.hasOwn(p??{},'referencia')?['referencia']:[])]);texto(p.patamar,100);texto(p.notas,1000);exigir(p.origem==='informado','Progressão automática bloqueada');
  if(!Object.hasOwn(p,'referencia'))return structuredClone(p);
  const i=fonteProgressao(p.referencia,f,mapa);exigir(p.nome===i.nome,'Nome da progressão diverge da referência');
  for(const d of i.relacoes)if(d.estado==='pendente')pendencias.push('Referência documental pendente de progressão: '+i.nome+' — '+d.motivo);
  return {...structuredClone(p),fonte:{id:i.id,revisao:i.revisao,modulo:i.modulo,publicacao:i.publicacao,localizadores:structuredClone(i.localizadores),pendencias:structuredClone(i.pendencias)}};
 });
 lista(f.regras_da_casa,50);unico(f.regras_da_casa.map(x=>x.id));
 for(const n of f.regras_da_casa){registro(n,['id','nome','texto','aplicada']);texto(n.texto,1000);exigir(n.aplicada===false,'Aplicação de Regra da Casa bloqueada')}
 const inventario=validarInventario(f,mapa,pendencias),recursos=validarRecursos(f),conjuracao=validarConjuracao(f,progressao,recursos),trilhas=validarTrilhas(f,progressao,recursos),marcadores=validarMarcadores(f);
 if(f.regras_da_casa.length)pendencias.push('Regras da Casa apenas anotadas; não aplicadas');
 return {valido_estruturalmente:true,nome:f.nome,escopo:{...f.escopo},entidades,atributos:structuredClone(f.atributos),escolhas:structuredClone(f.escolhas),progressao,regras_da_casa:structuredClone(f.regras_da_casa),...(Object.hasOwn(f,'inventario')?{inventario}:{}),...(Object.hasOwn(f,'recursos')?{recursos}:{}),...(Object.hasOwn(f,'conjuracao')?{conjuracao}:{}),...(Object.hasOwn(f,'trilhas')?{trilhas,total_niveis_informados:trilhas.reduce((s,t)=>s+t.nivel,0)}:{}),...(Object.hasOwn(f,'marcadores')?{marcadores}:{}),pendencias:['Dados sintéticos; elegibilidade, pré-requisitos, cálculos, recursos, concessões e ficha final não homologados.',...pendencias],geracao_catalogo:c.geracao,completo:false,homologado:false,bloquear_importacao:true};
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

// Inventário consultivo opcional: quantidades adjudicadas, sem concessões,
// peso, preço, capacidade, equipar ou aplicar propriedades dos itens.
const modulosInventario=Object.freeze(['m09','m10','m11','m12','m13','m15','m16']);
export function itensInventarioDisponiveis(c,escopo){
 return entidadesDisponiveis(c,escopo).filter(i=>escopo.sistema==='dnd5e'&&modulosInventario.includes(i.modulo));
}
function fonteInventario(r,f,mapa){
 ref(r);const i=mapa.get(r.id);
 exigir(i&&chave(i)===chave(f.escopo)&&f.escopo.sistema==='dnd5e'&&modulosInventario.includes(i.modulo),'Item de inventário ausente, de outro escopo ou módulo incompatível');
 exigir(i.revisao===r.revisao,'Revisão do item de inventário desatualizada');
 return i;
}
function quantidadeInventario(n){
 exigir(Number.isSafeInteger(n)&&n>=1&&n<=999999,'Quantidade de inventário: informe inteiro de 1 a 999999');
 return n;
}
function validarInventario(f,mapa,pendencias){
 if(!Object.hasOwn(f,'inventario'))return [];
 lista(f.inventario,100);unico(f.inventario.map(i=>i.id));const refs=new Set();
 return f.inventario.map(i=>{
  registro(i,['id','nome','quantidade','referencia','origem']);quantidadeInventario(i.quantidade);exigir(i.origem==='informado','Concessão automática de item bloqueada');
  let fonte=null;
  if(i.referencia!==null){
   const v=fonteInventario(i.referencia,f,mapa);
   exigir(i.nome===v.nome,'Nome do item diverge da referência');
   exigir(!refs.has(v.id),'Item vinculado duplicado: altere a quantidade');refs.add(v.id);
   fonte={id:v.id,revisao:v.revisao,modulo:v.modulo,publicacao:v.publicacao,localizadores:structuredClone(v.localizadores),pendencias:structuredClone(v.pendencias)};
   for(const d of v.relacoes)if(d.estado==='pendente')pendencias.push('Referência documental pendente de inventário: '+v.nome+' — '+d.motivo);
  }
  return {...structuredClone(i),fonte};
 });
}
export function registrarItemInventario(f,c,entrada){
 validarFicha(f,c);exact(entrada,['id','nome','quantidade','referencia']);id(entrada.id);
 exigir(typeof entrada.quantidade==='string'&&/^\d{1,6}$/.test(entrada.quantidade),'Quantidade de inventário: informe inteiro de 1 a 999999');
 const n=structuredClone(f),quantidade=quantidadeInventario(Number(entrada.quantidade)),referencia=structuredClone(entrada.referencia);
 const nome=referencia===null?entrada.nome:fonteInventario(referencia,f,catalogo(c)).nome;
 const item={id:entrada.id,nome,quantidade,referencia,origem:'informado'};
 n.inventario??=[];const pos=n.inventario.findIndex(i=>i.id===item.id);
 if(pos<0)n.inventario.push(item);else n.inventario[pos]=item;
 validarFicha(n,c);return n;
}
export function removerItemInventario(f,c,itemId){
 validarFicha(f,c);const n=structuredClone(f);exigir(n.inventario?.some(i=>i.id===itemId),'Item de inventário ausente');
 n.inventario=n.inventario.filter(i=>i.id!==itemId);if(!n.inventario.length)delete n.inventario;
 validarFicha(n,c);return n;
}

// Vínculos de evolução consultivos: nenhum nível, talento, magia ou classe é concedido.
const modulosProgressao=Object.freeze(['m02','m03','m06','m17']);
export function entidadesProgressaoDisponiveis(c,escopo){
 return entidadesDisponiveis(c,escopo).filter(i=>escopo.sistema==='dnd5e'&&modulosProgressao.includes(i.modulo));
}
function fonteProgressao(r,f,mapa){
 ref(r);const i=mapa.get(r.id);
 exigir(i&&chave(i)===chave(f.escopo)&&f.escopo.sistema==='dnd5e'&&modulosProgressao.includes(i.modulo),'Referência de progressão ausente, de outro escopo ou módulo incompatível');
 exigir(i.revisao===r.revisao,'Revisão da progressão desatualizada');
 return i;
}
export function registrarProgressaoVinculada(f,c,v){
 validarFicha(f,c);exact(v,['id','patamar','notas','referencia']);id(v.id);
 const i=fonteProgressao(v.referencia,f,catalogo(c)),n=structuredClone(f);
 exigir(!n.progressao.some(p=>p.id===v.id),'Identidade de progressão duplicada');
 n.progressao.push({id:v.id,nome:i.nome,patamar:v.patamar,notas:v.notas,origem:'informado',referencia:structuredClone(v.referencia)});
 validarFicha(n,c);return n;
}

// Recursos de mesa informados: contagem manual, sem conceder, consumir ou recuperar automaticamente.
function validarContagemRecurso(atual,maximo){
 exigir(Number.isSafeInteger(maximo)&&maximo>=0&&maximo<=999999,'Capacidade informada: inteiro de 0 a 999999');
 exigir(Number.isSafeInteger(atual)&&atual>=0&&atual<=maximo,'Saldo informado: inteiro de 0 até a capacidade');
}
function validarRecursos(f){
 if(!Object.hasOwn(f,'recursos'))return [];
 lista(f.recursos,100);unico(f.recursos.map(r=>r.id));
 for(const r of f.recursos){
  registro(r,['id','nome','atual','maximo','origem']);
  exigir(r.origem==='informado','Recurso automático bloqueado');
  validarContagemRecurso(r.atual,r.maximo);
 }
 return structuredClone(f.recursos);
}
export function registrarRecurso(f,c,v){
 validarFicha(f,c);exact(v,['id','nome','atual','maximo']);id(v.id);
 exigir(typeof v.atual==='string'&&/^\d{1,6}$/.test(v.atual),'Saldo informado: inteiro de 0 até a capacidade');
 exigir(typeof v.maximo==='string'&&/^\d{1,6}$/.test(v.maximo),'Capacidade informada: inteiro de 0 a 999999');
 const n=structuredClone(f),r={id:v.id,nome:v.nome,atual:Number(v.atual),maximo:Number(v.maximo),origem:'informado'};
 n.recursos??=[];const pos=n.recursos.findIndex(x=>x.id===r.id);
 if(pos<0)n.recursos.push(r);else n.recursos[pos]=r;
 validarFicha(n,c);return n;
}
export function removerRecurso(f,c,rid){
 validarFicha(f,c);const n=structuredClone(f);
 exigir(n.recursos?.some(r=>r.id===rid),'Recurso ausente');
 n.recursos=n.recursos.filter(r=>r.id!==rid);if(!n.recursos.length)delete n.recursos;
 validarFicha(n,c);return n;
}

// Associação declarada, não constitui magia conhecida/preparada, custo ou autorização de conjuração.
function validarConjuracao(f,progressao,recursos){
 if(!Object.hasOwn(f,'conjuracao'))return [];
 lista(f.conjuracao,100);
 const pares=new Set();
 return f.conjuracao.map(v=>{
  exact(v,['progressao_id','recurso_id','origem']);id(v.progressao_id);id(v.recurso_id);
  exigir(v.origem==='informado','Associação automática de conjuração bloqueada');
  const p=progressao.find(p=>p.id===v.progressao_id),r=recursos.find(r=>r.id===v.recurso_id);
  exigir(p?.fonte?.modulo==='m17','Conjuração exige registro de progressão vinculado a M17; remova a associação antes da progressão');
  exigir(r,'Recurso associado ausente; remova a associação antes do recurso');
  const par=JSON.stringify([v.progressao_id,v.recurso_id]);exigir(!pares.has(par),'Associação de conjuração duplicada');pares.add(par);
  return {...structuredClone(v),magia:p.nome,referencia:structuredClone(p.referencia)};
 });
}
export function registrarConjuracao(f,c,v){
 validarFicha(f,c);exact(v,['progressao_id','recurso_id']);
 const n=structuredClone(f);n.conjuracao??=[];n.conjuracao.push({...structuredClone(v),origem:'informado'});
 validarFicha(n,c);return n;
}
export function removerConjuracao(f,c,v){
 validarFicha(f,c);exact(v,['progressao_id','recurso_id']);
 const n=structuredClone(f),i=n.conjuracao?.findIndex(x=>x.progressao_id===v.progressao_id&&x.recurso_id===v.recurso_id);
 exigir(i>=0,'Associação de conjuração ausente');n.conjuracao.splice(i,1);if(!n.conjuracao.length)delete n.conjuracao;
 validarFicha(n,c);return n;
}

// Trilhas adjudicadas de classe. A soma é aritmética, não é nível homologado.
// As associações não afirmam relação documental, elegibilidade, concessão ou requisito.
function validarTrilhas(f,progressao,recursos){
 if(!Object.hasOwn(f,'trilhas'))return [];
 lista(f.trilhas,100);const classes=new Set(),subclasses=new Set();
 const fonte=(rid,modulo)=>{
  id(rid);const p=progressao.find(v=>v.id===rid);
  exigir(p?.fonte?.modulo===modulo,'Trilha exige progressão vinculada a '+modulo.toUpperCase()+'; remova o vínculo antes da progressão');
  return {id:p.id,nome:p.nome,referencia:structuredClone(p.referencia)};
 };
 return f.trilhas.map(t=>{
  exact(t,['classe_id','nivel','subclasse_id','talentos_ids','recursos_ids','origem']);
  exigir(t.origem==='informado','Trilha automática bloqueada');
  exigir(Number.isSafeInteger(t.nivel)&&t.nivel>=1&&t.nivel<=9999,'Nível informado: inteiro de 1 a 9999 (limite técnico)');
  const classe=fonte(t.classe_id,'m02');exigir(!classes.has(classe.referencia.id),'Classe duplicada na trilha');classes.add(classe.referencia.id);
  const subclasse=t.subclasse_id===null?null:fonte(t.subclasse_id,'m03');
  if(subclasse){exigir(!subclasses.has(subclasse.referencia.id),'Subclasse duplicada na trilha');subclasses.add(subclasse.referencia.id)}
  lista(t.talentos_ids,100);unico(t.talentos_ids);const talentos=t.talentos_ids.map(rid=>fonte(rid,'m06'));unico(talentos.map(v=>v.referencia.id));
  lista(t.recursos_ids,100);unico(t.recursos_ids);
  for(const rid of t.recursos_ids){id(rid);exigir(recursos.some(r=>r.id===rid),'Recurso de trilha ausente; remova o vínculo antes do recurso')}
  return {...structuredClone(t),classe,subclasse,talentos};
 });
}
export function registrarTrilha(f,c,v){
 validarFicha(f,c);exact(v,['classe_id','nivel','subclasse_id','talentos_ids','recursos_ids']);
 exigir(typeof v.nivel==='string'&&/^\d{1,4}$/.test(v.nivel),'Nível informado: inteiro de 1 a 9999 (limite técnico)');
 const n=structuredClone(f),t={...structuredClone(v),nivel:Number(v.nivel),origem:'informado'};
 n.trilhas??=[];const pos=n.trilhas.findIndex(x=>x.classe_id===t.classe_id);
 if(pos<0)n.trilhas.push(t);else n.trilhas[pos]=t;
 validarFicha(n,c);return n;
}
export function removerTrilha(f,c,classeId){
 validarFicha(f,c);id(classeId);const n=structuredClone(f);
 exigir(n.trilhas?.some(t=>t.classe_id===classeId),'Trilha ausente');
 n.trilhas=n.trilhas.filter(t=>t.classe_id!==classeId);if(!n.trilhas.length)delete n.trilhas;
 validarFicha(n,c);return n;
}

// Marcadores adjudicados: textos, não regras, modificadores ou duração calculada.
function validarMarcadores(f){
 if(!Object.hasOwn(f,'marcadores'))return [];
 lista(f.marcadores,100);unico(f.marcadores.map(m=>m.id));
 for(const m of f.marcadores){registro(m,['id','nome','tipo','descricao','origem']);exigir(['condicao','efeito'].includes(m.tipo),'Tipo de marcador inválido');texto(m.descricao,1000);exigir(m.origem==='informado','Marcador automático bloqueado')}
 return structuredClone(f.marcadores);
}
export function registrarMarcador(f,c,v){
 validarFicha(f,c);exact(v,['id','nome','tipo','descricao']);id(v.id);
 const n=structuredClone(f),m={...structuredClone(v),origem:'informado'};
 n.marcadores??=[];const pos=n.marcadores.findIndex(x=>x.id===m.id);if(pos<0)n.marcadores.push(m);else n.marcadores[pos]=m;
 validarFicha(n,c);return n;
}
export function removerMarcador(f,c,mid){
 validarFicha(f,c);const n=structuredClone(f);exigir(n.marcadores?.some(m=>m.id===mid),'Marcador ausente');
 n.marcadores=n.marcadores.filter(m=>m.id!==mid);if(!n.marcadores.length)delete n.marcadores;validarFicha(n,c);return n;
}
export function recuperarRecursoFicha(f,c,v){
 validarFicha(f,c);exact(v,['id','esperado','quantidade']);id(v.id);
 const r=f.recursos?.find(x=>x.id===v.id);exigir(r&&r.atual===v.esperado,'Recurso ausente ou saldo desatualizado');
 exigir(typeof v.quantidade==='string'&&/^\d{1,6}$/.test(v.quantidade)&&Number(v.quantidade)>0,'Quantidade de recuperação positiva obrigatória');
 const atual=r.atual+Number(v.quantidade);exigir(atual<=r.maximo,'Recuperação excede capacidade');
 return registrarRecurso(f,c,{id:r.id,nome:r.nome,atual:String(atual),maximo:String(r.maximo)});
}
