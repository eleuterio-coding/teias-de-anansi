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

const lab=p=>p.getByRole('region',{name:'Biblioteca experimental PT-BR'});
test('rota protegida sem sessão não mostra catálogo',async()=>withPage('signed-out',async p=>{await go(p,'/compendio');await visible(p.getByRole('region',{name:'Área protegida do Hub'}));assert.equal(await lab(p).count(),0)}));
test('jogador consulta registros recuperados, filtros e paginação com layout original',async()=>withPage('player',async p=>{
 await go(p,'/compendio');const l=lab(p);await visible(l);await visible(l.getByText((process.env.CATALOGO_UNICO==='1'?'7':'4')+' registros na consulta experimental'));assert.equal(await l.locator('article').count(),2);
 assert.equal(await p.locator('.hub-topbar').count(),1);assert.equal(await p.locator('.hub-sidebar').count(),1);await visible(p.getByRole('navigation',{name:'Categorias da Biblioteca'}));
 await l.getByRole('button',{name:'Próxima',exact:true}).click();assert.equal(await l.locator('article').count(),2);
 await l.getByLabel('Sistema',{exact:true}).selectOption('dnd5e');await l.getByLabel('Edição',{exact:true}).selectOption('2024');await l.getByLabel('Módulo',{exact:true}).selectOption('m06');await l.getByLabel('Busca',{exact:true}).fill('arvore');await visible(l.getByText('2 registros na consulta experimental'));assert.equal(await l.locator('article').count(),2);
 await l.getByLabel('Busca',{exact:true}).fill('sem resultado');await visible(l.getByText('0 registros na consulta experimental'));assert.equal(await l.locator('article').count(),0);
 await go(p,'/usuarios/importacao');await visible(p.getByText('Acesso não autorizado',{exact:true}));
}));
test('mestre consulta publicações e nenhum comando de escrita experimental',async()=>withPage('dm',async p=>{await go(p,'/compendio');const l=lab(p);await visible(l);assert.equal(await l.getByLabel('Módulo',{exact:true}).locator('option').count(),27);await l.getByLabel('Publicação',{exact:true}).selectOption('teste-publicacao-2');await visible(l.getByText((process.env.CATALOGO_UNICO==='1'?'5':'2')+' registros na consulta experimental'));assert.equal(await l.getByRole('button',{name:/importar|salvar|publicar/}).count(),0)}));
