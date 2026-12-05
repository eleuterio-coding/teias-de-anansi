import {campanhas,recuperar,gravar,escolherContexto,lerContexto,consultar,vinculoConsultivo} from './casa-core.mjs';
import {catalogo} from './combate-catalogo.mjs';
const scopes=[...new Map(catalogo.itens.map(i=>[JSON.stringify([i.sistema,i.ruleset,i.edicao]),{sistema:i.sistema,ruleset:i.ruleset,edicao:i.edicao}])).values()];
const blank=()=>({titulo:'',texto:'',prioridade:'0',alvo:'',referencia:''});
export function paginaCasa(R){
 const h=R.createElement,btn=(n,f,d=false)=>h('button',{type:'button',className:'ds-button ds-button--secondary',onClick:f,disabled:d},n),grid=(...x)=>h('div',{className:'hub-library-filters'},...x);
 const input=(l,v,set,type='text',max=100)=>h('label',null,l,h('input',{'aria-label':l,value:v,type,maxLength:max,onChange:e=>set(e.target.value)}));
 const select=(l,v,set,opts)=>h('label',null,l,h('select',{'aria-label':l,value:v,onChange:e=>set(e.target.value)},h('option',{value:''},'Selecione'),...opts.map(([k,n])=>h('option',{key:k,value:k},n))));
 return function Casa({papel,area,escopoAtual=null}){
  const admin=area==='biblioteca'&&papel==='dm';
  const [s,ss]=R.useState(null),[e,se]=R.useState(null),[camp,sc]=R.useState(''),[scope,sp]=R.useState(''),[form,sf]=R.useState(blank),[editing,sd]=R.useState(null),[err,sr]=R.useState('');
  const run=f=>{sr('');try{f()}catch(x){sr(x.message)}};
  R.useEffect(()=>{run(()=>{const c=lerContexto(sessionStorage,catalogo);ss(recuperar(sessionStorage,catalogo));se(c);if(c){sc(c.campanha);sp(JSON.stringify({sistema:c.sistema,ruleset:c.ruleset,edicao:c.edicao}))}})},[]);
  const set=(k,v)=>sf(old=>({...old,[k]:v}));
  const match=e&&(!escopoAtual||(e.sistema===escopoAtual.sistema&&e.ruleset===escopoAtual.ruleset&&e.edicao===escopoAtual.edicao));
  const rows=s&&e&&match?consultar(s,catalogo,e):[];
  const refs=e?catalogo.itens.filter(i=>i.sistema===e.sistema&&i.ruleset===e.ruleset&&i.edicao===e.edicao):[];
  const dados=()=>{if(!/^\d+$/.test(form.prioridade))throw Error('Prioridade inteira obrigatória');const i=refs.find(i=>i.id===form.referencia);return {titulo:form.titulo,texto:form.texto,prioridade:Number(form.prioridade),alvo:form.alvo,referencia:i?{id:i.id,revisao:i.revisao}:null,origem:'fixture_sintetica',aplicada:false}};
  const update=a=>run(()=>ss(gravar(sessionStorage,catalogo,{...a,geracao:s.geracao},papel)));
  const save=()=>run(()=>{const a=editing?{tipo:'revisar',id:editing.id,revisao:editing.atual.numero,dados:dados()}:{tipo:'cadastrar',id:crypto.randomUUID(),escopo:e,dados:dados()};ss(gravar(sessionStorage,catalogo,{...a,geracao:s.geracao},papel));sf(blank());sd(null)});
  return h('section',{'aria-label':'Regras da Casa experimentais',className:'hub-panel hub-section'},h('h2',null,'Regras da Casa — '+(area==='biblioteca'?'cadastro consultivo':area==='ficha'?'contexto da ficha':'contexto do combate')),h('p',{className:'hub-dashboard-notice'},'Somente exemplos fictícios, uma aba. Campanhas de teste não são vínculos reais. Ativação consultiva; nenhuma regra modifica ficha ou combate.'),
   err&&h('p',{role:'alert'},err),
   grid(select('Campanha fictícia',camp,sc,campanhas.map(x=>[x.id,x.nome])),select('Escopo das Regras da Casa',scope,sp,scopes.map(x=>[JSON.stringify(x),x.sistema+' · '+x.edicao])),btn('Selecionar contexto',()=>run(()=>{const next=escolherContexto(sessionStorage,catalogo,{campanha:camp,...JSON.parse(scope)});se(next);sf(blank());sd(null)}),!camp||!scope)),
   e&&h('p',null,'Contexto selecionado: '+campanhas.find(x=>x.id===e.campanha).nome+' · '+e.sistema+' · '+e.edicao),
   !match&&e&&h('p',null,'Contexto incompatível com o sistema e edição atuais. Nenhuma regra vinculada.'),
   area!=='biblioteca'&&match&&escopoAtual&&s&&h('p',null,'Vínculos consultivos: '+vinculoConsultivo(s,catalogo,e,escopoAtual).regras.length+' · Aplicação bloqueada'),
   area!=='biblioteca'&&!escopoAtual&&h('p',null,'Selecione primeiro o sistema e edição da ficha ou sessão.'),
   admin&&match&&s&&h(R.Fragment,null,h('h3',null,editing?'Nova revisão':'Cadastrar exemplo'),grid(input('Título fictício',form.titulo,v=>set('titulo',v)),input('Texto fictício da regra',form.texto,v=>set('texto',v),'text',1000),input('Prioridade',form.prioridade,v=>set('prioridade',v),'number'),input('Chave de conflito',form.alvo,v=>set('alvo',v)),select('Referência da Biblioteca',form.referencia,v=>set('referencia',v),refs.map(i=>[i.id,i.nome+' · '+i.modulo]))),btn(editing?'Registrar revisão':'Cadastrar regra',save,!form.titulo.trim()||!form.texto.trim()||!form.alvo.trim()),editing&&btn('Cancelar revisão',()=>{sd(null);sf(blank())})),
   h('p',{role:'status'},rows.filter(r=>r.ativa).length+' regras consultivas ativas'),
   h('ul',{className:'hub-tile-grid'},...rows.filter(r=>area==='biblioteca'?admin||r.ativa:!!escopoAtual&&r.ativa).map(r=>h('li',{key:r.id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,r.atual.titulo),h('p',null,r.atual.texto),h('p',null,'Revisão '+r.atual.numero+' · Prioridade '+r.atual.prioridade+' · '+(r.ativa?'Ativa para consulta':'Inativa')),h('p',null,'Aplicação bloqueada'),r.atual.referencia&&h('p',null,'Referência: '+refs.find(i=>i.id===r.atual.referencia.id)?.nome),r.conflitos.length>0&&h('p',null,'Conflitos declarados: '+r.conflitos.map(c=>c.titulo).join(', ')),admin&&h(R.Fragment,null,h('details',null,h('summary',null,'Histórico de revisões'),...r.historico.map(v=>h('p',{key:v.numero},'Revisão '+v.numero+': '+v.titulo+' · '+v.texto))),btn('Revisar '+r.atual.titulo,()=>{sd(r);sf({titulo:r.atual.titulo,texto:r.atual.texto,prioridade:String(r.atual.prioridade),alvo:r.atual.alvo,referencia:r.atual.referencia?.id??''})}),btn((r.ativa?'Desativar ':'Ativar ')+r.atual.titulo,()=>update({tipo:r.ativa?'desativar':'ativar',id:r.id,revisao:r.atual.numero}))))))));
 }
}
