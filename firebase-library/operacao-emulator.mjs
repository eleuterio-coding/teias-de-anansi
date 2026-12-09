// Adaptador servidor exclusivamente para o projeto DEMO e emuladores loopback.
// Reutiliza o serviço de operações, sem confiar em papel, ficha ou autoridade do navegador.
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore} from 'firebase-admin/firestore';
import {createHash,randomUUID} from 'node:crypto';
import {workspace,verify} from '../library-operational/operacao/conjunto.mjs';
const project='demo-hub-library',limite=3000000,parteBytes=128*1024;
const formato='hub-operacao-firebase-chunks/2.0',sha=b=>createHash('sha256').update(b).digest('hex');
const contas=Object.freeze({'teste-mestre':'dm','teste-jogador-a':'player','teste-jogador-b':'player','teste-jogador-c':'player'});
const email=uid=>uid+'@example.invalid';
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const check=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,ks)=>check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k)),'Envelope inválido');
function isolamento(){
 check(process.env.FIRESTORE_EMULATOR_HOST==='127.0.0.1:8089'&&process.env.FIREBASE_AUTH_EMULATOR_HOST==='127.0.0.1:9099','Emuladores loopback obrigatórios');
}
function envelope(snapshot,auditoria){
 verify(snapshot,auditoria);return {formato:'hub-operacao-firebase-fixture/1.0',snapshot,auditoria,homologado:false,bloquear_importacao:true};
}
function validar(d){
 exact(d,['formato','snapshot','auditoria','homologado','bloquear_importacao']);
 check(d.formato==='hub-operacao-firebase-fixture/1.0'&&d.homologado===false&&d.bloquear_importacao===true,'Estado Firebase inválido');
 verify(d.snapshot,d.auditoria);return d;
}
function encode(d){
 validar(d);const bytes=Buffer.from(JSON.stringify(d));check(bytes.length<=limite,'Limite de armazenamento Firebase do laboratório');
 const digest=sha(bytes),parts=[];for(let i=0;i<bytes.length;i+=parteBytes){
  const buf=bytes.subarray(i,i+parteBytes);parts.push({digest,indice:parts.length,base64:buf.toString('base64'),sha256:sha(buf)});
 }
 return {head:{formato,digest,bytes:bytes.length,partes:parts.length},parts};
}
const chunk=(ref,i)=>ref.collection('chunks').doc(String(i).padStart(3,'0'));
async function decode(tx,ref){
 const doc=await tx.get(ref);check(doc.exists,'Estado Firebase inexistente');const v=doc.data();
 // Compatibilidade isolada: o formato 1 só é convertido na próxima escrita autorizada.
 if(Object.hasOwn(v,'payload')){
  exact(v,['payload','digest']);check(typeof v.payload==='string'&&Buffer.byteLength(v.payload)<=600000,'Envelope inválido');
  const d=JSON.parse(v.payload);check(hash(d)===v.digest,'Integridade do estado Firebase');return {d:validar(d),partes:0};
 }
 exact(v,['formato','digest','bytes','partes']);
 check(v.formato===formato&&/^[a-f0-9]{64}$/.test(v.digest)&&Number.isSafeInteger(v.bytes)&&v.bytes>0&&v.bytes<=limite&&Number.isSafeInteger(v.partes)&&v.partes===Math.ceil(v.bytes/parteBytes),'Manifesto Firebase inválido');
 const docs=await tx.getAll(...Array.from({length:v.partes},(_,i)=>chunk(ref,i)));
 const buffers=docs.map((doc,i)=>{
  check(doc.exists,'Parte Firebase ausente');const p=doc.data();exact(p,['digest','indice','base64','sha256']);
  check(p.digest===v.digest&&p.indice===i&&typeof p.base64==='string'&&p.base64.length<=Math.ceil(parteBytes/3)*4,'Parte Firebase inválida');
  const buf=Buffer.from(p.base64,'base64'),expected=Math.min(parteBytes,v.bytes-i*parteBytes);
  check(buf.length===expected&&buf.toString('base64')===p.base64&&sha(buf)===p.sha256,'Integridade da parte Firebase');return buf;
 });
 const bytes=Buffer.concat(buffers);check(bytes.length===v.bytes&&sha(bytes)===v.digest,'Integridade do estado Firebase');
 return {d:validar(JSON.parse(bytes.toString('utf8'))),partes:v.partes,manifesto:v};
}
function persistir(tx,ref,d,anteriores=0,novo=false){
 const {head,parts}=encode(d);
 if(novo)tx.create(ref,head);else tx.set(ref,head);
 for(let i=0;i<parts.length;i++){if(novo)tx.create(chunk(ref,i),parts[i]);else tx.set(chunk(ref,i),parts[i])}
 for(let i=parts.length;i<anteriores;i++)tx.delete(chunk(ref,i));
}
function registrarAuditoria(d,next,operacao,ator,campanha){
 const a=d.auditoria;check(a.length<2000,'Limite de auditoria');
 const e={seq:a.length+1,anterior:a.at(-1)?.digest??null,antes:hash(d.snapshot),depois:hash(next),operacao,ator,campanha,data:new Date().toISOString()};
 return envelope(next,[...a,{...e,digest:hash(e)}]);
}
function validarBackup(b){
 exact(b,['dados','sha256']);const d=b.dados;
 exact(d,['formato','snapshot','auditoria','homologado','bloquear_importacao']);
 check(d.formato==='hub-backup-firebase-fixture/2.0'&&d.homologado===false&&d.bloquear_importacao===true&&hash(d)===b.sha256,'Backup Firebase inválido');
 const result=envelope(d.snapshot,d.auditoria);encode(result);return result;
}
export async function abrirOperacaoFirebase({S,E,criar=false,instancia='state',backupFixture=null}){
 isolamento();check(typeof instancia==='string'&&(instancia==='state'||/^fixture-[a-z0-9-]{1,60}$/.test(instancia)),'Instância de laboratório inválida');
 check(!backupFixture||criar&&instancia!=='state','Restauração exige nova instância isolada');
 const app=initializeApp({projectId:project},'hub-fixture-'+randomUUID()),auth=getAuth(app),db=getFirestore(app),ref=db.doc('fixtureOperationalV1/'+instancia);
 const read=async()=>{isolamento();return db.runTransaction(tx=>decode(tx,ref))};
 const change=async(operacao,ator,campanha,fn)=>{
  isolamento();
  return db.runTransaction(async tx=>{
   const {d,partes}=await decode(tx,ref);
   return workspace(S,E,d.snapshot,w=>{
    const result=fn(w);check(!result||typeof result.then!=='function','Transação assíncrona proibida');
    const next=w.snapshot();if(hash(next)!==hash(d.snapshot)){
     persistir(tx,ref,registrarAuditoria(d,next,operacao,ator,campanha),partes);
    }
    return result;
   });
  });
 };
 try{
  if(criar){
   let d=backupFixture?validarBackup(backupFixture):envelope(workspace(S,E,null,w=>w.snapshot()),[]);
   workspace(S,E,d.snapshot,()=>true);
   if(backupFixture)d=registrarAuditoria(d,d.snapshot,'conjunto.restaurar','harness',null);
   await db.runTransaction(async tx=>{check(!(await tx.get(ref)).exists,'Estado Firebase já existe');persistir(tx,ref,d,0,true)});
  }
  const {d}=await read();workspace(S,E,d.snapshot,()=>true);
 }catch(e){await deleteApp(app);throw e}
 async function identidade(token){
  isolamento();check(typeof token==='string'&&token.length>0&&token.length<=8192,'Sessão inválida');
  let v;try{v=await auth.verifyIdToken(token,true)}catch{throw Error('Sessão inválida')}
  check(Object.hasOwn(contas,v.uid)&&v.email===email(v.uid)&&v.email_verified===true,'Sessão inválida');
  return {uid:v.uid,papel:contas[v.uid],exp:v.exp};
 }
 const opRead=async(method,t,c,...args)=>{
  const v=await identidade(t),{d}=await read();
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
  // Reversão de ensaio somente em cópia descartável, com CAS do catálogo e digest do alvo.
  async reverterFixture(camada,g,digest){
   check(instancia!=='state'&&camada==='biblioteca','Reversão exige cópia isolada da biblioteca');
   return change('biblioteca.reverter','harness',null,w=>w.biblioteca.reverter(camada,g,digest));
  },
  async backup(){const {d}=await read();workspace(S,E,d.snapshot,()=>true);const dados={...d,formato:'hub-backup-firebase-fixture/2.0'};return {dados,sha256:hash(dados)}},
  async diagnosticoFixture(){const {manifesto,partes}=await read();return {partes,bytes:manifesto?.bytes??null}},
  fechar:()=>deleteApp(app)
 });
}
