import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync,spawn} from 'node:child_process';
import {S} from '../../extractor-pinned/organizador-combate/src/schema.js';
import {E} from '../../extractor-pinned/organizador-combate/src/engine.js';
import {abrirConjunto} from './conjunto.mjs';
import {gravarBackupFixture,lerBackupFixture} from './backup.mjs';
import {ambiente,A,DM,PA,dados,cmd,preparar} from '../remoto/harness.mjs';
const use=async fn=>{const x=await ambiente(process.env.REMOTO_STAGE);try{await fn(x)}finally{await x.fechar()}};
test('SQLite: lote conjunto rejeitado reverte catálogo, operação e auditoria',()=>use(async x=>{
 const before=x.storage.backup(),q=x.biblioteca.consulta();
 assert.throws(()=>x.storage.transacaoFixture((b,o)=>{b.reverter('biblioteca',q.geracao,q.ultimo_digest);o.executar(o.sessaoFixture(DM),A,0,{tipo:'inexistente'})}),/Operação bloqueada/);
 assert.deepEqual(x.storage.backup(),before);
 x.storage.transacaoFixture((b,o)=>{o.executar(o.sessaoFixture(DM),A,0,{tipo:'contexto',id:'atomico',escopo:x.escopo});b.reverter('biblioteca',q.geracao,q.ultimo_digest)});
 assert.equal(x.biblioteca.consulta().geracao,2);
 const ctx=x.op.consultarEstado(x.op.sessaoFixture(DM),A).contextos[0];assert.equal(ctx.meta.geracao_catalogo,1);assert.equal(ctx.desatualizado,true);
 assert.equal(x.storage.auditoria().at(-1).operacao,'conjunto.lote');
}));
test('SQLite: backup consistente e restauração somente em banco novo, adulteração negada',()=>use(async x=>{
 const dm=await preparar(x),pa=x.http.emitir(PA);await cmd(x,pa,{tipo:'ficha',id:'a',contexto:'contexto-a',revisao_esperada:0,ficha:x.ficha('Ficha fictícia')});await cmd(x,dm,{tipo:'revogar',uid:PA});
 const backup=x.storage.backup(),root=mkdtempSync(join(tmpdir(),'hub-restore-')),r=abrirConjunto(join(root,'restaurado'),{S,E,criar:true});
 try{gravarBackupFixture(root,x.storage);assert.deepEqual(lerBackupFixture(root),backup);assert.throws(()=>gravarBackupFixture(root,x.storage),/EEXIST/);const oldToken=r.op.sessaoFixture(DM);const bad=structuredClone(backup);bad.dados.bloquear_importacao=false;assert.throws(()=>r.restaurarFixture(bad),/Backup inválido/);
 r.restaurarFixture(lerBackupFixture(root));assert.throws(()=>r.op.consultarEstado(oldToken,A),/Sessão inválida/);assert.deepEqual(r.biblioteca.catalogoCriacao(),x.biblioteca.catalogoCriacao());assert.deepEqual(r.op.consultarEstado(r.op.sessaoFixture(DM),A),(await dados(x,dm)).estado);assert.throws(()=>r.op.consultarEstado(r.op.sessaoFixture(PA),A),/negado/);assert.equal(r.auditoria().at(-1).operacao,'conjunto.restaurar');assert.throws(()=>r.restaurarFixture(backup),/banco novo/);
 }finally{r.fechar();rmSync(root,{recursive:true,force:true})}
}));
const childCode=`import {abrirConjunto} from './library-operational/operacao/conjunto.mjs';import {S} from './extractor-pinned/organizador-combate/src/schema.js';import {E} from './extractor-pinned/organizador-combate/src/engine.js';
const [dir,mode,id,esc]=process.argv.slice(1);const x=abrirConjunto(dir,{S,E,antesCommitFixture:mode==='kill'?()=>process.kill(process.pid,'SIGKILL'):null});try{x.op.executar(x.op.sessaoFixture('teste-mestre'),'teste-campanha-a',0,{tipo:'contexto',id,escopo:JSON.parse(esc)});if(mode==='killafter')process.kill(process.pid,'SIGKILL');x.fechar()}catch(e){console.error(e.message);x.fechar();process.exitCode=/Conflito de geração/.test(e.message)?9:1}`;
const args=(x,mode,id)=>['--input-type=module','-e',childCode,x.dir,mode,id,JSON.stringify(x.escopo)];
test('SQLite: SIGKILL após atualização SQL antes de COMMIT, recuperação e novo escritor',()=>use(async x=>{
 const before=x.storage.backup(),r=spawnSync(process.execPath,args(x,'kill','interrompido'),{encoding:'utf8',timeout:15000});assert.equal(r.signal,'SIGKILL',r.stderr);
 await x.reiniciar();assert.deepEqual(x.storage.backup(),before);const good=spawnSync(process.execPath,args(x,'normal','recuperado'),{encoding:'utf8',timeout:15000});assert.equal(good.status,0,good.stderr);assert.equal(x.op.consultarEstado(x.op.sessaoFixture(DM),A).contextos[0].id,'recuperado');
}));
test('SQLite: dois processos concorrentes com CAS, exatamente um commit',()=>use(async x=>{
 const run=id=>new Promise((resolve,reject)=>{const p=spawn(process.execPath,args(x,'normal',id),{stdio:'ignore'});p.on('error',reject);p.on('exit',resolve)});
 const results=await Promise.all([run('primeiro'),run('segundo')]);assert.deepEqual(results.sort(),[0,9]);assert.equal(x.op.consultarEstado(x.op.sessaoFixture(DM),A).contextos.length,1);assert.equal(x.storage.auditoria().length,2);
}));

test('SQLite: SIGKILL após COMMIT mantém estado e auditoria confirmados',()=>use(async x=>{
 const r=spawnSync(process.execPath,args(x,'killafter','confirmado'),{encoding:'utf8',timeout:15000});assert.equal(r.signal,'SIGKILL',r.stderr);
 await x.reiniciar();assert.equal(x.op.consultarEstado(x.op.sessaoFixture(DM),A).contextos[0].id,'confirmado');assert.equal(x.storage.auditoria().at(-1).operacao,'operacao.contexto');
}));
