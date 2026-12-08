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



const lab=p=>p.getByRole('region',{name:'Organizador experimental PT-BR'});
const btn=(p,n)=>lab(p).getByRole('button',{name:n,exact:true}).click();
const fill=(p,n,v)=>lab(p).getByLabel(n,{exact:true}).fill(String(v));
const select=(p,n,v)=>lab(p).getByLabel(n,{exact:true}).selectOption(v);
async function iniciar(p){await go(p,'/ferramentas/combate');await visible(lab(p));await select(p,'Sistema e edição do combate',{label:'dnd5e · 2024'});await btn(p,'Preparar sessão');await btn(p,'Adicionar combatente')}
async function numeros(p){await fill(p,'Iniciativa informada',12);await fill(p,'PVs totais',20);await fill(p,'PVs atuais',13)}
test('rota protegida de combate sem sessão',async()=>withPage('signed-out',async p=>{await go(p,'/ferramentas/combate');await visible(p.getByRole('region',{name:'Área protegida do Hub'}));assert.equal(await lab(p).count(),0)}));
test('Mestre vincula criatura, arma e equipamento e opera motor real',async()=>withPage('dm',async p=>{
 await iniciar(p);assert.equal(await p.locator('.hub-topbar').count(),1);assert.equal(await p.locator('.hub-sidebar').count(),1);await select(p,'Origem','criatura');await select(p,'Criatura',{label:'Criatura fictícia'});await numeros(p);await fill(p,'Tamanho informado','Forma');await fill(p,'Deslocamento informado','Texto');
 await select(p,'Equipamento da Biblioteca',{label:'Equipamento fictício'});await btn(p,'Vincular equipamento');await btn(p,'Adicionar arma');await select(p,'Arma da Biblioteca 1',{label:'Arma fictícia'});await select(p,'Modalidade 1','distancia');await fill(p,'Ataque informado 1','+17');await fill(p,'Dano informado 1','Texto');await fill(p,'Alcance informado 1','Manual');await btn(p,'Confirmar combatente');
 const table=lab(p).getByRole('table',{name:'Resumo dos combatentes'});await visible(table.getByText('Arma fictícia',{exact:true}));assert.equal(await lab(p).getByRole('region',{name:'Ficha do combatente'}).count(),0);
 await btn(p,'Iniciar combate');await visible(table.getByText('Inimigo · Turno atual'));await btn(p,'Criatura fictícia');await visible(lab(p).getByText('Equipamentos: Equipamento fictício'));await fill(p,'PV atual adjudicado',7);await btn(p,'Registrar PV informado');await visible(table.getByText('7',{exact:true}));assert.equal(await table.getByRole('progressbar',{name:'PV de Criatura fictícia'}).evaluate(e=>e.value),7);await btn(p,'Desfazer');await visible(table.getByText('13',{exact:true}));assert.equal(await table.getByRole('progressbar',{name:'PV de Criatura fictícia'}).evaluate(e=>e.value),13);await btn(p,'Recolher ficha');await btn(p,'Próximo turno');await visible(lab(p).getByText(/Rodada 2/));await btn(p,'Encerrar combate');assert.equal(await lab(p).getByRole('button',{name:/rolar|calcular|importar|dano automático/i}).count(),0)
}));
test('Jogador guarda ficha na criação e transfere ao combate sem inferir PV',async()=>withPage('player',async p=>{
 await go(p,'/personagens/criacao');const f=p.getByRole('region',{name:'Criação experimental PT-BR'});await visible(f);await f.getByLabel('Nome fictício',{exact:true}).fill('Ficha fictícia');await f.getByLabel('Sistema e edição',{exact:true}).selectOption({label:'dnd5e · 2024'});await f.getByRole('button',{name:'Criar rascunho',exact:true}).click();await f.getByRole('button',{name:'Guardar rascunho local',exact:true}).click();await visible(f.getByText('Rascunho fictício guardado nesta aba.'));
 await iniciar(p);await select(p,'Origem','ficha');await btn(p,'Confirmar combatente');await visible(lab(p).getByRole('alert'));await numeros(p);await btn(p,'Confirmar combatente');await visible(lab(p).getByRole('button',{name:'Ficha fictícia',exact:true}));await btn(p,'Ficha fictícia');await visible(lab(p).getByText('Origem: ficha · Cálculos bloqueados'));await p.reload();await visible(lab(p).getByLabel('Sistema e edição do combate',{exact:true}));assert.equal(await lab(p).getByRole('table').count(),0)
}));
