// Adaptador servidor exclusivamente para o projeto DEMO e emuladores loopback.
// Reutiliza o serviço de operações, sem confiar em papel, ficha ou autoridade do navegador.
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {createHash,randomUUID} from 'node:crypto';
import {workspace,verify} from '../library-operational/operacao/conjunto.mjs';
const project='demo-hub-library',limite=600000;
const contas=Object.freeze({'teste-mestre':'dm','teste-jogador-a':'player','teste-jogador-b':'player','teste-jogador-c':'player'});
const email=uid=>uid+'@example.invalid';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const check=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,ks)=>check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k)),'Envelope inválido');
function isolamento(){
 check(process.env.FIRESTORE_EMULATOR_HOST==='127.0.0.1:8089'&&process.env.FIREBASE_AUTH_EMULATOR_HOST==='127.0.0.1:9099','Emuladores loopback obrigatórios');
}
function encode(snapshot,auditoria){
 verify(snapshot,auditoria);const dados={formato:'hub-operacao-firebase-fixture/1.0',snapshot,auditoria,homologado:false,bloquear_importacao:true};
 const payload=JSON.stringify(dados);check(Buffer.byteLength(payload)<=limite,'Limite de documento do laboratório Firebase');return {payload,digest:hash(dados)};
}
function decode(doc){
 check(doc.exists,'Estado Firebase inexistente');const v=doc.data();exact(v,['payload','digest']);
 check(typeof v.payload==='string'&&Buffer.byteLength(v.payload)<=limite,'Envelope inválido');
 const d=JSON.parse(v.payload);exact(d,['formato','snapshot','auditoria','homologado','bloquear_importacao']);
 check(d.formato==='hub-operacao-firebase-fixture/1.0'&&d.homologado===false&&d.bloquear_importacao===true&&hash(d)===v.digest,'Integridade do estado Firebase');
 verify(d.snapshot,d.auditoria);return d;
}
export async function abrirOperacaoFirebase({S,E,criar=false}){
 isolamento();
 const app=initializeApp({projectId:project},'hub-fixture-'+randomUUID()),auth=getAuth(app),db=getFirestore(app),ref=db.doc('fixtureOperationalV1/state');
 const read=async()=>{isolamento();return decode(await ref.get())};
 const change=async(operacao,ator,campanha,fn)=>{
  isolamento();
  return db.runTransaction(async tx=>{
   const d=decode(await tx.get(ref));
   return workspace(S,E,d.snapshot,w=>{
    const result=fn(w);check(!result||typeof result.then!=='function','Transação assíncrona proibida');
    const next=w.snapshot();if(hash(next)!==hash(d.snapshot)){
     const a=d.auditoria;check(a.length<2000,'Limite de auditoria');
     const event={seq:a.length+1,anterior:a.at(-1)?.digest??null,antes:hash(d.snapshot),depois:hash(next),operacao,ator,campanha,data:new Date().toISOString()};
     tx.set(ref,encode(next,[...a,{...event,digest:hash(event)}]));
    }
    return result;
   });
  });
 };
 try{
  if(criar)await db.runTransaction(async tx=>{check(!(await tx.get(ref)).exists,'Estado Firebase já existe');tx.create(ref,encode(workspace(S,E,null,w=>w.snapshot()),[]))});
  const d=await read();workspace(S,E,d.snapshot,()=>true);
 }catch(e){await deleteApp(app);throw e}
 async function identidade(token){
  isolamento();check(typeof token==='string'&&token.length>0&&token.length<=8192,'Sessão inválida');
  let v;try{v=await auth.verifyIdToken(token,true)}catch{throw Error('Sessão inválida')}
  check(Object.hasOwn(contas,v.uid)&&v.email===email(v.uid)&&v.email_verified===true,'Sessão inválida');
  return {uid:v.uid,papel:contas[v.uid],exp:v.exp};
 }
 const opRead=async(method,t,c,...args)=>{
  const v=await identidade(t),d=await read();
  return workspace(S,E,d.snapshot,w=>{const result=w.op[method](w.op.sessaoFixture(v.uid),c,...args);
   if(method==='consultarHistorico'&&args[0].tipo==='operacoes')result.auditoria=d.auditoria.filter(e=>e.campanha===c);
   return result;
  });
 };
 const op=Object.freeze({
  identidade,
  async executar(t,c,g,cmd){const v=await identidade(t);return change('operacao.'+String(cmd?.tipo),v.uid,c,w=>w.op.executar(w.op.sessaoFixture(v.uid),c,g,cmd))},
  consultarCatalogo:(...args)=>opRead('consultarCatalogo',...args),
  consultarEstado:(...args)=>opRead('consultarEstado',...args),
  consultarDados:(...args)=>opRead('consultarDados',...args),
  consultarHistorico:(...args)=>opRead('consultarHistorico',...args)
 });
 return Object.freeze({op,
  // Exclusivamente harness Node; não há endpoints de provisão, escrita bruta ou auditoria global.
  async provisionarFixture(uid,password){isolamento();check(Object.hasOwn(contas,uid)&&typeof password==='string'&&password.length>=12&&password.length<=128,'Conta fictícia inválida');return auth.createUser({uid,email:email(uid),emailVerified:true,password})},
  async desativarContaFixture(uid){isolamento();check(Object.hasOwn(contas,uid),'Conta fictícia inválida');return auth.updateUser(uid,{disabled:true})},
  async registrarFixture(bytes,docs,g){return change('biblioteca.registrar','harness',null,w=>w.biblioteca.registrar(bytes,docs,g))},
  fechar:()=>deleteApp(app)
 });
}
