import {catalogo} from './ficha-catalogo.mjs';
import {etapas,escopos,entidadesDisponiveis,novaFicha,validarFicha,guardarRascunho,recuperarRascunho,descartarRascunho} from './ficha-core.mjs';
const scopes=escopos(catalogo),key=x=>JSON.stringify(x);
const newId=()=>crypto.randomUUID();
export function paginaFicha(R){
 const h=R.createElement;
 const button=(label,onClick,disabled=false)=>h('button',{type:'button',className:'ds-button ds-button--secondary',onClick,disabled},label);
 const input=(label,value,set,max=200)=>h('label',null,label,h('input',{'aria-label':label,value,maxLength:max,onChange:e=>set(e.target.value)}));
 const select=(label,value,set,opts)=>h('label',null,label,h('select',{'aria-label':label,value,onChange:e=>set(e.target.value)},h('option',{value:''},'Selecione'),...opts.map(([v,l])=>h('option',{key:v,value:v},l))));
 const grid=(...children)=>h('div',{className:'hub-library-filters'},...children);
 return function FichaExperimental({rota}){
  const [f,sf]=R.useState(null),[step,st]=R.useState(rota.endsWith('/evolucao')?4:0),[nome,sn]=R.useState(''),[esc,se]=R.useState(''),[erro,ser]=R.useState(''),[msg,sm]=R.useState(''),[ent,sent]=R.useState('');
  const [label,sl]=R.useState(''),[valor,sv]=R.useState(''),[extra,sx]=R.useState('');
  R.useEffect(()=>{try{const r=recuperarRascunho(sessionStorage,catalogo);if(r){sf(r);sn(r.nome);se(key(r.escopo))}}catch(e){ser('Rascunho não recuperado: '+e.message)}},[]);
  const run=fn=>{ser('');sm('');try{fn()}catch(e){ser(e.message)}};
  const change=fn=>run(()=>{if(!f)throw Error('Crie uma ficha de teste primeiro');const n=structuredClone(f);fn(n);validarFicha(n,catalogo);sf(n)});
  const clear=()=>{sl('');sv('');sx('');sent('')};
  const nav=i=>{clear();st(i);ser('');sm('')};
  const create=()=>run(()=>{if(f)throw Error('Descarte o rascunho antes de trocar o escopo');const n=novaFicha(JSON.parse(esc),nome);validarFicha(n,catalogo);sf(n);nav(1)});
  const save=()=>run(()=>{guardarRascunho(sessionStorage,f,catalogo);sm('Rascunho fictício guardado nesta aba.')});
  const discard=()=>run(()=>{descartarRascunho(sessionStorage);sf(null);sn('');se('');nav(0);sm('Rascunho descartado.')});
  const add=(kind)=>{change(n=>{const base={id:newId(),nome:label};if(kind==='atributos')n[kind].push({...base,valor,origem:'informado'});if(kind==='escolhas')n[kind].push({...base,opcoes:valor.split('|').map(v=>v.trim()),selecionada:null,origem:'informado'});if(kind==='progressao')n[kind].push({...base,patamar:valor,notas:extra,origem:'informado'});if(kind==='regras_da_casa')n[kind].push({...base,texto:valor,aplicada:false})});clear()};
  const remove=(kind,id)=>change(n=>{n[kind]=n[kind].filter(x=>x.id!==id)});
  const r=f?validarFicha(f,catalogo):null,disponiveis=f?entidadesDisponiveis(catalogo,f.escopo):[];
  const rows=(kind,render)=>h('ul',{className:'hub-tile-grid'},...f[kind].map(x=>h('li',{key:x.id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,x.nome),render(x),button('Remover '+x.nome,()=>remove(kind,x.id))))));
  return h('section',{'aria-label':'Criação experimental PT-BR',className:'hub-panel hub-section'},
   h('h2',null,'Fichas experimentais — '+(rota.endsWith('/evolucao')?'Evolução':rota.endsWith('/fichas')?'Rascunho':'Criação guiada')),
   h('p',{className:'hub-dashboard-notice'},'Somente dados fictícios. Não informe dados pessoais ou regras reais. Um rascunho por aba de homologação. Nenhum cálculo, benefício, progressão automática ou ficha homologada.'),
   erro&&h('p',{role:'alert'},erro),msg&&h('p',{role:'status'},msg),
   !f?h('div',null,grid(input('Nome fictício',nome,sn,100),select('Sistema e edição',esc,se,scopes.map(x=>[key(x),x.sistema+' · '+x.edicao]))),button('Criar rascunho',create,!nome.trim()||!esc),button('Limpar rascunho local',discard)):
   h(R.Fragment,null,h('p',null,f.nome+' · '+f.escopo.sistema+' · '+f.escopo.edicao),
    h('nav',{className:'hub-filter','aria-label':'Etapas da ficha'},...etapas.map((x,i)=>h('button',{key:x,type:'button',className:'ds-button '+(i===step?'ds-button--primary':'ds-button--secondary'),'aria-current':i===step?'step':undefined,onClick:()=>nav(i)},x))),
    h('h3',null,etapas[step]),
    step===0&&grid(input('Nome do rascunho',f.nome,v=>change(n=>{n.nome=v}),100)),
    step===1&&h(R.Fragment,null,select('Entidade da Biblioteca',ent,sent,disponiveis.filter(i=>!f.entidades.some(e=>e.id===i.id)).map(i=>[i.id,i.nome+' · '+i.modulo])),button('Vincular entidade',()=>change(n=>{const i=disponiveis.find(x=>x.id===ent);if(!i)throw Error('Selecione entidade');n.entidades.push({id:i.id,revisao:i.revisao});sent('')}),!ent),
     h('ul',{className:'hub-tile-grid'},...r.entidades.map(i=>h('li',{key:i.id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,i.nome),h('p',null,'Publicação: '+i.publicacao+' · Revisão: '+i.revisao.slice(0,12)),h('p',null,'Página PDF: '+i.localizadores[0].pagina_pdf),...i.dependencias.map((d,j)=>h('p',{key:j},d.tipo+' — '+d.estado+' — '+d.motivo)),button('Desvincular '+i.nome,()=>remove('entidades',i.id))))))),
    step===2&&h(R.Fragment,null,h('p',null,'Atributos informados manualmente, sem modificadores ou limites mecânicos presumidos.'),grid(input('Nome do atributo',label,sl),input('Valor informado',valor,sv,100)),button('Adicionar atributo',()=>add('atributos'),!label.trim()||!valor.trim()),rows('atributos',x=>h('p',null,x.valor+' (informado)'))),
    step===3&&h(R.Fragment,null,h('p',null,'Opções fictícias declaradas manualmente; não demonstram elegibilidade.'),grid(input('Nome da escolha',label,sl),input('Opções separadas por |',valor,sv,1000)),button('Adicionar escolha',()=>add('escolhas'),!label.trim()||!valor.trim()),rows('escolhas',x=>select('Resposta '+x.nome,x.selecionada??'',v=>change(n=>{n.escolhas.find(e=>e.id===x.id).selecionada=v||null}),x.opcoes.map(o=>[o,o])))),
    step===4&&h(R.Fragment,null,h('p',null,'Registro de evolução, sem validar níveis, requisitos, PV ou efeitos.'),grid(input('Nome do registro',label,sl),input('Patamar informado',valor,sv,100),input('Notas de progressão',extra,sx,1000)),button('Adicionar progressão',()=>add('progressao'),!label.trim()||!valor.trim()||!extra.trim()),rows('progressao',x=>h('p',null,x.patamar+' · '+x.notas))),
    step===5&&h(R.Fragment,null,h('p',null,'Camada de anotações fictícias independente, nunca aplicada às regras oficiais.'),grid(input('Nome da anotação',label,sl),input('Texto fictício',valor,sv,1000)),button('Adicionar anotação',()=>add('regras_da_casa'),!label.trim()||!valor.trim()),rows('regras_da_casa',x=>h('p',null,x.texto+' — não aplicada'))),
    step===6&&h('section',{'aria-label':'Resumo estrutural'},h('p',null,'Entidades: '+f.entidades.length+' · Atributos: '+f.atributos.length+' · Escolhas: '+f.escolhas.length+' · Progressão: '+f.progressao.length+' · Anotações: '+f.regras_da_casa.length),h('ul',null,...r.pendencias.map((p,i)=>h('li',{key:i},p))),h('p',null,'Validação estrutural apenas. Ficha final bloqueada.')),
    h('div',{className:'hub-filter'},button('Etapa anterior',()=>nav(step-1),step===0),button('Próxima etapa',()=>nav(step+1),step===6),button('Guardar rascunho local',save),button('Descartar rascunho',discard))));
 }
}
