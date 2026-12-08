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


const lab=p=>p.getByRole('region',{name:'Criação experimental PT-BR'});
const click=(p,n)=>lab(p).getByRole('button',{name:n,exact:true}).click();
const fill=(p,n,v)=>lab(p).getByLabel(n,{exact:true}).fill(v);
async function criar(p){await go(p,'/personagens/criacao');await visible(lab(p));await fill(p,'Nome fictício','Ficha de teste');const select=lab(p).getByLabel('Sistema e edição',{exact:true});await select.selectOption({label:'dnd5e · 2024'});await click(p,'Criar rascunho')}
test('rota de ficha protegida sem sessão',async()=>withPage('signed-out',async p=>{await go(p,'/personagens/criacao');await visible(p.getByRole('region',{name:'Área protegida do Hub'}));assert.equal(await lab(p).count(),0)}));
test('jogador cria rascunho por etapas e recupera na rota Fichas',async()=>withPage('player',async p=>{
 await criar(p);assert.equal(await p.locator('.hub-topbar').count(),1);assert.equal(await p.locator('.hub-sidebar').count(),1);
 const sel=lab(p).getByLabel('Entidade da Biblioteca',{exact:true});assert.equal(await sel.locator('option').count(),process.env.CATALOGO_UNICO==='1'?6:3);await sel.selectOption({label:'Vínculo fictício · m06'});await click(p,'Vincular entidade');await visible(lab(p).getByText('Página PDF: 1'));
 await click(p,'Atributos');await fill(p,'Nome do atributo','Medida fictícia');await fill(p,'Valor informado','17');await click(p,'Adicionar atributo');await visible(lab(p).getByText('17 (informado)'));
 await click(p,'Escolhas');await fill(p,'Nome da escolha','Cor fictícia');await fill(p,'Opções separadas por |','Azul|Verde');await click(p,'Adicionar escolha');await lab(p).getByLabel('Resposta Cor fictícia',{exact:true}).selectOption('Verde');
 await click(p,'Progressão');await fill(p,'Nome do registro','Marco fictício');await fill(p,'Patamar informado','Etapa A');await fill(p,'Notas de progressão','Sem efeito');await click(p,'Adicionar progressão');
 await click(p,'Regras da Casa');await fill(p,'Nome da anotação','Nota fictícia');await fill(p,'Texto fictício','Não aplicada');await click(p,'Adicionar anotação');
 await click(p,'Revisão');await visible(lab(p).getByText('Entidades: 1 · Atributos: 1 · Escolhas: 1 · Progressão: 1 · Anotações: 1'));await visible(lab(p).getByText('Ficha final bloqueada.',{exact:false}));
 await click(p,'Guardar rascunho local');await visible(lab(p).getByText('Rascunho fictício guardado nesta aba.'));
 await go(p,'/personagens/fichas');await visible(lab(p).getByText('Ficha de teste · dnd5e · 2024'));await click(p,'Revisão');await visible(lab(p).getByText('Entidades: 1 · Atributos: 1 · Escolhas: 1 · Progressão: 1 · Anotações: 1'));
 await go(p,'/personagens/evolucao');await visible(lab(p).getByText('Etapa A · Sem efeito'));await click(p,'Descartar rascunho');await visible(lab(p).getByLabel('Nome fictício',{exact:true}));
}));
test('mestre mantém acesso à Biblioteca existente e ficha não oferece finalização',async()=>withPage('dm',async p=>{await go(p,'/compendio');await visible(p.getByRole('region',{name:'Biblioteca experimental PT-BR'}));await criar(p);await click(p,'Revisão');assert.equal(await lab(p).getByRole('button',{name:/finalizar|calcular|importar|publicar/i}).count(),0)}));
