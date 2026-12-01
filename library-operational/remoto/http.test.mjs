import test from 'node:test';
import assert from 'node:assert/strict';
import {ambiente,A,B,DM,PA,PB,PC,dados,cmd,request,preparar,manual} from './harness.mjs';
const stage=process.env.REMOTO_STAGE;
async function use(fn){const x=await ambiente(stage);try{await fn(x)}finally{await x.fechar()}}
const ficha=(x,id,nome,rev=0)=>({tipo:'ficha',id,contexto:'contexto-a',revisao_esperada:rev,ficha:x.ficha(nome)});
test('HTTP: sem cookie, origem externa, papel fornecido e emissor público negados',()=>use(async x=>{
 const dm=await preparar(x),pa=x.http.emitir(PA);
 assert.equal((await request(x,null,'dados',{campanha:A})).status,401);
 assert.equal((await request(x,dm,'dados',{campanha:A},'https://example.invalid')).status,403);
 assert.equal((await request(x,pa,'comando',{campanha:A,geracao:2,comando:{tipo:'contexto',id:'outro',escopo:x.escopo},papel:'dm'})).status,400);
 assert.equal((await request(x,pa,'comando',{campanha:A,geracao:2,comando:{tipo:'contexto',id:'outro',escopo:x.escopo}})).status,403);
 assert.equal((await request(x,dm,'emitir',{uid:DM})).status,404);
 assert.equal((await request(x,pa,'dados',{campanha:B})).status,403);
}));
test('HTTP: dois jogadores da mesma campanha não consultam nem sobrescrevem fichas alheias',()=>use(async x=>{
 const dm=await preparar(x),pa=x.http.emitir(PA),pc=x.http.emitir(PC),pb=x.http.emitir(PB);
 await cmd(x,pa,ficha(x,'a','Ficha A'));await cmd(x,pc,ficha(x,'c','Ficha C'));
 assert.deepEqual((await dados(x,pa)).estado.fichas.map(f=>f.id),['a']);assert.deepEqual((await dados(x,pc)).estado.fichas.map(f=>f.id),['c']);assert.equal((await dados(x,dm)).estado.fichas.length,2);assert.equal((await dados(x,pb,B)).estado.fichas.length,0);
 const d=await dados(x,pc),r=await request(x,pc,'comando',{campanha:A,geracao:d.estado.geracao,comando:ficha(x,'a','Sobrescrita',1)});assert.equal(r.status,403);assert.equal((await dados(x,pa)).estado.fichas[0].revisoes.length,1);
}));
test('HTTP: concorrência real com mesma geração, um commit, sem retry silencioso',()=>use(async x=>{
 await preparar(x);const pa=x.http.emitir(PA),pc=x.http.emitir(PC),g=(await dados(x,pa)).estado.geracao;
 const results=await Promise.all([request(x,pa,'comando',{campanha:A,geracao:g,comando:ficha(x,'a','Ficha A')}),request(x,pc,'comando',{campanha:A,geracao:g,comando:ficha(x,'c','Ficha C')})]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal((await dados(x,pa)).estado.geracao,g+1);
 const loser=results[0].status===409;await cmd(x,loser?pa:pc,loser?ficha(x,'a','Ficha A'):ficha(x,'c','Ficha C'));assert.equal((await dados(x,x.http.emitir(DM))).estado.fichas.length,2);
}));
test('HTTP: revogação imediata na próxima leitura/escrita, inclusive após reinício',()=>use(async x=>{
 const dm=await preparar(x),pa=x.http.emitir(PA),pc=x.http.emitir(PC);await cmd(x,pa,ficha(x,'a','Ficha A'));await cmd(x,dm,{tipo:'revogar',uid:PA});
 assert.equal((await request(x,pa,'dados',{campanha:A})).status,403);assert.equal((await request(x,pa,'consulta',{campanha:A,filtros:{}})).status,403);assert.equal((await request(x,pa,'comando',{campanha:A,geracao:4,comando:ficha(x,'a','Negada',1)})).status,403);assert.equal((await dados(x,pc)).estado.fichas.length,0);
 await x.reiniciar();assert.equal((await request(x,x.http.emitir(PA),'dados',{campanha:A})).status,403);assert.equal((await dados(x,x.http.emitir(DM))).estado.fichas.length,1);
}));
test('HTTP: catálogo consultado ao vivo, revisão fixada e recuperação de combate',()=>use(async x=>{
 let dm=await preparar(x),pa=x.http.emitir(PA);await cmd(x,pa,ficha(x,'a','Ficha A'));await cmd(x,dm,{tipo:'sessao',id:'s',contexto:'contexto-a'});await cmd(x,dm,{tipo:'incluir',sessao:'s',combatente:{...manual(),origem:'ficha',papel:'Jogador'},ficha_ref:{id:'a',revisao:1}});await cmd(x,dm,{tipo:'acao',sessao:'s',acao:{type:'start'}});
 const before=(await dados(x,dm)).estado;x.revisar();const d=await dados(x,dm);assert.equal(d.catalogo.geracao,2);assert.equal(d.estado.contextos[0].desatualizado,true);assert.equal(d.estado.fichas[0].revisoes[0].meta.geracao_catalogo,1);
 const q=await request(x,dm,'consulta',{campanha:A,filtros:{busca:'Revisão fictícia atualizada'}});assert.equal(q.body.total,1);await x.reiniciar();dm=x.http.emitir(DM);const restored=(await dados(x,dm)).estado.sessoes[0];assert.deepEqual(restored.estado,before.sessoes[0].estado);await cmd(x,dm,{tipo:'acao',sessao:'s',acao:{type:'end'}});const g=(await dados(x,dm)).estado.geracao;assert.equal((await request(x,dm,'comando',{campanha:A,geracao:g,comando:{tipo:'acao',sessao:'s',acao:{type:'start'}}})).status,409);
}));
