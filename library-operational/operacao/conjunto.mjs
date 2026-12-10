// Laboratório sintético: SQLite é a única fonte persistente. Os arquivos legados
// existem somente em uma cópia descartável de trabalho, dentro da transação.
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,rmSync,chmodSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join,sep} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {abrirBiblioteca} from '../livros/store.mjs';
import {abrirOperacao} from './servico.mjs';
const check=(v,m)=>{if(!v)throw Error(m)};
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const ids=['teste-mestre','teste-jogador-a','teste-jogador-b','teste-jogador-c'];
const files=['biblioteca/biblioteca.json','operacao/operacao.json'];
const limit=60*1024*1024;
export function workspace(S,E,s,fn){
 const dir=mkdtempSync(join(tmpdir(),'hub-transacao-'));
 try{
  if(s){check(Array.isArray(s)&&s.length===2&&s.every(x=>typeof x==='string')&&JSON.stringify(s).length<=limit,'Snapshot inválido');
   for(let i=0;i<2;i++){mkdirSync(join(dir,files[i].split('/')[0]),{mode:0o700});writeFileSync(join(dir,files[i]),Buffer.from(s[i],'base64'),{mode:0o600,flag:'wx'})}}
  const biblioteca=abrirBiblioteca(join(dir,'biblioteca'),{criar:!s});
  const op=abrirOperacao(join(dir,'operacao'),{biblioteca,S,E,criar:!s});
  const snapshot=()=>files.map(p=>readFileSync(join(dir,p)).toString('base64'));
  return fn({biblioteca,op,snapshot});
 }finally{rmSync(dir,{recursive:true,force:true})}
}
export function verify(s,a){
 check(Array.isArray(a)&&a.length<=2000,'Auditoria inválida');let prev=null,after=null;
 for(let i=0;i<a.length;i++){const {digest,...event}=a[i];check(event.seq===i+1&&event.anterior===prev&&(!after||event.antes===after)&&hash(event)===digest,'Cadeia de auditoria inválida');prev=digest;after=event.depois}
 check(!after||after===hash(s),'Estado divergente da auditoria');
}
export function abrirConjunto(diretorio,{S,E,criar=false,antesCommitFixture=null}){
 const dir=resolve(diretorio),cwd=process.cwd();check(dir!==cwd&&!dir.startsWith(cwd+sep),'Diretório isolado obrigatório');
 const path=join(dir,'conjunto.sqlite');if(criar)mkdirSync(dir,{mode:0o700});else check(existsSync(path),'Banco inexistente');
 const db=new DatabaseSync(path),tokens=new Map();
 try{
  chmodSync(path,0o600);db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF;');
  if(criar){db.exec('BEGIN IMMEDIATE; CREATE TABLE estado (id INTEGER PRIMARY KEY CHECK(id=1), dados TEXT NOT NULL, digest TEXT NOT NULL); CREATE TABLE auditoria (seq INTEGER PRIMARY KEY, evento TEXT NOT NULL);');
   const s=workspace(S,E,null,w=>w.snapshot());db.prepare('INSERT INTO estado VALUES(1,?,?)').run(JSON.stringify(s),hash(s));db.exec('COMMIT')}
  const get=()=>{const r=db.prepare('SELECT dados,digest FROM estado WHERE id=1').get();check(r&&r.dados.length<=limit,'Snapshot inválido');const s=JSON.parse(r.dados);check(hash(s)===r.digest,'Integridade do snapshot');return s};
  const audit=()=>db.prepare('SELECT evento FROM auditoria ORDER BY seq').all().map(r=>JSON.parse(r.evento));
  const record=(a,before,after,operacao,ator,campanha)=>{check(a.length<2000,'Limite de auditoria');const event={seq:a.length+1,anterior:a.at(-1)?.digest??null,antes:hash(before),depois:hash(after),operacao,ator,campanha,data:new Date().toISOString()};const e={...event,digest:hash(event)};db.prepare('INSERT INTO auditoria VALUES(?,?)').run(e.seq,JSON.stringify(e))};
  const put=s=>{const json=JSON.stringify(s);check(json.length<=limit,'Limite de snapshot');db.prepare('UPDATE estado SET dados=?,digest=? WHERE id=1').run(json,hash(s))};
  const tx=(write,fn)=>{db.exec(write?'BEGIN IMMEDIATE':'BEGIN');try{const s=get(),a=audit();verify(s,a);const result=fn(s,a);if(write&&antesCommitFixture)antesCommitFixture();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}};
  const read=fn=>tx(false,s=>workspace(S,E,s,fn));
  const change=(kind,actor,camp,fn)=>tx(true,(s,a)=>workspace(S,E,s,w=>{const r=fn(w);check(!r||typeof r.then!=='function','Transação assíncrona proibida');const next=w.snapshot();if(hash(s)!==hash(next)){put(next);record(a,s,next,kind,actor,camp)}return r}));
  read(()=>true);
  const auth=t=>{const uid=tokens.get(t);check(uid,'Sessão inválida');return uid};
  const opRead=(method,t,...args)=>read(w=>w.op[method](w.op.sessaoFixture(auth(t)),...args));
  const biblioteca=Object.freeze({
   registrar:(...args)=>change('biblioteca.registrar','harness',null,w=>w.biblioteca.registrar(...args)),
   reverter:(...args)=>change('biblioteca.reverter','harness',null,w=>w.biblioteca.reverter(...args)),
   consulta:(...args)=>read(w=>w.biblioteca.consulta(...args)),
   revisoes:(...args)=>read(w=>w.biblioteca.revisoes(...args)),
   historicoCompleto:()=>read(w=>w.biblioteca.historicoCompleto()),
   catalogoCriacao:()=>read(w=>w.biblioteca.catalogoCriacao())
  });
  const op=Object.freeze({
   sessaoFixture(uid){check(ids.includes(uid),'Identidade fictícia desconhecida');const t=randomUUID();tokens.set(t,uid);return t},
   executar(t,c,g,cmd){const uid=auth(t);return change('operacao.'+String(cmd?.tipo),uid,c,w=>w.op.executar(w.op.sessaoFixture(uid),c,g,cmd))},
   consultarCatalogo:(...args)=>opRead('consultarCatalogo',...args),
   consultarEstado:(...args)=>opRead('consultarEstado',...args),
   consultarDados:(...args)=>opRead('consultarDados',...args),
   consultarHistorico(t,c,f){return tx(false,(s,a)=>workspace(S,E,s,w=>{const v=w.op.consultarHistorico(w.op.sessaoFixture(auth(t)),c,f);if(f.tipo==='operacoes')v.auditoria=a.filter(e=>e.campanha===c);return v}))}
  });
  return Object.freeze({biblioteca,op,
   // Apenas harness Node confiável; nunca expor callback, backup ou restauração por HTTP.
   transacaoFixture:fn=>change('conjunto.lote','harness',null,w=>fn(w.biblioteca,w.op)),
   auditoria:()=>tx(false,(_s,a)=>a),
   backup:()=>tx(false,(s,a)=>{const dados={formato:'hub-backup-sintetico/1.0',snapshot:s,auditoria:a,homologado:false,bloquear_importacao:true};return {dados,sha256:hash(dados)}}),
   restaurarFixture(backup){const b=backup?.dados;check(b?.formato==='hub-backup-sintetico/1.0'&&b.homologado===false&&b.bloquear_importacao===true&&hash(b)===backup.sha256,'Backup inválido');verify(b.snapshot,b.auditoria);workspace(S,E,b.snapshot,()=>true);
    tx(true,(s,a)=>{check(criar&&a.length===0&&hash(s)===hash(workspace(S,E,null,w=>w.snapshot())),'Restauração exige banco novo e vazio');put(b.snapshot);for(const e of b.auditoria)db.prepare('INSERT INTO auditoria VALUES(?,?)').run(e.seq,JSON.stringify(e));record(b.auditoria,b.snapshot,b.snapshot,'conjunto.restaurar','harness',null)});tokens.clear()},
   fechar(){tokens.clear();db.close()}
  });
 }catch(e){db.close();throw e}
}
