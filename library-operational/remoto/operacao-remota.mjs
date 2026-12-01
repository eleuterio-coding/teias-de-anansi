import {paginaFichaRemota} from './ficha-remota.mjs';
import {paginaCombateRemoto} from './combate-remoto.mjs';
import {paginaCasaRemota} from './casa-remota.mjs';
import {paginaBibliotecaRemota} from './biblioteca-remota.mjs';
export async function pedir(path,body){
 const r=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'same-origin'}),v=await r.json();
 if(!r.ok){const e=Error(v.erro??'Operação recusada');e.status=r.status;throw e}return v;
}
const scope=x=>({sistema:x.sistema,ruleset:x.ruleset,edicao:x.edicao});
export function paginaOperacao(R){
 const h=R.createElement,Ficha=paginaFichaRemota(R),Combate=paginaCombateRemoto(R),Casa=paginaCasaRemota(R),Biblioteca=paginaBibliotecaRemota(R);
 const btn=(t,f,d=false)=>h('button',{type:'button',className:'ds-button ds-button--secondary',onClick:f,disabled:d},t);
 const select=(l,v,set,opts)=>h('label',null,l,h('select',{'aria-label':l,value:v,onChange:e=>set(e.target.value)},h('option',{value:''},'Selecione'),...opts.map(([k,n])=>h('option',{key:k,value:k},n))));
 return function Operacao({rota,papel}){
  const [camp,sc]=R.useState('teste-campanha-a'),[d,sd]=R.useState(null),[ctx,sctx]=R.useState(''),[esc,se]=R.useState(''),[err,ser]=R.useState(''),[busy,sb]=R.useState(false);
  const serial=R.useRef(0),lock=R.useRef(false),campRef=R.useRef(camp);campRef.current=camp;
  const load=async(c,clear=false)=>{const n=++serial.current;if(clear){sd(null);sctx('')}ser('');try{const x=await pedir('dados',{campanha:c});if(n===serial.current){sd(x);sctx(old=>x.estado.contextos.some(i=>i.id===old)?old:x.estado.contextos[0]?.id??'')}}catch(e){if(n===serial.current){sd(null);ser(e.message)}}};
  R.useEffect(()=>{load(camp,true);return()=>{serial.current++}},[camp]);
  async function send(comando){if(!d||lock.current)throw Error('Operação em andamento');lock.current=true;sb(true);ser('');const c=camp;try{await pedir('comando',{campanha:c,geracao:d.estado.geracao,comando});if(campRef.current===c)await load(c);return true}catch(e){if(campRef.current===c){ser(e.message);if(e.status===401||e.status===403)sd(null)}throw e}finally{lock.current=false;sb(false)}}
  const x=d?.estado.contextos.find(i=>i.id===ctx),opts=d?[...new Map(d.catalogo.itens.map(i=>[JSON.stringify(scope(i)),i.sistema+' · '+i.edicao])).entries()]:[];
  const common={d,x,camp,papel,send,busy};
  return h('section',{className:'hub-panel hub-section','aria-label':'Operação persistente experimental'},h('h2',null,'Laboratório persistente — PT-BR'),h('p',{className:'hub-dashboard-notice'},'Dados exclusivamente fictícios. Autorização por vínculo de teste. Nenhuma regra aplicada, importação e publicação bloqueadas.'),
   select('Campanha autorizada',camp,v=>{if(v&&!busy){sd(null);sc(v)}},[['teste-campanha-a','Campanha fictícia A'],['teste-campanha-b','Campanha fictícia B']]),btn('Atualizar do servidor',()=>load(camp),busy),
   err&&h('p',{role:'alert'},err),d&&h('p',{role:'status'},'Geração operacional '+d.estado.geracao+' · Catálogo '+d.catalogo.geracao),
   d&&h(R.Fragment,null,select('Contexto persistente',ctx,sctx,d.estado.contextos.map(i=>[i.id,i.id+' · '+i.meta.edicao+(i.desatualizado?' (histórico)':'')])),
   papel==='dm'&&h('div',{className:'hub-filter'},select('Escopo do novo contexto',esc,se,opts),btn('Abrir contexto',()=>{const id=crypto.randomUUID();send({tipo:'contexto',id,escopo:JSON.parse(esc)}).then(()=>sctx(id)).catch(()=>{})},!esc||busy)),
   x?.desatualizado&&h('p',null,'Contexto histórico: abra novo contexto para editar.'),
   rota==='/compendio'&&h(Biblioteca,{...common,key:camp}),
   rota==='/compendio'&&x&&h(Casa,{...common,key:camp+ctx}),
   rota.startsWith('/personagens/')&&x&&h(Ficha,{...common,key:camp+ctx,rota}),
   rota==='/ferramentas/combate'&&x&&(papel==='dm'?h(Combate,{...common,key:camp+ctx}):h('p',null,'Combates são administrados pelo Mestre neste laboratório.')),
   !x&&h('p',null,'Selecione um contexto criado pelo Mestre.')));
 }
}
