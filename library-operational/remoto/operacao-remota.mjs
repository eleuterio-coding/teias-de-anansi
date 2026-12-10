import {paginaFichaRemota} from './ficha-remota.mjs';
import {paginaCombateRemoto} from './combate-remoto.mjs';
import {paginaCasaRemota} from './casa-remota.mjs';
import {paginaBibliotecaRemota} from './biblioteca-remota.mjs';
export async function pedir(path,body){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin'}),v=await r.json();
 if(!r.ok){const e=Error(v.erro??'Operação recusada');e.status=r.status;throw e}return v;
}
const scope=x=>({sistema:x.sistema,ruleset:x.ruleset,edicao:x.edicao});
function paginaHistorico(R){
 const h=R.createElement,limite=5;
 return function Historico({d,camp,papel}){
  const [tipo,st]=R.useState(''),[offset,so]=R.useState(0),[q,sq]=R.useState(null),[err,se]=R.useState(''),[loading,sl]=R.useState(false);
  R.useEffect(()=>{let live=true;sq(null);se('');if(!tipo){sl(false);return}sl(true);
   pedir('historico',{campanha:camp,filtro:{tipo,offset,limite}}).then(v=>{if(live){if(v.geracao!==d.estado.geracao||v.geracao_catalogo!==d.catalogo.geracao)se('Histórico mudou; atualize do servidor.');else sq(v)}}).catch(e=>{if(live)se(e.message)}).finally(()=>{if(live)sl(false)});return()=>{live=false}
  },[camp,tipo,offset,d.estado.geracao,d.catalogo.geracao]);
  const options=[['catalogo','Biblioteca'],['fichas','Fichas'],...(papel==='dm'?[['regras','Regras da Casa'],['combate','Combates'],['operacoes','Operações e auditoria']]:[])];
  const btn=(n,f,disabled)=>h('button',{type:'button',className:'ds-button ds-button--secondary',disabled,onClick:f},n);
  const dados=v=>h('pre',{style:{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxWidth:'100%',fontSize:'0.875rem'}},JSON.stringify(v,null,2));
  return h('section',{className:'hub-panel hub-section','aria-label':'Histórico persistente'},h('h3',null,'Histórico de revisões'),h('p',null,'Consulta de registros sintéticos, somente leitura. Revisões antigas não substituem o estado vigente.'),
   h('label',null,'Tipo de histórico',h('select',{'aria-label':'Tipo de histórico',value:tipo,onChange:e=>{st(e.target.value);so(0)}},h('option',{value:''},'Selecione'),...options.map(([v,n])=>h('option',{key:v,value:v},n)))),
   loading&&h('p',{role:'status'},'Carregando histórico…'),err&&h('p',{role:'alert'},err),
   q&&h(R.Fragment,null,h('p',{role:'status'},q.total+' registros históricos'),h('ol',null,...q.itens.map((v,i)=>h('li',{key:offset+i},h('details',null,h('summary',null,v.titulo),dados(v.dados))))),
    h('div',{className:'hub-filter'},btn('Página anterior do histórico',()=>so(offset-limite),offset===0),btn('Próxima página do histórico',()=>so(offset+limite),offset+limite>=q.total)),
    q.auditoria&&h('details',null,h('summary',null,'Auditoria transacional da campanha'),dados(q.auditoria))));
 }
}
export function paginaOperacao(R){
 const h=R.createElement,Ficha=paginaFichaRemota(R),Combate=paginaCombateRemoto(R),Casa=paginaCasaRemota(R),Biblioteca=paginaBibliotecaRemota(R),Historico=paginaHistorico(R);
 const btn=(t,f,d=false)=>h('button',{type:'button',className:'ds-button ds-button--secondary',onClick:f,disabled:d},t);
 const select=(l,v,set,opts,disabled=false)=>h('label',null,l,h('select',{'aria-label':l,value:v,disabled,onChange:e=>set(e.target.value)},h('option',{value:''},'Selecione'),...opts.map(([k,n])=>h('option',{key:k,value:k},n))));
 return function Operacao({rota,papel}){
  const [camp,sc]=R.useState('teste-campanha-a'),[d,sd]=R.useState(null),[ctx,sctx]=R.useState(''),[esc,se]=R.useState(''),[err,ser]=R.useState(''),[busy,sb]=R.useState(false);
  const serial=R.useRef(0),lock=R.useRef(false),campRef=R.useRef(camp);campRef.current=camp;
  const load=async(c,clear=false)=>{const n=++serial.current;if(clear){sd(null);sctx('')}ser('');try{const x=await pedir('dados',{campanha:c});if(n===serial.current){sd(x);sctx(old=>x.estado.contextos.some(i=>i.id===old)?old:x.estado.contextos[0]?.id??'')}}catch(e){if(n===serial.current){sd(null);ser(e.message)}}};
  R.useEffect(()=>{load(camp,true);return()=>{serial.current++}},[camp]);
  async function send(comando){if(!d||lock.current)throw Error('Operação em andamento');lock.current=true;sb(true);ser('');const c=camp;try{await pedir('comando',{campanha:c,geracao:d.estado.geracao,comando});if(campRef.current===c)await load(c);return true}catch(e){if(campRef.current===c){ser(e.message);if(e.status===401||e.status===403)sd(null)}throw e}finally{lock.current=false;sb(false)}}
  const x=d?.estado.contextos.find(i=>i.id===ctx),opts=d?[...new Map(d.catalogo.itens.map(i=>[JSON.stringify(scope(i)),i.sistema+' · '+i.edicao])).entries()]:[];
  const common={d,x,camp,papel,send,busy};
  return h('section',{className:'hub-panel hub-section','aria-label':'Operação persistente experimental'},h('h2',null,'Laboratório persistente — PT-BR'),h('p',{className:'hub-dashboard-notice'},'Dados exclusivamente fictícios. Autorização por vínculo de teste. Nenhuma regra aplicada, importação e publicação bloqueadas.'),
   select('Campanha autorizada',camp,v=>{if(v&&!lock.current){sd(null);sc(v)}},[['teste-campanha-a','Campanha fictícia A'],['teste-campanha-b','Campanha fictícia B']],busy),btn('Atualizar do servidor',()=>load(camp),busy),
   err&&h('p',{role:'alert'},err),d&&h('p',{role:'status'},'Geração operacional '+d.estado.geracao+' · Catálogo '+d.catalogo.geracao),
   d&&h(R.Fragment,null,select('Contexto persistente',ctx,v=>{if(!lock.current)sctx(v)},d.estado.contextos.map(i=>[i.id,i.id+' · '+i.meta.edicao+(i.desatualizado?' (histórico)':'')]),busy),
   papel==='dm'&&h('div',{className:'hub-filter'},select('Escopo do novo contexto',esc,se,opts),btn('Abrir contexto',()=>{const id=crypto.randomUUID();send({tipo:'contexto',id,escopo:JSON.parse(esc)}).then(()=>sctx(id)).catch(()=>{})},!esc||busy)),
   x?.desatualizado&&h('p',null,'Contexto histórico: abra novo contexto para editar.'),
   rota==='/compendio'&&h(Biblioteca,{...common,key:'biblioteca:'+camp}),
   rota==='/compendio'&&x&&h(Casa,{...common,key:'casa:'+camp+':'+ctx}),
   rota.startsWith('/personagens/')&&x&&h(Ficha,{...common,key:'ficha:'+camp+':'+ctx,rota}),
   rota==='/ferramentas/combate'&&x&&(papel==='dm'?h(Combate,{...common,key:'combate:'+camp+':'+ctx}):h('p',null,'Combates são administrados pelo Mestre neste laboratório.')),
   h(Historico,{d,camp,papel,key:'historico:'+camp}),
   !x&&h('p',null,'Selecione um contexto criado pelo Mestre.')));
 }
}
