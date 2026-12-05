// Servidor descartável de laboratório. Sem login público, rede externa ou Firebase.
import {createServer} from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {resolve,join,sep,extname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {taxonomia} from '../../contrato-livros/validar.mjs';
const check=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,ks)=>check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k)),'Campos não autorizados');
const identities={'teste-mestre':'dm','teste-jogador-a':'player','teste-jogador-b':'player','teste-jogador-c':'player'};
const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.json':'application/json','.ico':'image/x-icon'};
const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"};
export async function servirLaboratorio(stage,op){
 const root=await realpath(resolve(stage)),cwd=process.cwd();check(root!==cwd&&!root.startsWith(cwd+sep),'Montagem externa obrigatória');
 const bundle='assets/index-reset20261125.js',source=await readFile(join(root,bundle),'utf8'),start=source.indexOf('function NF(){'),end=source.indexOf('function c0({route:r,children:e})',start);
 check(start>=0&&end>start&&source.slice(start,end).includes('async function OF(r)'),'Fronteira de sessão mudou');
 const stub='function NF(){return {observe(cb){let live=true;fetch("/api/sessao",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(x=>{if(live)cb(x?{uid:x.uid,displayName:"Synthetic"}:null)}).catch(()=>{if(live)cb(null)});return ()=>{live=false}}}}async function OF(uid){const r=await fetch("/api/sessao",{cache:"no-store"});const x=r.ok?await r.json():null;return x&&uid===x.uid?{status:"verified",role:x.papel,displayName:"Synthetic",memberships:[],campaignCount:0}:{status:"denied"}}';
 const js=source.slice(0,start)+stub+source.slice(end),sessions=new Map();let origin;
 const send=(res,status,body,type='application/json')=>{res.writeHead(status,{...headers,'content-type':type});res.end(type==='application/json'?JSON.stringify(body):body)};
 const auth=req=>{const cookies=(req.headers.cookie??'').split(';').map(s=>s.trim()).filter(s=>s.startsWith('hub_fixture='));check(cookies.length===1,'Sessão inválida');const s=sessions.get(cookies[0].slice(12));check(s,'Sessão inválida');return s};
 async function body(req){check(req.headers['content-type']==='application/json','Formato inválido');let size=0;const parts=[];for await(const b of req){size+=b.length;check(size<=520000,'Comando excessivo');parts.push(b)}return JSON.parse(Buffer.concat(parts).toString('utf8'))}
 const server=createServer(async(req,res)=>{
  try{
   check(req.headers.host===new URL(origin).host,'Host inválido');
   const u=new URL(req.url,origin);check(u.origin===origin,'Origem inválida');
   if(u.pathname.startsWith('/api/')){
    const s=auth(req);
    if(req.method==='GET'&&u.pathname==='/api/sessao')return send(res,200,{uid:s.uid,papel:s.papel});
    check(req.method==='POST'&&req.headers.origin===origin,'Origem ou método inválido');
    const x=await body(req);
    if(u.pathname==='/api/dados'){exact(x,['campanha']);return send(res,200,{...op.consultarDados(s.token,x.campanha),taxonomia})}
    if(u.pathname==='/api/consulta'){exact(x,['campanha','filtros']);return send(res,200,op.consultarCatalogo(s.token,x.campanha,x.filtros))}
    if(u.pathname==='/api/historico'){exact(x,['campanha','filtro']);return send(res,200,op.consultarHistorico(s.token,x.campanha,x.filtro))}
    if(u.pathname==='/api/comando'){exact(x,['campanha','geracao','comando']);return send(res,200,op.executar(s.token,x.campanha,x.geracao,x.comando))}
    return send(res,404,{erro:'Operação inexistente'});
   }
   check(req.method==='GET','Método inválido');
   const path=u.pathname.replace(/^\/teias-de-anansi\//,'/');let name=path==='/'?'index.html':path.slice(1);
   check(name==='index.html'||name.startsWith('assets/'),'Recurso indisponível');
   const f=await realpath(resolve(root,name));check(f.startsWith(root+sep),'Recurso indisponível');
   if(name===bundle)return send(res,200,js,'text/javascript');
   return send(res,200,await readFile(f),mime[extname(name)]??'application/octet-stream');
  }catch(e){const msg=String(e.message??'Falha');const status=/Sessão inválida/.test(msg)?401:/negad[oa]|outro jogador|Origem|Host|Método/.test(msg)?403:/geração|desatualizad|revisad|duplicad/i.test(msg)?409:400;send(res,status,{erro:msg.slice(0,300)})}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});origin='http://127.0.0.1:'+server.address().port;
 // A emissão é acessível só ao harness Node, nunca por endpoint.
 function emitir(uid){check(Object.hasOwn(identities,uid),'Identidade fictícia desconhecida');const cookie=randomUUID();sessions.set(cookie,{uid,papel:identities[uid],token:op.sessaoFixture(uid)});return {name:'hub_fixture',value:cookie,url:origin,httpOnly:true,sameSite:'Strict'}}
 return {origin,emitir,fechar:()=>new Promise((ok,fail)=>server.close(e=>e?fail(e):ok()))};
}
