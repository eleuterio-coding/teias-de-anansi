const blank=()=>({titulo:'',texto:'',prioridade:'0',alvo:'',referencia:''});
export function paginaCasaRemota(R){
 const h=R.createElement,btn=(n,f,d=false)=>h('button',{type:'button',className:'ds-button ds-button--secondary',onClick:f,disabled:d},n),grid=(...x)=>h('div',{className:'hub-library-filters'},...x);
 const input=(l,v,set,type='text',max=100)=>h('label',null,l,h('input',{'aria-label':l,value:v,type,maxLength:max,onChange:e=>set(e.target.value)}));
 const select=(l,v,set,opts)=>h('label',null,l,h('select',{'aria-label':l,value:v,onChange:e=>set(e.target.value)},h('option',{value:''},'Selecione'),...opts.map(([k,n])=>h('option',{key:k,value:k},n))));
 return function Casa({papel,d,x,camp,send,busy}){
  const catalogo=d.catalogo,area='biblioteca',e={campanha:camp,sistema:x.meta.sistema,ruleset:x.meta.ruleset,edicao:x.meta.edicao},s={geracao:x.meta.geracao_regras},match=true,escopoAtual=null;
  const admin=papel==='dm'&&!x.desatualizado;
  const [form,sf]=R.useState(blank),[editing,sd]=R.useState(null),[err,sr]=R.useState('');
  const run=f=>{sr('');try{f()}catch(x){sr(x.message)}};
  const set=(k,v)=>sf(old=>({...old,[k]:v}));
  const rows=x.regras;
  const refs=e?catalogo.itens.filter(i=>i.sistema===e.sistema&&i.ruleset===e.ruleset&&i.edicao===e.edicao):[];
  const dados=()=>{if(!/^\d+$/.test(form.prioridade))throw Error('Prioridade inteira obrigatória');const i=refs.find(i=>i.id===form.referencia);return {titulo:form.titulo,texto:form.texto,prioridade:Number(form.prioridade),alvo:form.alvo,referencia:i?{id:i.id,revisao:i.revisao}:null,origem:'fixture_sintetica',aplicada:false}};
  const update=a=>send({tipo:'regra',contexto:x.id,acao:{...a,geracao:s.geracao}}).catch(e=>sr(e.message));
  const save=()=>run(()=>{const a=editing?{tipo:'revisar',id:editing.id,revisao:editing.atual.numero,dados:dados()}:{tipo:'cadastrar',id:crypto.randomUUID(),escopo:e,dados:dados()};send({tipo:'regra',contexto:x.id,acao:{...a,geracao:s.geracao}}).then(()=>{sf(blank());sd(null)}).catch(e=>sr(e.message))});
  return h('section',{'aria-label':'Regras da Casa experimentais',className:'hub-panel hub-section'},h('h2',null,'Regras da Casa — '+(area==='biblioteca'?'cadastro consultivo':area==='ficha'?'contexto da ficha':'contexto do combate')),h('p',{className:'hub-dashboard-notice'},'Somente exemplos fictícios, histórico persistente no servidor. Campanhas de teste não são vínculos reais. Ativação consultiva; nenhuma regra modifica ficha ou combate.'),
   err&&h('p',{role:'alert'},err),
   admin&&match&&s&&h(R.Fragment,null,h('h3',null,editing?'Nova revisão':'Cadastrar exemplo'),grid(input('Título fictício',form.titulo,v=>set('titulo',v)),input('Texto fictício da regra',form.texto,v=>set('texto',v),'text',1000),input('Prioridade',form.prioridade,v=>set('prioridade',v),'number'),input('Chave de conflito',form.alvo,v=>set('alvo',v)),select('Referência da Biblioteca',form.referencia,v=>set('referencia',v),refs.map(i=>[i.id,i.nome+' · '+i.modulo]))),btn(editing?'Registrar revisão':'Cadastrar regra',save,busy||!form.titulo.trim()||!form.texto.trim()||!form.alvo.trim()),editing&&btn('Cancelar revisão',()=>{sd(null);sf(blank())})),
   h('p',{role:'status'},rows.filter(r=>r.ativa).length+' regras consultivas ativas'),
   h('ul',{className:'hub-tile-grid'},...rows.filter(r=>area==='biblioteca'?admin||r.ativa:!!escopoAtual&&r.ativa).map(r=>h('li',{key:r.id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,r.atual.titulo),h('p',null,r.atual.texto),h('p',null,'Revisão '+r.atual.numero+' · Prioridade '+r.atual.prioridade+' · '+(r.ativa?'Ativa para consulta':'Inativa')),h('p',null,'Aplicação bloqueada'),r.atual.referencia&&h('p',null,'Referência: '+refs.find(i=>i.id===r.atual.referencia.id)?.nome),r.conflitos?.length>0&&h('p',null,'Conflitos declarados: '+r.conflitos.map(c=>c.titulo).join(', ')),admin&&h(R.Fragment,null,h('details',null,h('summary',null,'Histórico de revisões'),...r.historico.map(v=>h('p',{key:v.numero},'Revisão '+v.numero+': '+v.titulo+' · '+v.texto))),btn('Revisar '+r.atual.titulo,()=>{sd(r);sf({titulo:r.atual.titulo,texto:r.atual.texto,prioridade:String(r.atual.prioridade),alvo:r.atual.alvo,referencia:r.atual.referencia?.id??''})}),btn((r.ativa?'Desativar ':'Ativar ')+r.atual.titulo,()=>update({tipo:r.ativa?'desativar':'ativar',id:r.id,revisao:r.atual.numero}))))))));
 }
}
