import {pedir} from './operacao-remota.mjs';
export function paginaBibliotecaRemota(R){
 const h=R.createElement,init={sistema:'',edicao:'',publicacao:'',modulo:'',busca:'',offset:0,limite:2};
 return function Biblioteca({d,camp}){
  const [f,sf]=R.useState(init),[q,sq]=R.useState(null),[err,se]=R.useState('');
  R.useEffect(()=>{let live=true;sq(null);se('');pedir('consulta',{campanha:camp,filtros:f}).then(v=>{if(live){if(v.geracao!==d.catalogo.geracao)se('Catálogo mudou; atualize do servidor.');else sq(v)}}).catch(e=>{if(live)se(e.message)});return()=>{live=false}},[camp,d.estado.geracao,d.catalogo.geracao,f]);
  const opts=xs=>[...new Set(xs)].sort().map(x=>[x,x]);
  const select=(l,k,options)=>h('label',null,l,h('select',{'aria-label':l,value:f[k],onChange:e=>sf(old=>({...old,[k]:e.target.value,offset:0}))},h('option',{value:''},'Todos'),...options.map(([v,n])=>h('option',{key:v,value:v},n))));
  const items=d.projection.itens;
  return h('section',{className:'hub-panel hub-section','aria-label':'Biblioteca experimental PT-BR'},h('h2',null,'Biblioteca experimental PT-BR'),h('p',null,'Consulta autorizada ao armazenamento, filtros e paginação no servidor.'),
   h('div',{className:'hub-library-filters'},select('Sistema','sistema',opts(items.map(i=>i.sistema))),select('Edição','edicao',opts(items.map(i=>i.edicao))),select('Publicação','publicacao',d.projection.publicacoes.map(p=>[p.publicacao_id,p.titulo])),select('Módulo','modulo',[...d.taxonomia.modulos.map(m=>[m.id.toLowerCase(),m.nome]),...opts(items.filter(i=>i.modulo.startsWith('nativo-')).map(i=>i.modulo))]),h('label',null,'Busca',h('input',{'aria-label':'Busca',value:f.busca,onChange:e=>sf(old=>({...old,busca:e.target.value,offset:0}))}))),
   err&&h('p',{role:'alert'},err),q&&h(R.Fragment,null,h('p',{role:'status'},q.total+' registros na consulta experimental'),h('div',{className:'hub-library-results'},...q.itens.map(i=>h('article',{key:i.id,className:'hub-tile'},h('div',{className:'hub-tile-copy'},h('strong',null,i.nome),h('p',null,i.sistema+' · '+i.edicao+' · '+i.modulo),h('p',null,i.resumo),h('p',null,'Publicação: '+i.publicacao+' · Página PDF: '+i.localizadores[0].pagina_pdf),h('p',null,'Revisão: '+i.revisao.slice(0,12)),h('p',null,i.pendencias.join('; ')))))),h('button',{type:'button',className:'ds-button ds-button--secondary',disabled:f.offset===0,onClick:()=>sf(old=>({...old,offset:old.offset-2}))},'Anterior'),h('button',{type:'button',className:'ds-button ds-button--secondary',disabled:f.offset+2>=q.total,onClick:()=>sf(old=>({...old,offset:old.offset+2}))},'Próxima')));
 }
}
