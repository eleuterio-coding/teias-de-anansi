import test from 'node:test';
import assert from 'node:assert/strict';
import {ambiente,A,B,DM,PA,PB,PC,dados,cmd,request,preparar,manual} from './harness.mjs';
const stage=process.env.REMOTO_STAGE;
async function use(fn,conjuracao=false,trilhas=false){const x=await ambiente(stage,{conjuracao,trilhas});try{await fn(x)}finally{await x.fechar()}}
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

test('HTTP: histórico integral de catálogo e fichas, autorização e auditoria por campanha',()=>use(async x=>{
 const dm=await preparar(x),pa=x.http.emitir(PA),pc=x.http.emitir(PC);
 const hist=async(cookie,tipo,campanha=A,offset=0,limite=10)=>request(x,cookie,'historico',{campanha,filtro:{tipo,offset,limite}});
 await cmd(x,pa,ficha(x,'a','Ficha A'));await cmd(x,pa,ficha(x,'a','Ficha A revisada',1));await cmd(x,pc,ficha(x,'c','Ficha C'));
 await cmd(x,dm,{tipo:'sessao',id:'historica',contexto:'contexto-a'});await cmd(x,dm,{tipo:'incluir',sessao:'historica',combatente:manual(),ficha_ref:null});
 x.revisar();
 const cat=await hist(pa,'catalogo');assert.equal(cat.status,200);assert.equal(cat.body.total,8);assert.equal(cat.body.itens.filter(i=>i.dados.ativa===false).length,1);
 const fa=await hist(pa,'fichas');assert.deepEqual(fa.body.itens.map(i=>i.dados.ficha.nome),['Ficha A','Ficha A revisada']);assert.equal((await hist(pa,'fichas',A,1,1)).body.itens.length,1);
 assert.equal((await hist(pc,'fichas')).body.total,1);assert.equal((await hist(pa,'fichas',B)).status,403);assert.equal((await hist(pa,'operacoes')).status,403);assert.equal((await hist(pa,'combate')).status,403);assert.equal((await hist(pa,'regras')).status,403);
 const ops=await hist(dm,'operacoes');assert.equal(ops.status,200);assert.equal(ops.body.total,6);assert.ok(ops.body.auditoria.every(e=>e.campanha===A));assert.equal(ops.body.auditoria.length,6);
 const b=await hist(dm,'combate');assert.equal(b.body.total,2);assert.equal(b.body.itens[0].dados.estado.motor.combat.units.length,0);assert.equal(b.body.itens[1].dados.estado.motor.combat.units.length,1);
}));

test('HTTP: histórico apresenta revisão do alvo por pacote, sem promover pendências',()=>use(async x=>{
 const dm=await preparar(x),pa=x.http.emitir(PA);x.revisar();
 const r=await request(x,pa,'historico',{campanha:A,filtro:{tipo:'catalogo',offset:0,limite:10}});assert.equal(r.status,200);
 const rel=r.body.itens.map(i=>i.dados).find(i=>i.item.identidade.nome==='Vínculo fictício');
 assert.ok(rel);const ev=rel.evidencia_relacoes;assert.equal(ev.homologado,false);assert.equal(ev.bloquear_importacao,true);
 assert.equal(ev.observacoes.length,2);assert.equal(ev.observacoes[0].relacoes[0].comparacao,'revisao_diferente');assert.equal(ev.observacoes[1].relacoes[0].comparacao,'mesma_revisao');
 assert.equal(ev.observacoes[0].relacoes[1].comparacao,'pendente_documental');assert.equal(ev.observacoes[0].relacoes[1].revisao_alvo_ativa,null);
 assert.equal((await request(x,pa,'historico',{campanha:B,filtro:{tipo:'catalogo',offset:0,limite:10}})).status,403);
}));

test('HTTP: recursos adulterados são rejeitados e revisão válida permanece privada e recuperável',()=>use(async x=>{
 await preparar(x);const pa=x.http.emitir(PA),pc=x.http.emitir(PC),c=ficha(x,'rec','Ficha recursos');
 const r={id:'contador',nome:'Contador fictício',atual:0,maximo:3,origem:'informado'};
 c.ficha.recursos=[r];await cmd(x,pa,c);
 const before=await dados(x,pa);
 for(const bad of [{atual:4},{origem:'automatico'},{efeito:true}]){
  const invalid={...c,revisao_esperada:1,ficha:{...c.ficha,recursos:[{...r,...bad}]}};
  const response=await request(x,pa,'comando',{campanha:A,geracao:before.estado.geracao,comando:invalid});assert.ok(response.status>=400&&response.status<500,JSON.stringify(response));
 }
 assert.deepEqual((await dados(x,pa)).estado,before.estado);assert.equal((await dados(x,pc)).estado.fichas.length,0);
 await x.reiniciar();const after=await dados(x,x.http.emitir(PA));assert.deepEqual(after.estado.fichas[0].revisoes[0].ficha.recursos,[r]);
}));

test('HTTP: recursos copiados de revisão vigente sobrevivem a nova revisão e reinício, sem permitir adulteração ou acesso de jogador',()=>use(async x=>{
 let dm=await preparar(x),pa=x.http.emitir(PA);const c=ficha(x,'rec-combate','Ficha recursos combate'),recurso={id:'r1',nome:'Contador fictício',atual:1,maximo:3,origem:'informado'};
 c.ficha.recursos=[recurso];await cmd(x,pa,c);
 await cmd(x,dm,{tipo:'sessao',id:'s-rec',contexto:'contexto-a'});
 const incluir={tipo:'incluir',sessao:'s-rec',combatente:{...manual(),origem:'ficha',papel:'Jogador'},ficha_ref:{id:c.id,revisao:1}};
 const g=(await dados(x,dm)).estado.geracao;
 const bad=await request(x,dm,'comando',{campanha:A,geracao:g,comando:{...incluir,combatente:{...incluir.combatente,recursos_ficha:[{...recurso,atual:3}]}}});
 assert.ok(bad.status>=400&&bad.status<500);assert.equal((await dados(x,dm)).estado.geracao,g);
 await cmd(x,dm,incluir);
 await cmd(x,pa,{...c,revisao_esperada:1,ficha:{...c.ficha,recursos:[{...recurso,atual:2}]}});
 const d=await dados(x,dm),s=d.estado.sessoes[0];assert.deepEqual(s.resumo.combatentes[0].recursos_ficha,[recurso]);assert.equal(s.transferencias[0].revisao,1);
 const stale=await request(x,dm,'comando',{campanha:A,geracao:d.estado.geracao,comando:incluir});assert.ok(stale.status>=400&&stale.status<500);assert.equal((await dados(x,dm)).estado.geracao,d.estado.geracao);
 assert.equal((await dados(x,pa)).estado.sessoes.length,0);
 await cmd(x,dm,{tipo:'acao',sessao:'s-rec',acao:{type:'start'}});
 await x.reiniciar();dm=x.http.emitir(DM);const after=(await dados(x,dm)).estado.sessoes[0];assert.deepEqual(after.resumo.combatentes[0].recursos_ficha,[recurso]);assert.equal(after.transferencias[0].revisao,1);
}));

test('HTTP: Mestre registra saldo, recuperação e desfazer sem alterar ficha fonte ou autorizar jogador',()=>use(async x=>{
 let dm=await preparar(x),pa=x.http.emitir(PA);const c=ficha(x,'f-saldo','Ficha saldo'),recurso={id:'r1',nome:'Contador fictício',atual:2,maximo:3,origem:'informado'};
 c.ficha.recursos=[recurso];await cmd(x,pa,c);await cmd(x,dm,{tipo:'sessao',id:'s-saldo',contexto:'contexto-a'});
 await cmd(x,dm,{tipo:'incluir',sessao:'s-saldo',combatente:{...manual(),origem:'ficha',papel:'Jogador'},ficha_ref:{id:c.id,revisao:1}});
 await cmd(x,dm,{tipo:'acao',sessao:'s-saldo',acao:{type:'start'}});
 const action={tipo:'acao',sessao:'s-saldo',acao:{type:'recurso_informado',id:1,recurso:'r1',esperado:2,valor:0}};
 const d=await dados(x,dm),g=d.estado.geracao;
 assert.equal((await request(x,pa,'comando',{campanha:A,geracao:g,comando:action})).status,403);
 for(const bad of [{valor:4},{esperado:0},{recurso:'outro'},{maximo:4}]){const r=await request(x,dm,'comando',{campanha:A,geracao:g,comando:{...action,acao:{...action.acao,...bad}}});assert.ok(r.status>=400&&r.status<500)}
 assert.equal((await dados(x,dm)).estado.geracao,g);await cmd(x,dm,action);
 const u=(await dados(x,dm)).estado.sessoes[0].resumo.combatentes[0];assert.equal(u.recursos_combate[0].atual,0);assert.deepEqual(u.recursos_ficha,[recurso]);assert.equal(u.ajustes_recursos.length,1);
 assert.deepEqual((await dados(x,pa)).estado.fichas[0].revisoes[0].ficha.recursos,[recurso]);
 await x.reiniciar();dm=x.http.emitir(DM);const restored=(await dados(x,dm)).estado.sessoes[0].resumo.combatentes[0];assert.deepEqual(restored,u);
 await cmd(x,dm,{tipo:'acao',sessao:'s-saldo',acao:{type:'desfazer_recurso',id:1}});
 const undone=(await dados(x,dm)).estado.sessoes[0].resumo.combatentes[0];assert.equal(undone.recursos_combate[0].atual,2);assert.equal(undone.ajustes_recursos.length,2);assert.equal(undone.pode_desfazer_recurso,false);
 await x.reiniciar();dm=x.http.emitir(DM);assert.deepEqual((await dados(x,dm)).estado.sessoes[0].resumo.combatentes[0],undone);
}));

test('HTTP: associação de conjuração fixada na revisão, saldo local e autorização após reinício',()=>use(async x=>{
 let dm=await preparar(x),pa=x.http.emitir(PA),pc=x.http.emitir(PC);const c=ficha(x,'f-magia','Ficha magia');
 c.ficha.progressao=[{id:'p',nome:'Magia fictícia',patamar:'Informado',notas:'Sem efeito',origem:'informado',referencia:x.ref('m17')}];
 c.ficha.recursos=[{id:'r',nome:'Contador fictício',atual:2,maximo:3,origem:'informado'}];
 c.ficha.conjuracao=[{progressao_id:'p',recurso_id:'r',origem:'informado'}];await cmd(x,pa,c);
 const d=await dados(x,pa);for(const bad of [{recurso_id:'outro'},{progressao_id:'outro'},{custo:1},{origem:'automatico'}]){
  const invalid={...c,revisao_esperada:1,ficha:{...c.ficha,conjuracao:[{...c.ficha.conjuracao[0],...bad}]}};
  const res=await request(x,pa,'comando',{campanha:A,geracao:d.estado.geracao,comando:invalid});assert.ok(res.status>=400&&res.status<500);
 }
 assert.deepEqual((await dados(x,pa)).estado,d.estado);assert.equal((await dados(x,pc)).estado.fichas.length,0);
 await cmd(x,dm,{tipo:'sessao',id:'s-magia',contexto:'contexto-a'});
 await cmd(x,dm,{tipo:'incluir',sessao:'s-magia',combatente:{...manual(),origem:'ficha',papel:'Jogador'},ficha_ref:{id:c.id,revisao:1}});
 await cmd(x,dm,{tipo:'acao',sessao:'s-magia',acao:{type:'start'}});
 await cmd(x,dm,{tipo:'acao',sessao:'s-magia',acao:{type:'recurso_informado',id:1,recurso:'r',esperado:2,valor:1}});
 const u=(await dados(x,dm)).estado.sessoes[0].resumo.combatentes[0];assert.equal(u.conjuracao_ficha[0].magia,'Magia fictícia');assert.equal(u.recursos_combate[0].atual,1);
 await cmd(x,pa,{...c,revisao_esperada:1,ficha:{...c.ficha,conjuracao:[]}});
 assert.equal((await dados(x,pa)).estado.sessoes.length,0);
 await x.reiniciar();dm=x.http.emitir(DM);assert.deepEqual((await dados(x,dm)).estado.sessoes[0].resumo.combatentes[0],u);
},true));

test('HTTP: trilhas de multiclasse privadas fixam revisão e rejeitam adulteração',()=>use(async x=>{
 let dm=await preparar(x),pa=x.http.emitir(PA),pc=x.http.emitir(PC);const c=ficha(x,'f-trilha','Ficha trilha');
 const cat=x.biblioteca.catalogoCriacao(),refs=nome=>{const i=cat.itens.find(v=>v.nome===nome&&v.edicao==='2024');return {id:i.id,revisao:i.revisao}};
 const p=(id,nome,referencia)=>({id,nome,patamar:'Informado',notas:'Sem efeito',origem:'informado',referencia});
 c.ficha.progressao=[p('a','Classe fictícia A',refs('Classe fictícia A')),p('b','Classe fictícia B',refs('Classe fictícia B')),p('s','Subclasse fictícia',x.ref('m03'))];
 c.ficha.recursos=[{id:'r',nome:'Contador fictício',atual:2,maximo:3,origem:'informado'}];
 c.ficha.trilhas=[{classe_id:'a',nivel:3,subclasse_id:'s',talentos_ids:[],recursos_ids:['r'],origem:'informado'},{classe_id:'b',nivel:2,subclasse_id:null,talentos_ids:[],recursos_ids:['r'],origem:'informado'}];await cmd(x,pa,c);
 const d=await dados(x,pa);for(const bad of [{nivel:0},{classe_id:'s'},{recursos_ids:['ausente']},{origem:'automatico'},{bonus:1}]){
  const invalid={...c,revisao_esperada:1,ficha:{...c.ficha,trilhas:[{...c.ficha.trilhas[0],...bad},c.ficha.trilhas[1]]}};
  const res=await request(x,pa,'comando',{campanha:A,geracao:d.estado.geracao,comando:invalid});assert.ok(res.status>=400&&res.status<500);
 }
 assert.deepEqual((await dados(x,pa)).estado,d.estado);assert.equal((await dados(x,pc)).estado.fichas.length,0);
 await cmd(x,dm,{tipo:'sessao',id:'s-trilha',contexto:'contexto-a'});
 await cmd(x,dm,{tipo:'incluir',sessao:'s-trilha',combatente:{...manual(),origem:'ficha',papel:'Jogador'},ficha_ref:{id:c.id,revisao:1}});
 await cmd(x,dm,{tipo:'acao',sessao:'s-trilha',acao:{type:'start'}});
 await cmd(x,dm,{tipo:'acao',sessao:'s-trilha',acao:{type:'recurso_informado',id:1,recurso:'r',esperado:2,valor:1}});
 const u=(await dados(x,dm)).estado.sessoes[0].resumo.combatentes[0];assert.equal(u.trilhas_ficha.reduce((s,t)=>s+t.nivel,0),5);assert.equal(u.recursos_combate[0].atual,1);
 await cmd(x,pa,{...c,revisao_esperada:1,ficha:{...c.ficha,trilhas:[{...c.ficha.trilhas[0],nivel:4},c.ficha.trilhas[1]]}});
 assert.equal((await dados(x,pa)).estado.sessoes.length,0);
 await x.reiniciar();dm=x.http.emitir(DM);assert.deepEqual((await dados(x,dm)).estado.sessoes[0].resumo.combatentes[0],u);
},false,true));

test('HTTP: marcadores e recuperação manual persistem sem alteração retroativa ou autorização de jogador',()=>use(async x=>{
 let dm=await preparar(x),pa=x.http.emitir(PA),pc=x.http.emitir(PC);const c=ficha(x,'f-marc','Ficha marcadores');
 c.ficha.marcadores=[{id:'m1',nome:'Condição fictícia',tipo:'condicao',descricao:'Nota de mesa',origem:'informado'}];c.ficha.recursos=[{id:'r',nome:'Contador',atual:1,maximo:4,origem:'informado'}];await cmd(x,pa,c);
 const d=await dados(x,pa);const bad=await request(x,pa,'comando',{campanha:A,geracao:d.estado.geracao,comando:{...c,revisao_esperada:1,ficha:{...c.ficha,marcadores:[{...c.ficha.marcadores[0],bonus:2}]}}});assert.ok(bad.status>=400&&bad.status<500);assert.equal((await dados(x,pc)).estado.fichas.length,0);
 await cmd(x,dm,{tipo:'sessao',id:'s-marc',contexto:'contexto-a'});await cmd(x,dm,{tipo:'incluir',sessao:'s-marc',combatente:{...manual(),origem:'ficha',papel:'Jogador'},ficha_ref:{id:c.id,revisao:1}});
 await cmd(x,dm,{tipo:'acao',sessao:'s-marc',acao:{type:'start'}});
 const ac={tipo:'acao',sessao:'s-marc',acao:{type:'marcador_informado',id:1,marcador:{id:'m2',nome:'Efeito fictício',tipo:'efeito',descricao:'Anotado'}}};const g=(await dados(x,dm)).estado.geracao;assert.equal((await request(x,pa,'comando',{campanha:A,geracao:g,comando:ac})).status,403);
 await cmd(x,dm,ac);await cmd(x,dm,{tipo:'acao',sessao:'s-marc',acao:{type:'retirar_marcador',id:1,marcador_id:'m1'}});await cmd(x,dm,{tipo:'acao',sessao:'s-marc',acao:{type:'end'}});
 await cmd(x,dm,{tipo:'acao',sessao:'s-marc',acao:{type:'recuperar_recurso_informado',id:1,recurso:'r',esperado:1,quantidade:2,motivo:'Decisão manual'}});
 const u=(await dados(x,dm)).estado.sessoes[0].resumo.combatentes[0];assert.equal(u.recursos_combate[0].atual,3);assert.deepEqual(u.marcadores_combate.map(v=>v.id),['m2']);assert.deepEqual(u.marcadores_ficha,c.ficha.marcadores);
 assert.deepEqual((await dados(x,pa)).estado.fichas[0].revisoes[0].ficha,c.ficha);await x.reiniciar();dm=x.http.emitir(DM);assert.deepEqual((await dados(x,dm)).estado.sessoes[0].resumo.combatentes[0],u);
}));

test('HTTP SQLite: prévia, confirmação e conflito pós-combate são persistidos atomicamente',()=>use(async x=>{
 let dm=await preparar(x),pa=x.http.emitir(PA);const c=ficha(x,'recon','Ficha reconciliação');
 c.ficha.recursos=[{id:'r1',nome:'Contador',atual:1,maximo:4,origem:'informado'}];await cmd(x,pa,c);
 await cmd(x,dm,{tipo:'sessao',id:'s-recon',contexto:'contexto-a'});await cmd(x,dm,{tipo:'incluir',sessao:'s-recon',combatente:{...manual(),origem:'ficha',papel:'Jogador'},ficha_ref:{id:c.id,revisao:1}});
 const act=acao=>cmd(x,dm,{tipo:'acao',sessao:'s-recon',acao});await act({type:'start'});await act({type:'end'});
 const first=(await dados(x,dm)).estado,old=first.sessoes[0].previas_reconciliacao[0],command={tipo:'reconciliar',sessao:'s-recon',combatente:1,revisao_esperada:1,geracao_previa:old.geracao,confirmado:true};
 await act({type:'recuperar_recurso_informado',id:1,recurso:'r1',esperado:1,quantidade:2,motivo:'Manual'});
 const d=(await dados(x,dm)).estado,g=d.geracao;
 assert.equal((await request(x,dm,'comando',{campanha:A,geracao:g,comando:command})).status,409);
 const fresh={...command,geracao_previa:g};
 assert.equal((await request(x,pa,'comando',{campanha:A,geracao:g,comando:fresh})).status,403);
 assert.equal((await request(x,dm,'comando',{campanha:A,geracao:g,comando:{...fresh,confirmado:false}})).status,400);
 assert.deepEqual((await dados(x,dm)).estado,d);await cmd(x,dm,fresh);
 const after=(await dados(x,dm)).estado;assert.equal(after.fichas[0].revisoes[1].ficha.recursos[0].atual,3);
 assert.equal((await dados(x,pa)).estado.sessoes.length,0);
 await x.reiniciar();dm=x.http.emitir(DM);assert.deepEqual((await dados(x,dm)).estado,after);
 const history=await request(x,dm,'historico',{campanha:A,filtro:{tipo:'operacoes',offset:0,limite:10}});assert.ok(history.body.auditoria.some(a=>a.operacao==='operacao.reconciliar'));
}));
