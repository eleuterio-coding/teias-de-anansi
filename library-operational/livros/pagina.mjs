import {dados} from './biblioteca-dados.mjs';
const {projection,taxonomia}=dados;
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
export function paginaExperimental(R){
 const h=R.createElement;
 return function BibliotecaExperimental(){
  const [sistema,ss]=R.useState(''),[edicao,se]=R.useState(''),[pub,sp]=R.useState(''),[mod,sm]=R.useState(''),[q,sq]=R.useState(''),[page,pg]=R.useState(0);
  const select=(label,v,set,options)=>h('label',{key:label},label,h('select',{'aria-label':label,value:v,onChange:e=>{set(e.target.value);pg(0)}},h('option',{value:''},'Todos'),...options.map(([k,n])=>h('option',{key:k,value:k},n))));
  const opts=a=>[...new Set(a)].sort().map(v=>[v,v]);
  const rows=projection.itens.filter(i=>(!sistema||i.sistema===sistema)&&(!edicao||i.edicao===edicao)&&(!pub||i.publicacao===pub)&&(!mod||i.modulo===mod)&&norm([i.nome,...i.aliases,i.resumo,i.id].join(' ')).includes(norm(q)));
  return h('section',{className:'hub-panel hub-section','aria-label':'Biblioteca experimental PT-BR'},
    h('h2',null,'Biblioteca experimental PT-BR'),h('p',{className:'hub-dashboard-notice'},'Dados fictícios recuperados de armazenamento isolado. Somente consulta; importação bloqueada. Nenhum livro real admitido.'),
    h('h3',null,'Sistemas, edições e publicações'),h('ul',{className:'hub-tile-grid'},...projection.publicacoes.map(p=>h('li',{key:p.publicacao_id,className:'hub-tile'},h('span',{className:'hub-tile-copy'},h('strong',null,p.titulo),h('small',null,p.sistema+' · '+p.edicoes.join(', ')))))),
    h('h3',null,'Consulta por módulo'),h('div',{className:'hub-library-filters'},select('Sistema',sistema,ss,opts(projection.itens.map(i=>i.sistema))),select('Edição',edicao,se,opts(projection.itens.map(i=>i.edicao))),select('Publicação',pub,sp,projection.publicacoes.map(p=>[p.publicacao_id,p.titulo])),select('Módulo',mod,sm,[...taxonomia.modulos.map(m=>[m.id.toLowerCase(),m.nome]),...opts(projection.itens.filter(i=>i.modulo.startsWith('nativo-')).map(i=>i.modulo))]),h('label',null,'Busca',h('input',{'aria-label':'Busca',type:'search',value:q,onChange:e=>{sq(e.target.value);pg(0)}}))),
    h('p',{role:'status'},rows.length+' registros na consulta experimental'),
    h('div',{className:'hub-library-results'},...rows.slice(page*2,page*2+2).map(i=>h('article',{key:i.id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,i.nome),h('small',null,i.sistema+' · '+i.edicao+' · '+i.modulo),h('p',null,i.resumo),h('p',null,'Publicação: '+i.publicacao+' · Página PDF: '+i.localizadores[0].pagina_pdf),h('p',null,'Revisão: '+i.revisao.slice(0,12)+' · Referências pendentes: '+i.relacoes_pendentes),h('p',null,i.pendencias.join('; ')))))),
    h('div',{className:'hub-filter'},h('button',{type:'button',className:'ds-button ds-button--secondary',disabled:page===0,onClick:()=>pg(page-1)},'Anterior'),h('button',{type:'button',className:'ds-button ds-button--secondary',disabled:(page+1)*2>=rows.length,onClick:()=>pg(page+1)},'Próxima')),
    h('p',null,'As Regras da Casa permanecem em uma camada distinta e não são exibidas nesta consulta.'));
 }
}
