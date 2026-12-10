// Browser integration: actual branch UI, synthetic session boundary only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=process.cwd(),origin='http://127.0.0.1:8877',bundle='assets/index-reset20261125.js';
const html=await readFile(resolve(root,'index.html'),'utf8');
const source=await readFile(resolve(root,bundle),'utf8');
const start=source.indexOf('function NF(){'),end=source.indexOf('function c0({route:r,children:e})',start);
assert.ok(start>=0&&end>start&&source.slice(start,end).includes('async function OF(r)'),'session boundary changed; inspect before adapting tests');
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.json':'application/json'};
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
const fixture={schemaVersion:'hub-compendio/1.1',systems:[{id:'dnd2024',name:'D&D',edition:'5e-2024-revisada'}],publications:['xphb','xdmg','xmm'].map(id=>({id,systemId:'dnd2024',title:id.toUpperCase(),source:'fixture',rights:'synthetic only'})),records:[{id:'a',publicationId:'xphb',category:'magias',title:'Ação Alfa'},{id:'b',publicationId:'xdmg',category:'regras',title:'Ação Beta'},{id:'c',publicationId:'xmm',category:'criaturas',title:'Criatura Gama'}].map(r=>({...r,systemId:'dnd2024',locator:'fixture/'+r.id,visibility:'master',data:{synthetic:true}}))};
test('browser: unmodified bundle denies protected route without a session',async()=>withPage(null,async p=>{
 await go(p,'/usuarios/importacao');
 await visible(p.getByRole('region',{name:'Área protegida do Hub'}));
 assert.equal(await p.locator('input[type=file]').count(),0);
 assert.equal(await p.locator('[data-hub-protected-role]').count(),0);
}));
test('browser: synthetic denied and signed-out sessions cannot open protected routes',async()=>{
 for(const role of ['signed-out','unknown'])await withPage(role,async p=>{
  for(const path of ['/compendio','/usuarios/importacao']){
   await go(p,path);
   await visible(p.getByRole('region',{name:'Área protegida do Hub'}));
   assert.equal(await p.locator('[data-hub-protected-role]').count(),0);
   assert.equal(await p.locator('input[type=file]').count(),0);
  }
 });
});
test('browser: synthetic player can navigate Library but cannot open import',async()=>withPage('player',async p=>{
 await go(p,'/compendio');
 const main=p.locator('[data-hub-protected-role=player]');
 await visible(main.getByRole('navigation',{name:'Categorias da Biblioteca'}));
 assert.equal(await main.getByRole('navigation',{name:'Categorias da Biblioteca'}).getByRole('link').count(),18);
 await main.getByRole('link',{name:'Magias',exact:true}).click();
 await visible(main.getByText('Catálogo persistente ainda não integrado.',{exact:false}));
 await main.getByRole('link',{name:'Voltar à Biblioteca'}).click();
 await visible(main.getByRole('navigation',{name:'Categorias da Biblioteca'}));
 await go(p,'/usuarios/importacao');
 await visible(p.getByText('Acesso não autorizado',{exact:true}));
 assert.equal(await p.locator('input[type=file]').count(),0);
}));
test('browser: synthetic master previews and filters local JSON, rejects invalid file, clears preview',async()=>withPage('dm',async p=>{
 await go(p,'/usuarios/importacao');
 const main=p.locator('[data-hub-protected-role=dm]');
 const input=main.locator('input[type=file]');
 await visible(input);
 const upload=async data=>input.setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await upload(fixture);
 const preview=main.getByRole('region',{name:'Prévia local'});
 await visible(preview);
 await visible(main.getByText('Estrutura ou integridade interna conferida. Importação bloqueada.',{exact:true}));
 assert.equal(await preview.locator('article').count(),3);
 // The visible label wraps a select; its accessible name may include option text.
 // Scope each real select to its own visible label instead of requiring an exact computed name.
 const publication=preview.locator('label').filter({hasText:/^Publicação/}).locator('select');
 const category=preview.locator('label').filter({hasText:/^Categoria/}).locator('select');
 assert.equal(await publication.count(),1);
 assert.equal(await category.count(),1);
 await publication.selectOption('xphb');
 assert.equal(await publication.inputValue(),'xphb');
 await visible(preview.getByText('1 registros na prévia filtrada · 0 segregados no pacote',{exact:true}));
 await category.selectOption('criaturas');
 assert.equal(await category.inputValue(),'criaturas');
 await visible(preview.getByText('Nenhum registro corresponde aos filtros.'));
 await category.selectOption('magias');
 assert.equal(await category.inputValue(),'magias');
 await preview.getByPlaceholder('Título, ID ou localizador').fill('acao');
 await visible(preview.getByText('Ação Alfa',{exact:true}));
 assert.equal(await preview.locator('article').count(),1);
 await preview.getByPlaceholder('Título, ID ou localizador').fill('inexistente');
 await visible(preview.getByText('Nenhum registro corresponde aos filtros.'));
 await upload({...fixture,records:[{...fixture.records[0],publicationId:'invalid'}]});
 await visible(main.getByText('Estrutura inválida. Importação bloqueada.',{exact:true}));
 assert.equal(await preview.count(),0);
 await main.getByRole('button',{name:'Limpar prévia'}).click();
 assert.equal(await main.getByText('Estrutura inválida. Importação bloqueada.',{exact:true}).count(),0);
}));
