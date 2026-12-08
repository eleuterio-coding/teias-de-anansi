import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {initializeApp,deleteApp} from 'firebase/app';
import {getAuth,connectAuthEmulator,signInWithEmailAndPassword,createUserWithEmailAndPassword} from 'firebase/auth';
import {getFirestore,connectFirestoreEmulator,doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,terminate} from 'firebase/firestore';
import {chromium} from 'playwright';
import {S} from '../extractor-pinned/organizador-combate/src/schema.js';
import {E} from '../extractor-pinned/organizador-combate/src/engine.js';
import {pacoteCombate} from '../library-operational/combate/fixture.mjs';
import {escopos,novaFicha} from '../library-operational/personagens/core.mjs';
import {servirLaboratorio} from '../library-operational/remoto/servidor.mjs';
import {A,B,DM,PA,PB,PC,manual,request,dados,cmd} from '../library-operational/remoto/harness.mjs';
import {abrirOperacaoFirebase} from './operacao-emulator.mjs';
const project='demo-hub-library';
const visible=l=>l.waitFor({state:'visible',timeout:20000});
test('Auth + Firestore reais no emulador: operações privadas e reconciliação transacional',async t=>{
 const root=mkdtempSync(join(tmpdir(),'hub-firebase-')),f=join(root,'fixture'),clients=[];
 let storage,http,browser;
 try{
  const gen=spawnSync('python3',['extractor-pinned/contrato-livros/gerar_fixture.py',f],{encoding:'utf8'});assert.equal(gen.status,0,gen.stderr);
  const raw=readFileSync(join(f,'pacote.json')),p=JSON.parse(raw),docs=new Map(p.fontes.map(x=>[x.id,readFileSync(join(f,x.id+'.bin'))]));
  const host=process.env.FIREBASE_AUTH_EMULATOR_HOST;try{delete process.env.FIREBASE_AUTH_EMULATOR_HOST;await assert.rejects(abrirOperacaoFirebase({S,E,criar:true}),/loopback/)}finally{process.env.FIREBASE_AUTH_EMULATOR_HOST=host}
  storage=await abrirOperacaoFirebase({S,E,criar:true});await storage.registrarFixture(pacoteCombate(raw),docs,0);
  http=await servirLaboratorio(process.env.REMOTO_STAGE,storage.op,{firebase:true});const x={get http(){return http}};
  const senha='Fixture-'+randomUUID();
  async function client(uid=null,inscrever=false){
   const app=initializeApp({projectId:project,apiKey:'fixture-only-key',authDomain:project+'.firebaseapp.com'},'fixture-client-'+randomUUID());
   const auth=getAuth(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
   const db=getFirestore(app);connectFirestoreEmulator(db,'127.0.0.1',8089);clients.push({app,db});
   if(uid){const login=inscrever?createUserWithEmailAndPassword:signInWithEmailAndPassword;await login(auth,uid+'@example.invalid',senha)}
   return {auth,db,token:uid?await auth.currentUser.getIdToken():null};
  }
  async function exchange(token,origin=http.origin,extra={}){
   const r=await fetch(http.origin+'/api/firebase-sessao',{method:'POST',headers:{'content-type':'application/json',origin},body:JSON.stringify({idToken:token,...extra})});
   const header=r.headers.get('set-cookie');return {status:r.status,body:await r.json(),header,cookie:header?{name:'hub_fixture',value:header.split(';')[0].slice(12),url:http.origin,httpOnly:true,sameSite:'Strict'}:null};
  }
  let dm,pa,pb,pc;const users={};let c,escopo,catalogo;
  await t.test('identidade verificada, sem cookie, conta desconhecida, origem e papel forjado negados',async()=>{
   assert.throws(()=>http.emitir(DM),/desativado/);
   for(const uid of [DM,PA,PB,PC]){await storage.provisionarFixture(uid,senha);users[uid]=await client(uid)}
   const anon=await client(),unknown=await client('desconhecido',true);
   assert.equal((await request(x,null,'dados',{campanha:A})).status,401);
   assert.equal((await exchange('invalido')).status,401);assert.equal((await exchange(unknown.token)).status,401);
   assert.equal((await exchange(users[PA].token,'https://example.invalid')).status,403);
   assert.equal((await exchange(users[PA].token,http.origin,{papel:'dm'})).status,400);
   for(const uid of [DM,PA,PB,PC]){const r=await exchange(users[uid].token);assert.equal(r.status,200,JSON.stringify(r.body));assert.match(r.header,/HttpOnly/);assert.match(r.header,/SameSite=Strict/);assert.equal(r.body.uid,uid);assert.equal(r.body.papel,uid===DM?'dm':'player');users[uid].cookie=r.cookie}
   dm=users[DM].cookie;pa=users[PA].cookie;pb=users[PB].cookie;pc=users[PC].cookie;
   for(const db of [anon.db,users[DM].db,users[PA].db,unknown.db]){
    const state=doc(db,'fixtureOperationalV1','state');
    for(const task of [()=>getDoc(state),()=>getDocs(collection(db,'fixtureOperationalV1')),()=>setDoc(state,{payload:'forjado',digest:'x'}),()=>updateDoc(state,{digest:'x'}),()=>deleteDoc(state),()=>setDoc(doc(db,'fixtureAuthorizedUsers','forjado'),{active:true,isAdmin:true}),()=>setDoc(doc(db,'users','teste-jogador-a'),{role:'dm'})])await assert.rejects(task(),e=>e.code==='permission-denied');
   }
  });
  await t.test('fichas e campanhas isoladas; CAS concorrente sem sobrescrita',async()=>{
   const d=await dados(x,dm);catalogo=d.catalogo;escopo=escopos(catalogo).find(v=>v.edicao==='2024');
   await cmd(x,dm,{tipo:'contexto',id:'ctx',escopo});await cmd(x,dm,{tipo:'contexto',id:'ctx-b',escopo},B);
   const i=catalogo.itens.find(v=>v.modulo==='m06'&&v.edicao==='2024');
   const ficha=nome=>{const f=novaFicha(escopo,nome);f.entidades=[{id:i.id,revisao:i.revisao}];return f};
   c={tipo:'ficha',id:'ficha-recon',contexto:'ctx',revisao_esperada:0,ficha:ficha('Ficha Firebase')};
   c.ficha.recursos=[{id:'r',nome:'Contador fictício',atual:1,maximo:4,origem:'informado'}];
   c.ficha.marcadores=[{id:'m1',nome:'Condição fictícia',tipo:'condicao',descricao:'Nota',origem:'informado'}];
   await cmd(x,pa,c);
   assert.equal((await dados(x,pc)).estado.fichas.length,0);assert.equal((await dados(x,pb,B)).estado.fichas.length,0);assert.equal((await request(x,pb,'dados',{campanha:A})).status,403);
   const g=(await dados(x,dm)).estado.geracao;
   const denied=await request(x,pc,'comando',{campanha:A,geracao:g,comando:{...c,revisao_esperada:1}});assert.equal(denied.status,403);
   const race=await Promise.all([request(x,pa,'comando',{campanha:A,geracao:g,comando:{...c,id:'race-a',ficha:ficha('Corrida A')}}),request(x,pc,'comando',{campanha:A,geracao:g,comando:{...c,id:'race-c',ficha:ficha('Corrida C')}})]);
   assert.deepEqual(race.map(v=>v.status).sort(),[200,409],JSON.stringify(race));assert.equal((await dados(x,dm)).estado.geracao,g+1);
  });
  await t.test('combate e prévia confirmados pelo Mestre, saldo/PV/efeito persistidos pela interface integrada',async()=>{
   await cmd(x,dm,{tipo:'sessao',id:'sessao-firebase',contexto:'ctx'});await cmd(x,dm,{tipo:'incluir',sessao:'sessao-firebase',combatente:{...manual(),origem:'ficha',papel:'Jogador'},ficha_ref:{id:c.id,revisao:1}});
   const act=acao=>cmd(x,dm,{tipo:'acao',sessao:'sessao-firebase',acao});
   await act({type:'start'});await act({type:'pv_informado',id:1,valor:8});await act({type:'retirar_marcador',id:1,marcador_id:'m1'});await act({type:'marcador_informado',id:1,marcador:{id:'m2',nome:'Efeito fictício',tipo:'efeito',descricao:'Decisão'}});await act({type:'end'});
   const d=(await dados(x,dm)).estado,command={tipo:'reconciliar',sessao:'sessao-firebase',combatente:1,revisao_esperada:1,geracao_previa:d.geracao,confirmado:true};assert.equal(d.sessoes[0].previas_reconciliacao[0].alteracoes.length,4);
   assert.equal((await request(x,pa,'comando',{campanha:A,geracao:d.geracao,comando:command})).status,403);
   await act({type:'recuperar_recurso_informado',id:1,recurso:'r',esperado:1,quantidade:2,motivo:'Manual'});
   const g=(await dados(x,dm)).estado.geracao;assert.equal((await request(x,dm,'comando',{campanha:A,geracao:g,comando:command})).status,409);
   assert.equal((await request(x,dm,'comando',{campanha:A,geracao:g,comando:{...command,geracao_previa:g,confirmado:false}})).status,400);
   browser=await chromium.launch({headless:true,executablePath:process.env.HUB_CHROMIUM_EXECUTABLE||undefined,args:['--disable-background-networking']});
   const bc=await browser.newContext({serviceWorkers:'block'});await bc.addCookies([dm]);await bc.route('**/*',route=>new URL(route.request().url()).origin===http.origin?route.continue():route.abort());const page=await bc.newPage();
   await page.goto(http.origin+'/teias-de-anansi/#/ferramentas/combate',{waitUntil:'domcontentloaded'});
   const area=page.getByRole('region',{name:'Organizador experimental PT-BR'});await visible(area);
   await area.getByLabel('Recuperar combate',{exact:true}).selectOption('sessao-firebase');await area.getByRole('button',{name:'Ficha Firebase',exact:true}).click();
   const pr=area.getByRole('region',{name:'Reconciliação pós-combate'});await pr.getByRole('button',{name:'Conferir prévia da reconciliação',exact:true}).click();await visible(pr.getByText('1/4 → 3/4',{exact:true}));
   await pr.getByRole('button',{name:'Confirmar reconciliação e criar revisão',exact:true}).click();await visible(pr.getByText('Reconciliação concluída · Revisão 1 → 2',{exact:true}));
   await bc.close();
   const after=(await dados(x,pa)).estado,rs=after.fichas.find(f=>f.id===c.id).revisoes;assert.equal(rs.length,2);assert.deepEqual(rs[0].ficha,c.ficha);assert.equal(rs[1].ficha.recursos[0].atual,3);assert.equal(rs[1].ficha.atributos.find(a=>a.id==='mesa-pv-atual').valor,'8');assert.deepEqual(rs[1].ficha.marcadores.map(m=>m.id),['m2']);assert.equal(after.sessoes.length,0);
  });
  await t.test('reabertura Firestore e auditoria persistida; revogação do vínculo impede próxima operação',async()=>{
   const prior=(await dados(x,dm)).estado;
   await http.fechar();await storage.fechar();storage=await abrirOperacaoFirebase({S,E});http=await servirLaboratorio(process.env.REMOTO_STAGE,storage.op,{firebase:true});
   assert.equal((await request(x,dm,'dados',{campanha:A})).status,401);
   dm=(await exchange(users[DM].token)).cookie;pa=(await exchange(users[PA].token)).cookie;pc=(await exchange(users[PC].token)).cookie;
   assert.deepEqual((await dados(x,dm)).estado,prior);
   const hist=await request(x,dm,'historico',{campanha:A,filtro:{tipo:'operacoes',offset:0,limite:10}});assert.equal(hist.status,200);assert.ok(hist.body.auditoria.some(a=>a.operacao==='operacao.reconciliar'&&a.ator===DM));
   assert.equal((await request(x,pa,'historico',{campanha:A,filtro:{tipo:'operacoes',offset:0,limite:10}})).status,403);
   await cmd(x,dm,{tipo:'revogar',uid:PA});assert.equal((await request(x,pa,'dados',{campanha:A})).status,403);
   await storage.desativarContaFixture(PC);assert.equal((await request(x,pc,'dados',{campanha:A})).status,401);assert.equal((await exchange(users[PC].token)).status,401);
  });
 }finally{if(browser)await browser.close();if(http)await http.fechar().catch(()=>{});if(storage)await storage.fechar().catch(()=>{});for(const {app,db} of clients){await terminate(db).catch(()=>{});await deleteApp(app)}rmSync(root,{recursive:true,force:true})}
});
