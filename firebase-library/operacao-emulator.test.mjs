import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync,mkdirSync} from 'node:fs';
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
import {escopos,novaFicha,validarFicha,registrarItemInventario,registrarProgressaoVinculada,registrarTrilha,registrarConjuracao,registrarEscolhaRC03} from '../library-operational/personagens/core.mjs';
import {taxonomia} from '../contrato-livros/validar.mjs';
import {servirLaboratorio} from '../library-operational/remoto/servidor.mjs';
import {A,B,DM,PA,PB,PC,manual,request,dados,cmd} from '../library-operational/remoto/harness.mjs';
import {abrirOperacaoFirebase} from './operacao-emulator.mjs';
import {gravarBackupFirebaseFixture,lerBackupFixture} from '../library-operational/operacao/backup.mjs';
import {initializeApp as adminApp,deleteApp as adminDelete} from 'firebase-admin/app';
import {getFirestore as adminFirestore} from 'firebase-admin/firestore';
const project='demo-hub-library';
const visible=l=>l.waitFor({state:'visible',timeout:20000});
test('Auth + Firestore reais no emulador: operações privadas e reconciliação transacional',async t=>{
 const root=mkdtempSync(join(tmpdir(),'hub-firebase-')),f=join(root,'fixture'),clients=[];
 let storage,http,browser;
 try{
  const gen=spawnSync('python3',['extractor-pinned/contrato-livros/gerar_fixture.py',f],{encoding:'utf8'});assert.equal(gen.status,0,gen.stderr);
  const raw=readFileSync(join(f,'pacote.json')),p=JSON.parse(raw),docs=new Map(p.fontes.map(x=>[x.id,readFileSync(join(f,x.id+'.bin'))]));
  const host=process.env.FIREBASE_AUTH_EMULATOR_HOST;try{delete process.env.FIREBASE_AUTH_EMULATOR_HOST;await assert.rejects(abrirOperacaoFirebase({S,E,criar:true}),/loopback/)}finally{process.env.FIREBASE_AUTH_EMULATOR_HOST=host}
  storage=await abrirOperacaoFirebase({S,E,criar:true});await storage.registrarFixture(pacoteCombate(raw,{todosModulos:true}),docs,0);
  http=await servirLaboratorio(process.env.REMOTO_STAGE,storage.op,{firebase:true});const x={get http(){return http}};
  const senha='Fixture-'+randomUUID();
  async function client(uid=null,inscrever=false){
   const app=initializeApp({projectId:project,apiKey:'fixture-only-key',authDomain:project+'.firebaseapp.com'},'fixture-client-'+randomUUID());
   const auth=getAuth(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
   const db=getFirestore(app);connectFirestoreEmulator(db,'127.0.0.1',8089);clients.push({app,db});
   if(uid){const login=inscrever?createUserWithEmailAndPassword:signInWithEmailAndPassword;await login(auth,uid+'@example.invalid',senha)}
   return {auth,db,token:uid?await auth.currentUser.getIdToken():null};
  }
  async function exchange(token,origin=http.origin,extra={},path='firebase-sessao',cookie=null){
   const r=await fetch(http.origin+'/api/'+path,{method:'POST',headers:{'content-type':'application/json',origin,...(cookie?{cookie:cookie.name+'='+cookie.value}:{})},body:JSON.stringify({idToken:token,...extra})});
   const header=r.headers.get('set-cookie');return {status:r.status,body:await r.json(),header,cookie:header?{name:'hub_fixture',value:header.split(';')[0].slice(12),url:http.origin,httpOnly:true,sameSite:'Strict'}:null};
  }
  let dm,pa,pb,pc;const users={};let c,escopo,catalogo,matriz;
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
    const state=doc(db,'fixtureOperationalV1','state'),part=doc(db,'fixtureOperationalV1','state','chunks','000');
    for(const task of [()=>getDoc(state),()=>getDoc(part),()=>getDocs(collection(db,'fixtureOperationalV1','state','chunks')),()=>setDoc(part,{base64:'forjado'}),()=>deleteDoc(part),()=>getDocs(collection(db,'fixtureOperationalV1')),()=>setDoc(state,{payload:'forjado',digest:'x'}),()=>updateDoc(state,{digest:'x'}),()=>deleteDoc(state),()=>setDoc(doc(db,'fixtureAuthorizedUsers','forjado'),{active:true,isAdmin:true}),()=>setDoc(doc(db,'users','teste-jogador-a'),{role:'dm'})])await assert.rejects(task(),e=>e.code==='permission-denied');
   }
  });
  await t.test('sessão Auth renova e roda cookie, rejeita troca de identidade, corrida e replay após logout',async()=>{
   const old=pc,renew=await users[PC].auth.currentUser.getIdToken(true);
   assert.equal((await exchange(users[DM].token,http.origin,{},'firebase-renovar',old)).status,401);
   assert.equal((await exchange(renew,'https://example.invalid',{},'firebase-renovar',old)).status,403);
   const before=await request(x,old,'sessao');assert.equal(before.status,200);
   const race=await Promise.all([exchange(renew,http.origin,{},'firebase-renovar',old),exchange(renew,http.origin,{},'firebase-renovar',old)]);
   assert.deepEqual(race.map(v=>v.status).sort(),[200,401],JSON.stringify(race));const fresh=race.find(v=>v.status===200);
   assert.notEqual(fresh.cookie.value,old.value);assert.equal(fresh.body.uid,PC);assert.ok(fresh.body.expiraEm>=before.body.expiraEm);assert.match(fresh.header,/HttpOnly/);
   assert.equal((await request(x,old,'sessao')).status,401);assert.equal((await request(x,fresh.cookie,'sessao')).status,200);
   assert.equal((await request(x,fresh.cookie,'firebase-sair',{},'https://example.invalid')).status,403);
   assert.equal((await request(x,fresh.cookie,'firebase-sair',{})).status,200);assert.equal((await request(x,fresh.cookie,'sessao')).status,401);
   assert.equal((await exchange(renew,http.origin,{},'firebase-renovar',fresh.cookie)).status,401);
   users[PC].token=renew;pc=(await exchange(renew)).cookie;assert.ok(pc);
  });
  await t.test('troca concorrente de login não duplica sucessor de cookie ativo',async()=>{
   const old=pc,token=users[PC].token;
   // Ambas as requisições iniciam sobre o mesmo cookie ativo. O servidor pode receber
   // a segunda após a primeira concluir; nesse caso o cookie antigo não deve emitir outro sucessor.
   const race=await Promise.all([exchange(token,http.origin,{},'firebase-sessao',old),exchange(token,http.origin,{},'firebase-sessao',old)]);
   assert.deepEqual(race.map(v=>v.status).sort(),[200,401],JSON.stringify(race));pc=race.find(v=>v.status===200).cookie;
   assert.equal((await request(x,old,'sessao')).status,401);assert.equal((await request(x,pc,'sessao')).status,200);
  });
  await t.test('migração de envelope legado em instância descartável e preservação do original',async()=>{
   const b=await storage.backup(),d={...b.dados,formato:'hub-operacao-firebase-fixture/1.0'},payload=JSON.stringify(d);
   assert.ok(Buffer.byteLength(payload)<=600000);
   const admin=adminApp({projectId:project},'fixture-legacy-'+randomUUID());
   try{
    const ref=adminFirestore(admin).doc('fixtureOperationalV1/fixture-legacy');
    await ref.create({payload,digest:createHash('sha256').update(payload).digest('hex')});
    const legacy=await abrirOperacaoFirebase({S,E,instancia:'fixture-legacy'});
    try{
     assert.equal((await legacy.diagnosticoFixture()).partes,0);
     const old=await legacy.op.consultarDados(users[DM].token,A),escopo=escopos(old.catalogo).find(v=>v.edicao==='2024');
     assert.deepEqual(await legacy.backup(),b);
     await assert.rejects(legacy.op.executar(users[PA].token,A,old.estado.geracao,{tipo:'contexto',id:'legacy',escopo}),/Vínculo/);
     assert.equal((await legacy.diagnosticoFixture()).partes,0);
     await legacy.op.executar(users[DM].token,A,old.estado.geracao,{tipo:'contexto',id:'legacy',escopo});
     assert.ok((await legacy.diagnosticoFixture()).partes>0);
     assert.equal((await legacy.op.consultarEstado(users[DM].token,A)).contextos[0].id,'legacy');
     assert.deepEqual(await storage.backup(),b);
    }finally{await legacy.fechar()}
   }finally{await adminDelete(admin)}
  });
  await t.test('Matriz de 25 módulos: catálogo integral, paginação autenticada, escopo e revisão de ficha',async mt=>{
   const d=await dados(x,dm);catalogo=d.catalogo;escopo=escopos(catalogo).find(v=>v.sistema==='dnd5e'&&v.edicao==='2024');
   assert.ok(d.projection.total>100);assert.equal(d.projection.itens.length,d.projection.total);
   const pares=itens=>itens.map(v=>v.id+':'+v.revisao).sort();
   assert.deepEqual(pares(d.projection.itens),pares(catalogo.itens));
   matriz=new Map();
   for(const m of taxonomia.modulos)await mt.test(m.id+' '+m.nome,async()=>{
    const modulo=m.id.toLowerCase(),filtros={sistema:escopo.sistema,edicao:escopo.edicao,modulo,limite:2};
    const [a,b]=await Promise.all([0,2].map(offset=>request(x,pa,'consulta',{campanha:A,filtros:{...filtros,offset}})));
    assert.equal(a.status,200,JSON.stringify(a.body));assert.equal(b.status,200,JSON.stringify(b.body));
    assert.equal(a.body.total,b.body.total);assert.ok(a.body.total>=4);
    const rows=[...a.body.itens,...b.body.itens];assert.equal(rows.length,4);assert.equal(new Set(rows.map(v=>v.id)).size,4);
    assert.ok(rows.every(v=>v.modulo===modulo&&v.sistema===escopo.sistema&&v.edicao===escopo.edicao&&v.bloquear_importacao===true));
    const item=catalogo.itens.find(v=>v.modulo===modulo&&v.nome==='Módulo fictício '+m.id+' 4');
    assert.ok(item);const r={id:item.id,revisao:item.revisao};matriz.set(modulo,r);
    const f=novaFicha(escopo,'Matriz '+m.id);f.entidades=[r];assert.doesNotThrow(()=>validarFicha(f,catalogo));
    assert.throws(()=>validarFicha({...f,entidades:[{...r,revisao:'0'.repeat(64)}]},catalogo),/Revisão/);
   });
   assert.equal(matriz.size,25);
   assert.equal((await request(x,pa,'consulta',{campanha:A,filtros:{papel:'dm'}})).status,400);
  });
  await t.test('fichas e campanhas isoladas; CAS concorrente sem sobrescrita',async()=>{
   const d=await dados(x,dm);catalogo=d.catalogo;escopo=escopos(catalogo).find(v=>v.edicao==='2024');
   await cmd(x,dm,{tipo:'contexto',id:'ctx',escopo});await cmd(x,dm,{tipo:'contexto',id:'ctx-b',escopo},B);
   const i=catalogo.itens.find(v=>v.modulo==='m06'&&v.edicao==='2024');
   const ficha=nome=>{const f=novaFicha(escopo,nome);f.entidades=[{id:i.id,revisao:i.revisao}];return f};
   c={tipo:'ficha',id:'ficha-recon',contexto:'ctx',revisao_esperada:0,ficha:ficha('Ficha Firebase')};
   c.ficha.entidades=[...matriz.values()];
   for(const m of ['m09','m10','m11','m12','m13','m15','m16'])c.ficha=registrarItemInventario(c.ficha,catalogo,{id:'inv-'+m,nome:'Ficha',quantidade:'1',referencia:matriz.get(m)});
   for(const m of ['m02','m03','m06','m17'])c.ficha=registrarProgressaoVinculada(c.ficha,catalogo,{id:'prog-'+m,patamar:'Manual',notas:'Fixture',referencia:matriz.get(m)});
   c.ficha=registrarEscolhaRC03(c.ficha,catalogo,{mais2:'Força',mais1:'Destreza'});
   c.ficha.recursos=[{id:'r',nome:'Contador fictício',atual:1,maximo:4,origem:'informado'}];
   c.ficha=registrarConjuracao(c.ficha,catalogo,{progressao_id:'prog-m17',recurso_id:'r'});
   c.ficha=registrarTrilha(c.ficha,catalogo,{classe_id:'prog-m02',nivel:'2',subclasse_id:'prog-m03',talentos_ids:['prog-m06'],recursos_ids:['r']});
   c.ficha.marcadores=[{id:'m1',nome:'Condição fictícia',tipo:'condicao',descricao:'Nota',origem:'informado'}];
   await cmd(x,pa,c);
   assert.equal((await dados(x,pc)).estado.fichas.length,0);assert.equal((await dados(x,pb,B)).estado.fichas.length,0);assert.equal((await request(x,pb,'dados',{campanha:A})).status,403);
   const g=(await dados(x,dm)).estado.geracao;
   const denied=await request(x,pc,'comando',{campanha:A,geracao:g,comando:{...c,revisao_esperada:1}});assert.equal(denied.status,403);
   const race=await Promise.all([request(x,pa,'comando',{campanha:A,geracao:g,comando:{...c,id:'race-a',ficha:ficha('Corrida A')}}),request(x,pc,'comando',{campanha:A,geracao:g,comando:{...c,id:'race-c',ficha:ficha('Corrida C')}})]);
   assert.deepEqual(race.map(v=>v.status).sort(),[200,409],JSON.stringify(race));assert.equal((await dados(x,dm)).estado.geracao,g+1);
  });
  await t.test('combate e prévia confirmados pelo Mestre, saldo/PV/efeito persistidos pela interface integrada',async()=>{
   await cmd(x,dm,{tipo:'sessao',id:'sessao-firebase',contexto:'ctx'});const incluir={tipo:'incluir',sessao:'sessao-firebase',combatente:{...manual(),origem:'ficha',papel:'Jogador'},ficha_ref:{id:c.id,revisao:1}};await cmd(x,dm,incluir);
   const before=(await dados(x,dm)).estado;assert.equal((await request(x,dm,'comando',{campanha:A,geracao:before.geracao,comando:incluir})).status,409);assert.deepEqual((await dados(x,dm)).estado,before);
   for(const cookie of [pa,pc,pb]){assert.equal((await request(x,cookie,'comando',{campanha:A,geracao:before.geracao,comando:incluir})).status,403)}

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
   const after=(await dados(x,pa)).estado,rs=after.fichas.find(f=>f.id===c.id).revisoes;assert.equal(rs.length,2);assert.deepEqual(rs[0].ficha,c.ficha);assert.equal(rs[1].ficha.recursos[0].atual,3);for(const k of ['entidades','inventario','progressao','conjuracao','trilhas','escolhas'])assert.deepEqual(rs[1].ficha[k],c.ficha[k]);assert.equal(rs[1].ficha.atributos.find(a=>a.id==='mesa-pv-atual').valor,'8');assert.deepEqual(rs[1].ficha.marcadores.map(m=>m.id),['m2']);assert.equal(after.sessoes.length,0);
  });
  await t.test('reversão CAS do catálogo em cópia, histórico e 25 módulos preservados na readmissão sintética',async()=>{
   const token=users[DM].token,b=await storage.backup(),before=await storage.op.consultarDados(token,A),g=before.catalogo.geracao,digest=before.projection.ultimo_digest;
   await assert.rejects(storage.reverterFixture('biblioteca',g,digest),/cópia isolada/);
   const copy=await abrirOperacaoFirebase({S,E,criar:true,instancia:'fixture-rollback',backupFixture:b});
   try{
    const initial=await copy.backup();
    await assert.rejects(copy.reverterFixture('biblioteca',g-1,digest),/conflito de geração/);
    await assert.rejects(copy.reverterFixture('biblioteca',g,'0'.repeat(64)),/alvo de reversão/);
    await assert.rejects(copy.reverterFixture('regras_da_casa',g,digest),/cópia isolada/);
    assert.deepEqual(await copy.backup(),initial);
    const rev=await copy.reverterFixture('biblioteca',g,digest);assert.equal(rev.geracao,g+1);
    const empty=await copy.op.consultarDados(token,A);assert.equal(empty.catalogo.itens.length,0);assert.equal(empty.projection.total,0);
    assert.ok(empty.estado.contextos.every(v=>v.desatualizado));
    assert.deepEqual(empty.estado.fichas,before.estado.fichas);
    assert.deepEqual(empty.estado.sessoes.map(v=>v.estado),before.estado.sessoes.map(v=>v.estado));
    await assert.rejects(copy.op.executar(token,A,empty.estado.geracao,{tipo:'sessao',id:'stale',contexto:'ctx'}),/Catálogo desatualizado/);
    await assert.rejects(copy.op.consultarDados(users[PB].token,A),/negado/);
    await assert.rejects(getDoc(doc(users[DM].db,'fixtureOperationalV1','fixture-rollback')),e=>e.code==='permission-denied');
    const restored=await copy.registrarFixture(pacoteCombate(raw,{todosModulos:true}),docs,g+1);assert.equal(restored.geracao,g+2);
    const after=await copy.op.consultarDados(token,A);
    assert.deepEqual(after.catalogo.itens,before.catalogo.itens);
    const modulos=new Set(after.catalogo.itens.filter(i=>i.sistema===escopo.sistema&&i.edicao===escopo.edicao).map(i=>i.modulo));
    assert.equal(taxonomia.modulos.length,25);for(const m of taxonomia.modulos)assert.ok(modulos.has(m.id.toLowerCase()),m.id);
    assert.deepEqual(after.estado.fichas,before.estado.fichas);
    assert.ok(after.estado.contextos.every(v=>v.desatualizado));
    await copy.op.executar(token,A,after.estado.geracao,{tipo:'contexto',id:'ctx-rollback',escopo});
    const final=await copy.op.consultarEstado(token,A);assert.equal(final.contextos.find(v=>v.id==='ctx-rollback').desatualizado,false);
    const history=(await copy.backup()).dados.auditoria;
    assert.deepEqual(history.slice(0,b.dados.auditoria.length),b.dados.auditoria);
    assert.deepEqual(history.slice(b.dados.auditoria.length).map(v=>v.operacao),['conjunto.restaurar','biblioteca.reverter','biblioteca.registrar','operacao.contexto']);
    assert.deepEqual(await storage.backup(),b);
   }finally{await copy.fechar()}
  });
  await t.test('armazenamento segmentado supera limite anterior, CAS entre adaptadores independentes e backup atômico',async()=>{
   const large=novaFicha(escopo,'Ficha ampla fictícia');large.progressao=Array.from({length:100},(_,i)=>({id:'p'+i,nome:'Registro '+i,patamar:'Manual',notas:'á'.repeat(1000),origem:'informado'}));
   for(let i=0;i<3;i++){const d=await storage.op.consultarEstado(users[DM].token,B);await storage.op.executar(users[DM].token,B,d.geracao,{tipo:'ficha',id:'ficha-ampla',contexto:'ctx-b',revisao_esperada:i,ficha:{...large,nome:'Ficha ampla '+i}})}
   const diag=await storage.diagnosticoFixture();assert.ok(diag.bytes>600000&&diag.partes>1,JSON.stringify(diag));
   let other=await abrirOperacaoFirebase({S,E});
   try{
    const g=(await storage.op.consultarEstado(users[DM].token,B)).geracao;
    const cmd={tipo:'ficha',id:'ficha-ampla',contexto:'ctx-b',revisao_esperada:3,ficha:{...large,nome:'Ficha edição A'}};
    const results=await Promise.allSettled([storage.op.executar(users[DM].token,B,g,cmd),other.op.executar(users[DM].token,B,g,{...cmd,ficha:{...large,nome:'Ficha edição B'}})]);
    assert.equal(results.filter(v=>v.status==='fulfilled').length,1);assert.match(results.find(v=>v.status==='rejected').reason.message,/Conflito de geração/);const d=await other.op.consultarEstado(users[DM].token,B);assert.equal(d.geracao,g+1);assert.equal(d.fichas.find(f=>f.id==='ficha-ampla').revisoes.length,4);
   }finally{await other.fechar()}
   const d=join(root,'backup');mkdirSync(d);await gravarBackupFirebaseFixture(d,storage);const b=lerBackupFixture(d);assert.deepEqual(b,await storage.backup());await assert.rejects(gravarBackupFirebaseFixture(d,storage),/EEXIST/);
   const bad=structuredClone(b);bad.dados.bloquear_importacao=false;await assert.rejects(abrirOperacaoFirebase({S,E,criar:true,instancia:'fixture-restore',backupFixture:bad}),/Backup Firebase inválido/);
   await assert.rejects(abrirOperacaoFirebase({S,E,criar:true,backupFixture:b}),/Restauração/);
   const copy=await abrirOperacaoFirebase({S,E,criar:true,instancia:'fixture-restore',backupFixture:b});
   try{
    assert.deepEqual(await copy.op.consultarEstado(users[DM].token,A),await storage.op.consultarEstado(users[DM].token,A));
    assert.deepEqual(await copy.op.consultarEstado(users[DM].token,B),await storage.op.consultarEstado(users[DM].token,B));
    assert.equal((await copy.backup()).dados.auditoria.at(-1).operacao,'conjunto.restaurar');
    await assert.rejects(abrirOperacaoFirebase({S,E,criar:true,instancia:'fixture-restore',backupFixture:b}),/já existe/);
    await assert.rejects(getDoc(doc(users[DM].db,'fixtureOperationalV1','fixture-restore','chunks','000')),e=>e.code==='permission-denied');
    // Corrupção efetuada apenas pelo harness privilegiado, em cópia descartável.
    const admin=adminApp({projectId:project},'fixture-corruption-'+randomUUID());
    try{await adminFirestore(admin).doc('fixtureOperationalV1/fixture-restore/chunks/000').update({sha256:'0'.repeat(64)});await assert.rejects(copy.backup(),/Integridade da parte/);await assert.rejects(abrirOperacaoFirebase({S,E,instancia:'fixture-restore'}),/Integridade da parte/);assert.deepEqual(await storage.backup(),b)}
    finally{await adminDelete(admin)}
   }finally{await copy.fechar()}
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
   const rest=await abrirOperacaoFirebase({S,E,criar:true,instancia:'fixture-revogado',backupFixture:await storage.backup()});try{await assert.rejects(rest.op.consultarEstado(users[PA].token,A),/negado/)}finally{await rest.fechar()}
   await storage.desativarContaFixture(PC);assert.equal((await request(x,pc,'dados',{campanha:A})).status,401);assert.equal((await exchange(users[PC].token)).status,401);
  });
 }finally{if(browser)await browser.close();if(http)await http.fechar().catch(()=>{});if(storage)await storage.fechar().catch(()=>{});for(const {app,db} of clients){await terminate(db).catch(()=>{});await deleteApp(app)}rmSync(root,{recursive:true,force:true})}
});
