// Adaptador restrito: reutiliza motor de turnos, jamais fórmulas do perfil legado.
export function criarOrganizador(S,E,validarFicha,entidadesDisponiveis,escopos){
 const exigir=(v,m)=>{if(!v)throw Error(m)};
 const exact=(o,ks)=>exigir(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k)),'Campos incompatíveis');
 const txt=(v,n,required=false)=>{exigir(typeof v==='string'&&v.length<=n&&(!required||v.trim())&&v.normalize('NFC')===v,'Texto inválido');return v.trim()};
 const int=(v,a,b)=>{exigir(Number.isSafeInteger(v)&&v>=a&&v<=b,'Número informado inválido');return v};
 const same=(a,b)=>a.sistema===b.sistema&&a.ruleset===b.ruleset&&a.edicao===b.edicao;
 const clone=structuredClone;
 function iniciar(c,escopo){exigir(escopos(c).some(x=>same(x,escopo)),'Escopo indisponível');return {formato:'hub-combate-manual/1.0',escopo:clone(escopo),motor:S.change(S.fresh(),{type:'view',view:'panel'}),dados:[],homologado:false,bloquear_importacao:true}}
 function conferir(s,c){exigir(s?.formato==='hub-combate-manual/1.0'&&s.homologado===false&&s.bloquear_importacao===true,'Estado experimental inválido');exigir(escopos(c).some(x=>same(x,s.escopo)),'Escopo indisponível');S.validate(s.motor);exigir(s.dados.length===s.motor.combat.units.length&&s.motor.combat.units.every(u=>s.dados.some(d=>d.id===u.id)),'Metadados divergentes');return s}
 function entidade(c,escopo,r,modulo){exact(r,['id','revisao']);const i=entidadesDisponiveis(c,escopo).find(x=>x.id===r.id);exigir(i&&i.revisao===r.revisao&&i.modulo===modulo,'Entidade, módulo, escopo ou revisão incompatível');return {id:i.id,revisao:i.revisao,nome:i.nome,modulo:i.modulo,publicacao:i.publicacao,localizadores:clone(i.localizadores),relacoes:clone(i.relacoes),pendencias:clone(i.pendencias)}}
 function adicionar(s,c,p,ficha=null){
  conferir(s,c);exigir(!s.motor.combat.round,'Encerre a sessão antes de adicionar');
  exact(p,['origem','nome','papel','criatura','tamanho','deslocamento','iniciativa','pv_total','pv_atual','atributos','armas','equipamentos','habilidades','condicoes','recursos',...(Object.hasOwn(p??{},'ca_informada')?['ca_informada']:[])]);
  exigir(['manual','ficha','criatura'].includes(p.origem)&&E.roles.includes(p.papel),'Origem ou papel inválido');
  let nome=txt(p.nome,100,true),vinculo=null,atributos_ficha=[],inventario_ficha,recursos_ficha,conjuracao_ficha,trilhas_ficha,marcadores_ficha;
  if(p.origem==='ficha'){
   const f=validarFicha(ficha,c);exigir(same(f.escopo,s.escopo)&&p.papel==='Jogador'&&p.criatura===null,'Ficha de outro escopo ou papel incompatível');
   exigir(!f.regras_da_casa.length,'Anotações de Regras da Casa pendentes: transferência bloqueada');
   nome=f.nome;atributos_ficha=clone(f.atributos);if(f.inventario?.length)inventario_ficha=clone(f.inventario);if(f.recursos?.length)recursos_ficha=clone(f.recursos);if(f.conjuracao?.length)conjuracao_ficha=clone(f.conjuracao);if(f.trilhas?.length)trilhas_ficha=clone(f.trilhas);if(f.marcadores?.length)marcadores_ficha=clone(f.marcadores);vinculo={origem:'ficha',entidades:clone(f.entidades),pendencias:clone(f.pendencias)};
  }else if(p.origem==='criatura'){exigir(p.papel==='Inimigo','Escolha papel Inimigo para criatura de teste');vinculo=entidade(c,s.escopo,p.criatura,'m08');nome=txt(p.nome,100,true)}
  else exigir(p.criatura===null,'Referência de criatura inesperada');
  const iniciativa=int(p.iniciativa,-999,999),max=int(p.pv_total,1,999999),hp=int(p.pv_atual,0,max);
  exigir(Array.isArray(p.armas)&&p.armas.length<=30&&Array.isArray(p.equipamentos)&&p.equipamentos.length<=30,'Lista inválida');
  const armas=p.armas.map(w=>{exact(w,['nome','modalidade','ataque','dano','alcance','referencia']);exigir(['corpo_a_corpo','distancia','nao_informada'].includes(w.modalidade),'Modalidade inválida');const fonte=w.referencia===null?null:entidade(c,s.escopo,w.referencia,'m10');return {nome:txt(w.nome,100,true),modalidade:w.modalidade,ataque:txt(w.ataque,40,true),dano:txt(w.dano,180,true),alcance:txt(w.alcance,80,true),fonte,origem:'informado'}});
  const equipamentos=p.equipamentos.map(r=>entidade(c,s.escopo,r,'m11'));exigir(new Set(equipamentos.map(r=>r.id)).size===equipamentos.length,'Equipamento duplicado');
  const dados={nome,origem:p.origem,vinculo,atributos_ficha,atributos:txt(p.atributos,1000),tamanho:txt(p.tamanho,80),deslocamento:txt(p.deslocamento,120),armas,equipamentos,habilidades:txt(p.habilidades,2000),condicoes:txt(p.condicoes,1000),recursos:txt(p.recursos,1000),valores:'informados',calculos:'bloqueados'};
  if(inventario_ficha)dados.inventario_ficha=inventario_ficha;
  if(recursos_ficha)dados.recursos_ficha=recursos_ficha;
  if(conjuracao_ficha)dados.conjuracao_ficha=conjuracao_ficha;
  if(trilhas_ficha)dados.trilhas_ficha=trilhas_ficha;
  if(marcadores_ficha)dados.marcadores_ficha=marcadores_ficha;
  if(Object.hasOwn(p,'ca_informada')&&p.ca_informada!==null)dados.ca_informada=int(p.ca_informada,-999999,999999);
  // Não enviar scores, tipo de arma, salvaguardas ou condições ao motor legado.
  const unit={name:nome,role:p.papel,init:iniciativa,initiativeBonus:'',max,hp,temp:0,defense:'',conditions:'',notes:'Valores informados; sem efeitos automáticos.',size:'',speed:'',attributes:{},weaponAttacks:armas.map(w=>({name:w.nome,kind:'',attack:w.ataque,attackAdjustment:0,damage:w.dano,range:w.alcance}))};
  const motor=S.change(s.motor,{type:'add',unit});return {...s,motor,dados:[...s.dados,{...dados,id:motor.combat.seq}]};
 }
 // O snapshot de origem não muda. O histórico local é reproduzido sem enviar recursos ao motor.
 function projetarRecursos(d){
  const recursos=clone(d.recursos_ficha??[]),pilha=[],historico=d.ajustes_recursos??[];
  exigir(Array.isArray(historico)&&historico.length<=200,'Histórico de recursos inválido');
  for(const e of historico){
   exact(e,['tipo','recurso','anterior','valor',...(e.tipo==='recuperacao'?['motivo']:[])]);
   const r=recursos.find(v=>v.id===e.recurso);
   exigir(r&&r.atual===e.anterior,'Histórico de recursos divergente');
   int(e.valor,0,r.maximo);
   if(e.tipo==='recuperacao'){txt(e.motivo,200,true);exigir(e.valor>e.anterior,'Recuperação inválida');pilha.push(e)}
   else if(e.tipo==='ajuste'){exigir(e.valor!==e.anterior,'Ajuste de recurso sem alteração');pilha.push(e)}
   else{const anterior=pilha.pop();exigir(e.tipo==='desfazer'&&anterior&&anterior.recurso===e.recurso&&anterior.valor===e.anterior&&anterior.anterior===e.valor,'Desfazer recurso divergente')}
   r.atual=e.valor;
  }
  return {recursos,pilha};
 }
 function ajustarRecurso(s,a){
  const undo=a.type==='desfazer_recurso',recuperar=a.type==='recuperar_recurso_informado';
  exact(a,undo?['type','id']:recuperar?['type','id','recurso','esperado','quantidade','motivo']:['type','id','recurso','esperado','valor']);
  const d=s.dados.find(v=>v.id===a.id);
  exigir(d?.origem==='ficha'&&d.recursos_ficha?.length,'Combatente sem recursos de ficha');
  const {recursos,pilha}=projetarRecursos(d),historico=d.ajustes_recursos??[];
  exigir(historico.length<200,'Limite de ajustes de recursos');
  let e;
  if(undo){
   const ultimo=pilha.at(-1);exigir(ultimo,'Nenhum ajuste de recurso para desfazer');
   e={tipo:'desfazer',recurso:ultimo.recurso,anterior:ultimo.valor,valor:ultimo.anterior};
  }else{
   if(!recuperar)exigir(s.motor.combat.round>0,'Inicie o combate antes de ajustar recursos');
   const r=recursos.find(v=>v.id===a.recurso);exigir(r,'Recurso ausente');
   exigir(r.atual===a.esperado,'Saldo de recurso desatualizado');
   const valor=recuperar?int(r.atual+int(a.quantidade,1,999999),0,r.maximo):int(a.valor,0,r.maximo);exigir(valor!==r.atual,'Ajuste de recurso sem alteração');
   e=recuperar?{tipo:'recuperacao',recurso:r.id,anterior:r.atual,valor,motivo:txt(a.motivo,200,true)}:{tipo:'ajuste',recurso:r.id,anterior:r.atual,valor};
  }
  const dados=s.dados.map(v=>v.id===a.id?{...v,ajustes_recursos:[...historico,e]}:v);
  return {...s,dados};
 }
 // Histórico independente do motor; inclusão e retirada explícitas.
 function projetarMarcadores(d){
  const ativos=clone(d.marcadores_ficha??[]),historico=d.ajustes_marcadores??[];
  exigir(Array.isArray(historico)&&historico.length<=200,'Histórico de marcadores inválido');
  for(const e of historico){
   if(e.tipo==='incluir'){exact(e,['tipo','marcador']);const m=e.marcador;
    exact(m,['id','nome','tipo','descricao','origem']);exigir(typeof m.id==='string'&&/^[a-z0-9][a-z0-9._-]{0,127}$/.test(m.id),'ID de marcador inválido');
    txt(m.nome,200,true);txt(m.descricao,1000,true);exigir(['condicao','efeito'].includes(m.tipo)&&m.origem==='informado','Marcador inválido');exigir(!ativos.some(v=>v.id===m.id)&&ativos.length<100,'Marcador duplicado ou limite atingido');ativos.push(clone(m));
   }else{exact(e,['tipo','id']);const i=ativos.findIndex(v=>v.id===e.id);exigir(e.tipo==='retirar'&&i>=0,'Marcador ausente');ativos.splice(i,1)}
  }
  return ativos;
 }
 function ajustarMarcador(s,a){
  const incluir=a.type==='marcador_informado';exact(a,incluir?['type','id','marcador']:['type','id','marcador_id']);
  exigir(s.motor.combat.round>0,'Inicie o combate antes de alterar marcadores');
  const d=s.dados.find(v=>v.id===a.id);exigir(d,'Combatente ausente');
  if(incluir)exact(a.marcador,['id','nome','tipo','descricao']);
  const e=incluir?{tipo:'incluir',marcador:{...clone(a.marcador),origem:'informado'}}:{tipo:'retirar',id:a.marcador_id};
  const n={...d,ajustes_marcadores:[...(d.ajustes_marcadores??[]),e]};projetarMarcadores(n);
  return {...s,dados:s.dados.map(v=>v.id===a.id?n:v)};
 }
 function acao(s,c,a){
  conferir(s,c);exigir(a&&typeof a.type==='string','Ação inválida');if(['recurso_informado','recuperar_recurso_informado','desfazer_recurso'].includes(a.type))return ajustarRecurso(s,a);if(['marcador_informado','retirar_marcador'].includes(a.type))return ajustarMarcador(s,a);let motor;
  if(a.type==='pv_informado'){exact(a,['type','id','valor']);const u=s.motor.combat.units.find(u=>u.id===a.id);exigir(u,'Combatente ausente');motor=S.change(s.motor,{type:'edit',id:a.id,unit:{hp:int(a.valor,0,u.max)}})}
  else{exigir(['start','next','end','pause','resume','undo'].includes(a.type),'Mecânica ou ação bloqueada');exact(a,['type']);motor=S.change(s.motor,a)}
  const dados=s.dados.filter(d=>motor.combat.units.some(u=>u.id===d.id));return {...s,motor,dados};
 }
 function resumoDados(d){
  const dados=clone(d);
  if(d.ajustes_marcadores?.length||d.marcadores_ficha?.length)dados.marcadores_combate=projetarMarcadores(d);
  if(d.ajustes_recursos?.length){const {recursos,pilha}=projetarRecursos(d);dados.recursos_combate=recursos;dados.pode_desfazer_recurso=!!pilha.length}
  return dados;
 }
 function resumo(s,c){conferir(s,c);return {rodada:s.motor.combat.round,ativo:s.motor.combat.active,pausado:s.motor.combat.paused,pode_desfazer:!!s.motor.history.length,combatentes:E.order(s.motor.combat).map(u=>({id:u.id,nome:u.name,papel:u.role,iniciativa:u.init,pv_total:u.max,pv_atual:u.hp,...resumoDados(s.dados.find(d=>d.id===u.id)),calculos:'bloqueados'})),historico:[...s.motor.combat.log],homologado:false,bloquear_importacao:true}}
 return Object.freeze({iniciar,adicionar,acao,resumo});
}
