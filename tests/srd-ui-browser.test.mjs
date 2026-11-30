// Browser integration: actual branch UI, synthetic session boundary only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve(process.env.SRD_STAGE??''),origin='http://127.0.0.1:8877',bundle='assets/index-reset20261125.js';
const html=await readFile(resolve(root,'index.html'),'utf8');
const source=await readFile(resolve(root,bundle),'utf8');
const start=source.indexOf('function NF(){'),end=source.indexOf('function c0({route:r,children:e})',start);
assert.ok(start>=0&&end>start&&source.slice(start,end).includes('async function OF(r)'),'session boundary changed; inspect before adapting tests');
const mime={'.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.json':'application/json'};
const headers={'content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'"};
const browser=await chromium.launch({headless:true,args:['--disable-background-networking']});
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

const route='/personagens/criacao';
const lab=p=>p.getByRole('region',{name:'Laboratório SRD experimental'});
const step=(p,n)=>lab(p).getByRole('button',{name:n,exact:true}).click();
const select=(p,n,v)=>lab(p).getByLabel(n,{exact:true}).selectOption(v);
const fill=(p,n,v)=>lab(p).getByLabel(n,{exact:true}).fill(String(v));
async function create(p,name='Personagem sintético'){
 await step(p,'Criação de personagem');
 await fill(p,'Nome',name);await select(p,'Classe','Fighter');await select(p,'Nível','4');await select(p,'Espécie','Human');await select(p,'Tamanho','Medium');await select(p,'Antecedente','Soldier');
 for(const [k,v] of [['Força',15],['Destreza',14],['Constituição',13],['Inteligência',10],['Sabedoria',10],['Carisma',8]])await fill(p,k,v);
 for(const [k,v] of [['Aumento Força','2'],['Aumento Destreza','1'],['Aumento Constituição','0']])await select(p,k,v);
 await step(p,'Calcular prévia');await visible(lab(p).getByRole('region',{name:'Ficha parcial'}));
}
async function prepare(p){
 await step(p,'Preparar transferência');
 for(const [k,v] of [['PV máximos',32],['PV atuais',24],['Iniciativa informada',14]])await fill(p,k,v);
 await select(p,'Armadura','Chain Mail');await select(p,'Treinamento com armadura','yes');await select(p,'Usa escudo','yes');await select(p,'Treinamento com escudo','yes');
 await step(p,'Adicionar arma');await select(p,'Arma 1','Handaxe');await select(p,'Modalidade 1','ranged');await select(p,'Atributo 1','Strength');await select(p,'Proficiência arma 1','yes');
}
test('real Hub route denies signed out and unknown; no experimental panel',async()=>{for(const role of [null,'signed-out','unknown'])await withPage(role,async p=>{await go(p,route);await visible(p.getByRole('region',{name:'Área protegida do Hub'}));assert.equal(await lab(p).count(),0)})});
test('player opens real protected route, searches reviewed library, selects a class, preserves global shell',async()=>withPage('player',async p=>{
 await go(p,route);await visible(lab(p));assert.equal(await p.locator('[data-hub-protected-role=player]').count(),1);for(const c of ['.hub-topbar','.hub-sidebar','.hub-footer','.hub-main-content'])assert.equal(await p.locator(c).count(),1);
 await fill(p,'Buscar registro','Fighter');assert.equal(await lab(p).locator('article').count(),1);await step(p,'Usar Fighter');assert.equal(await lab(p).getByLabel('Classe',{exact:true}).inputValue(),'Fighter');
 await go(p,'/usuarios/importacao');await visible(p.getByText('Acesso não autorizado',{exact:true}));assert.equal(await lab(p).count(),0);
}));
test('master creates valid preview and real combat state, advances turn, damage and undo',async()=>withPage('dm',async p=>{
 await go(p,'/ferramentas/combate');await p.getByRole('link',{name:'Abrir laboratório SRD de criação e combate'}).click();await visible(lab(p));await create(p);await visible(lab(p).getByText('Proficiência +2 · Deslocamento-base 30 pés'));await prepare(p);await step(p,'Transferir ao Organizador');
 const row=lab(p).getByRole('row').filter({hasText:'Personagem sintético'});await visible(row);const cells=await row.getByRole('cell').allTextContents();assert.deepEqual(cells.slice(0,4),['Personagem sintético','14','18','24/32']);assert.match(cells[4],/Handaxe \+5/);
 await step(p,'Iniciar combate');await visible(lab(p).getByText('Rodada 1 · Personagem sintético',{exact:true}));await fill(p,'Dano adjudicado',5);await step(p,'Registrar dano manual');await visible(row.getByText('19/32',{exact:true}));await step(p,'Desfazer ação');await visible(row.getByText('24/32',{exact:true}));await step(p,'Próximo turno');await visible(lab(p).getByText('Rodada 2 · Personagem sintético',{exact:true}));await step(p,'Encerrar combate');
 await visible(lab(p).getByText('Rodada 0 · Sem turno ativo',{exact:true}));assert.equal(await lab(p).getByRole('button',{name:/salvar|importar|publicar|curar|rolar/i}).count(),0);
}));
test('invalid distribution, unreviewed attack and missing manual facts fail closed',async()=>withPage('dm',async p=>{
 await go(p,route);await visible(lab(p));await create(p);await select(p,'Aumento Destreza','2');await step(p,'Calcular prévia');await visible(lab(p).getByRole('alert'));assert.equal(await lab(p).getByRole('region',{name:'Ficha parcial'}).count(),0);
 await select(p,'Aumento Destreza','1');await step(p,'Calcular prévia');await prepare(p);await select(p,'Atributo 1','Dexterity');await step(p,'Transferir ao Organizador');await visible(lab(p).getByRole('alert'));await select(p,'Atributo 1','Strength');await fill(p,'PV atuais',33);await step(p,'Transferir ao Organizador');await visible(lab(p).getByRole('alert'));await step(p,'Organizador experimental');assert.equal(await lab(p).getByRole('row').count(),1);
}));
test('house notes remain separate and block transfer, reload discards state',async()=>withPage('dm',async p=>{
 await go(p,route);await visible(lab(p));await create(p);await prepare(p);await step(p,'Regras da Casa');await fill(p,'Anotação da sessão','Nota sintética <script>');await step(p,'Criação de personagem');await step(p,'Calcular prévia');await step(p,'Preparar transferência');assert.equal(await lab(p).getByRole('button',{name:'Transferir ao Organizador'}).isDisabled(),true);await visible(lab(p).getByText('Transferência bloqueada por Regra da Casa pendente.'));
 await step(p,'Regras da Casa');await step(p,'Limpar anotação');await step(p,'Criação de personagem');await step(p,'Calcular prévia');await step(p,'Preparar transferência');await step(p,'Transferir ao Organizador');await visible(lab(p).getByRole('row').filter({hasText:'Personagem sintético'}));
 await p.reload();await visible(lab(p));await step(p,'Organizador experimental');assert.equal(await lab(p).getByRole('row').count(),1);await step(p,'Regras da Casa');assert.equal(await lab(p).getByLabel('Anotação da sessão').inputValue(),'');
}));
test('mobile viewport uses same global layout and controls remain reachable',async()=>withPage('player',async p=>{
 await p.setViewportSize({width:390,height:844});await go(p,route);await visible(lab(p));await step(p,'Criação de personagem');await visible(lab(p).getByLabel('Nome',{exact:true}));assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
}));
