// Browser integration: actual branch UI, synthetic session boundary only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve(process.env.BIBLIOTECA_STAGE??''),origin='http://127.0.0.1:8877',bundle='assets/index-reset20261125.js';
const html=await readFile(resolve(root,'index.html'),'utf8');
const source=await readFile(resolve(root,bundle),'utf8');
const start=source.indexOf('function NF(){'),end=source.indexOf('function c0({route:r,children:e})',start);
assert.ok(start>=0&&end>start&&source.slice(start,end).includes('async function OF(r)'),'session boundary changed; inspect before adapting tests');
const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.json':'application/json'};
const headers={'content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'"};
const browser=await chromium.launch({headless:true,executablePath:process.env.HUB_CHROMIUM_EXECUTABLE||undefined,args:['--disable-background-networking']});
test.after(async()=>browser.close());
async function withPage(role,fn){
 const context=await browser.newContext({serviceWorkers:'block'});
 try{
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const diagnostics=[];
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')diagnostics.push(m.text().slice(0,500))});
  page.on('response',r=>{if(r.status()>=400)diagnostics.push('HTTP '+r.status()+' '+new URL(r.url()).pathname)});
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin||route.request().method()!=='GET')return route.abort();
   let name=u.pathname.replace(/^\/teias-de-anansi\//,'/').replace(/^\//,'');
   if(!name||!extname(name))return route.fulfill({status:200,contentType:'text/html',headers,body:html});
   const path=resolve(root,name);
   if(!path.startsWith(root+sep))return route.abort();
   if(name===bundle&&role!==null){
    const state=JSON.stringify(role);
    const stub='function NF(){return {observe(cb){let live=true;queueMicrotask(()=>{if(live)cb('+state+'==="signed-out"?null:{uid:"fixture-session",displayName:"Synthetic"});});return ()=>{live=false}}}}async function OF(uid){const role='+state+';return ["dm","player"].includes(role)&&uid==="fixture-session"?{status:"verified",role,displayName:"Synthetic",memberships:[],campaignCount:0}:{status:"denied"}}';
    return route.fulfill({status:200,contentType:'text/javascript',headers,body:source.slice(0,start)+stub+source.slice(end)});
   }
   try{return route.fulfill({status:200,contentType:mime[extname(name)]||'application/octet-stream',headers,body:await readFile(path)})}
   catch{return route.fulfill({status:404,body:'not found'})}
  });
  try{await fn(page);assert.deepEqual(errors,[])}catch(e){
   console.error('Browser failure diagnostics',JSON.stringify({role,url:page.url(),errors,diagnostics:diagnostics.slice(-12),body:(await page.locator('body').innerText().catch(()=>'' )).slice(0,1500)}));
   throw e;
  }
 }finally{await context.close()}
}
// QT/XI in the actual bundle use hash history, not pathname history.
async function go(page,path){await page.goto(origin+'/teias-de-anansi/#'+path,{waitUntil:'domcontentloaded'});assert.equal(new URL(page.url()).hash,'#'+path)}
async function visible(locator){await locator.waitFor({state:'visible',timeout:15000})}




const lab=p=>p.getByRole('region',{name:'Regras da Casa experimentais'});
const btn=(p,n)=>lab(p).getByRole('button',{name:n,exact:true}).click();
async function ctx(p,c='teste-campanha-a',edition='2024'){await visible(lab(p));await lab(p).getByLabel('Campanha fictícia',{exact:true}).selectOption(c);await lab(p).getByLabel('Escopo das Regras da Casa',{exact:true}).selectOption({label:'dnd5e · '+edition});await btn(p,'Selecionar contexto')}
async function add(p,n,priority='1'){await lab(p).getByLabel('Título fictício',{exact:true}).fill(n);await lab(p).getByLabel('Texto fictício da regra',{exact:true}).fill('Sem efeito');await lab(p).getByLabel('Prioridade',{exact:true}).fill(priority);await lab(p).getByLabel('Chave de conflito',{exact:true}).fill('teste-alvo');await btn(p,'Cadastrar regra')}
test('sem sessão não vê camada',async()=>withPage('signed-out',async p=>{await go(p,'/compendio');await visible(p.getByRole('region',{name:'Área protegida do Hub'}));assert.equal(await lab(p).count(),0)}));
test('Jogador não tem cadastro nem comandos de ativação',async()=>withPage('player',async p=>{await go(p,'/compendio');await ctx(p);assert.equal(await lab(p).getByRole('button',{name:/Cadastrar regra|Ativar |Desativar |Revisar /}).count(),0);await visible(lab(p).getByText('0 regras consultivas ativas'))}));
test('Mestre cadastra, detecta conflito, revisa e consulta nas páginas integradas',async()=>withPage('dm',async p=>{
 await go(p,'/compendio');await ctx(p);await add(p,'Exemplo A');await add(p,'Exemplo B','99');await btn(p,'Ativar Exemplo A');await btn(p,'Ativar Exemplo B');await visible(lab(p).getByRole('alert'));await btn(p,'Desativar Exemplo A');await btn(p,'Ativar Exemplo B');await btn(p,'Revisar Exemplo B');await lab(p).getByLabel('Título fictício',{exact:true}).fill('Exemplo B revisado');await btn(p,'Registrar revisão');await visible(lab(p).getByText('0 regras consultivas ativas'));await btn(p,'Ativar Exemplo B revisado');await visible(lab(p).getByText('1 regras consultivas ativas'));
 await ctx(p,'teste-campanha-b');await visible(lab(p).getByText('0 regras consultivas ativas'));await ctx(p);await visible(lab(p).getByText('1 regras consultivas ativas'));
 await go(p,'/personagens/criacao');const f=p.getByRole('region',{name:'Criação experimental PT-BR'});await visible(f);await f.getByLabel('Nome fictício',{exact:true}).fill('Ficha fictícia');await f.getByLabel('Sistema e edição',{exact:true}).selectOption({label:'dnd5e · 2024'});await f.getByRole('button',{name:'Criar rascunho',exact:true}).click();await visible(lab(p).getByText('Vínculos consultivos: 1 · Aplicação bloqueada'));
 await go(p,'/ferramentas/combate');const b=p.getByRole('region',{name:'Organizador experimental PT-BR'});await visible(b);await b.getByLabel('Sistema e edição do combate',{exact:true}).selectOption({label:'dnd5e · 2024'});await b.getByRole('button',{name:'Preparar sessão',exact:true}).click();await visible(lab(p).getByText('Vínculos consultivos: 1 · Aplicação bloqueada'));await ctx(p,'teste-campanha-a','2014');await visible(lab(p).getByText('Contexto incompatível com o sistema e edição atuais. Nenhuma regra vinculada.'));assert.equal(await lab(p).getByText('Exemplo B revisado',{exact:true}).count(),0)
}));
