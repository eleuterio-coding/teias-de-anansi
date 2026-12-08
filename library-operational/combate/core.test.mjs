import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {S} from '../../extractor-pinned/organizador-combate/src/schema.js';
import {E} from '../../extractor-pinned/organizador-combate/src/engine.js';
import {novaFicha,validarFicha,entidadesDisponiveis,escopos,registrarItemInventario,itensInventarioDisponiveis,registrarRecurso,registrarProgressaoVinculada,registrarConjuracao,removerConjuracao,removerRecurso,registrarTrilha,removerTrilha,registrarMarcador,removerMarcador,recuperarRecursoFicha} from '../personagens/core.mjs';
import {abrirBiblioteca} from '../livros/store.mjs';
import {criarOrganizador} from './core.mjs';
import {pacoteCombate} from './fixture.mjs';
const root=mkdtempSync(join(tmpdir(),'combate-livros-')),fixture=join(root,'fixture');
const run=spawnSync('python3',['extractor-pinned/contrato-livros/gerar_fixture.py',fixture],{encoding:'utf8'});assert.equal(run.status,0,run.stderr);
const raw=readFileSync(join(fixture,'pacote.json')),p=JSON.parse(raw),docs=new Map(p.fontes.map(f=>[f.id,readFileSync(join(fixture,f.id+'.bin'))])),db=abrirBiblioteca(join(root,'db'),{criar:true});db.registrar(pacoteCombate(raw,{conjuracao:true,trilhas:true}),docs,0);
const c=db.catalogoCriacao(),scope=escopos(c).find(x=>x.edicao==='2024'),api=criarOrganizador(S,E,validarFicha,entidadesDisponiveis,escopos);
const ref=m=>{const i=c.itens.find(x=>x.modulo===m&&x.edicao==='2024');return {id:i.id,revisao:i.revisao}};
const base=()=>({origem:'manual',nome:'Combatente fictício',papel:'Inimigo',criatura:null,tamanho:'Forma fictícia',deslocamento:'Informado',iniciativa:12,pv_total:20,pv_atual:13,atributos:'Texto manual',armas:[],equipamentos:[],habilidades:'Nota',condicoes:'Não aplicada',recursos:'Marcador'});
const state=()=>api.iniciar(c,scope);
test.after(()=>rmSync(root,{recursive:true,force:true}));
test('motor real recebe valores manuais e não calcula atributos',()=>{const p=base();p.armas=[{nome:'Arma',modalidade:'corpo_a_corpo',ataque:'+99',dano:'texto',alcance:'texto',referencia:ref('m10')}];const s=api.adicionar(state(),c,p),u=s.motor.combat.units[0];assert.equal(u.init,12);assert.equal(u.initiativeBonus,'');assert.equal(u.attributes.FOR.mod,'');assert.equal(u.weaponAttacks[0].kind,'');assert.equal(u.weaponAttacks[0].attack,'+99');assert.equal(api.resumo(s,c).combatentes[0].armas[0].modalidade,'corpo_a_corpo')});
test('criatura e equipamento vinculados por revisão, sem preenchimento automático',()=>{const s=api.adicionar(state(),c,{...base(),origem:'criatura',criatura:ref('m08'),equipamentos:[ref('m11')]});const u=api.resumo(s,c).combatentes[0];assert.equal(u.vinculo.nome,'Criatura fictícia');assert.equal(u.equipamentos[0].nome,'Equipamento fictício');assert.equal(u.pv_total,20)});
test('ficha valida e transfere atributos manuais, sem calcular PV',()=>{const f=novaFicha(scope,'Ficha fictícia');f.entidades=[ref('m06')];f.atributos=[{id:'a',nome:'Atributo fictício',valor:'99',origem:'informado'}];const s=api.adicionar(state(),c,{...base(),origem:'ficha',papel:'Jogador'},f);assert.equal(api.resumo(s,c).combatentes[0].atributos_ficha[0].valor,'99');assert.equal(s.motor.combat.units[0].max,20)});
test('ficha incompatível, anotação pendente e revisão obsoleta bloqueadas',()=>{const p={...base(),origem:'ficha',papel:'Jogador'},f=novaFicha(scope,'Ficha');f.regras_da_casa=[{id:'n',nome:'Nota',texto:'Teste',aplicada:false}];assert.throws(()=>api.adicionar(state(),c,p,f),/Regras da Casa/);const other=novaFicha(escopos(c).find(x=>x.edicao==='2014'),'Outra');assert.throws(()=>api.adicionar(state(),c,p,other),/escopo/);f.regras_da_casa=[];f.entidades=[{...ref('m06'),revisao:'0'.repeat(64)}];assert.throws(()=>api.adicionar(state(),c,p,f),/desatualizada/)});
test('referência de módulo errado, edição ou revisão errada rejeitada',()=>{assert.throws(()=>api.adicionar(state(),c,{...base(),origem:'criatura',criatura:ref('m10')}));const i=c.itens.find(x=>x.edicao==='2014');assert.throws(()=>api.adicionar(state(),c,{...base(),equipamentos:[{id:i.id,revisao:i.revisao}]}));assert.throws(()=>api.adicionar(state(),c,{...base(),origem:'criatura',criatura:{...ref('m08'),revisao:'0'.repeat(64)}}))});
test('motor organiza turnos, pausa, retoma, PV adjudicado e desfazer',()=>{let s=api.adicionar(state(),c,base());s=api.adicionar(s,c,{...base(),nome:'Outro',iniciativa:5});s=api.acao(s,c,{type:'start'});assert.equal(s.motor.combat.active,1);s=api.acao(s,c,{type:'next'});assert.equal(s.motor.combat.active,2);s=api.acao(s,c,{type:'pause'});assert.throws(()=>api.acao(s,c,{type:'next'}));s=api.acao(s,c,{type:'resume'});s=api.acao(s,c,{type:'pv_informado',id:2,valor:7});assert.equal(s.motor.combat.units[1].hp,7);s=api.acao(s,c,{type:'undo'});assert.equal(s.motor.combat.units[1].hp,13);s=api.acao(s,c,{type:'end'});assert.equal(s.motor.combat.round,0)});
test('desfazer inclusão mantém metadados sincronizados',()=>{let s=api.adicionar(state(),c,base());s=api.acao(s,c,{type:'undo'});assert.equal(api.resumo(s,c).combatentes.length,0);s=api.adicionar(s,c,{...base(),nome:'Novo'});assert.equal(api.resumo(s,c).combatentes[0].nome,'Novo')});
test('operações mecânicas e dados calculados rejeitados',()=>{const s=api.adicionar(state(),c,base());for(const type of ['damage','heal','initiative','edit','duplicate','defeat','restore','reset','importar','roll'])assert.throws(()=>api.acao(s,c,{type}),/bloqueada/);assert.throws(()=>api.adicionar(s,c,{...base(),calculado:true}));assert.throws(()=>api.acao(s,c,{type:'pv_informado',id:1,valor:21}));assert.throws(()=>api.adicionar(s,c,{...base(),iniciativa:''}));assert.throws(()=>api.adicionar(s,c,{...base(),pv_atual:21}));assert.throws(()=>api.adicionar(s,c,{...base(),pv_total:0}))});
test('outro sistema usa o mesmo controle manual sem herdar perfil mecânico',()=>{const other=escopos(c).find(x=>x.sistema==='sistema-ficticio');const s=api.adicionar(api.iniciar(c,other),c,base());assert.equal(s.escopo.sistema,'sistema-ficticio');assert.equal(s.motor.combat.units[0].attributes.DES.mod,'');assert.equal(api.resumo(s,c).bloquear_importacao,true)});

test('CA informada permanece metadado opcional, nunca defesa do motor',()=>{
 const old=api.adicionar(state(),c,base());assert.equal(Object.hasOwn(old.dados[0],'ca_informada'),false);
 const s=api.adicionar(state(),c,{...base(),ca_informada:17});assert.equal(api.resumo(s,c).combatentes[0].ca_informada,17);
 assert.equal(s.motor.combat.units[0].defense,old.motor.combat.units[0].defense);
 assert.equal(api.resumo(api.acao(s,c,{type:'start'}),c).combatentes[0].ca_informada,17);
 assert.equal(api.resumo(api.acao(s,c,{type:'undo'}),c).combatentes.length,0);
 for(const v of ['17',1.5,1000000,true])assert.throws(()=>api.adicionar(state(),c,{...base(),ca_informada:v}));
 assert.equal(api.resumo(s,c).bloquear_importacao,true);assert.equal(api.resumo(s,c).homologado,false);
});

test('inventário vinculado por revisão fica consultivo e fixado no combatente, sem alterar motor',()=>{
 const f=novaFicha(scope,'Ficha com inventário'),p={...base(),origem:'ficha',papel:'Jogador'};
 const r=ref('m11'),i={id:'equip-1',nome:'',quantidade:'3',referencia:r};
 assert.ok(itensInventarioDisponiveis(c,scope).some(v=>v.id===r.id));
 const n=registrarItemInventario(f,c,i),v=validarFicha(n,c).inventario[0];
 assert.equal(v.nome,'Equipamento fictício');assert.equal(v.fonte.revisao,r.revisao);assert.equal(v.fonte.modulo,'m11');
 assert.throws(()=>registrarItemInventario(n,c,{...i,id:'duplicado'}),/duplicado/);
 assert.throws(()=>registrarItemInventario(f,c,{...i,referencia:{...r,revisao:'0'.repeat(64)}}),/desatualizada/);
 assert.throws(()=>validarFicha({...n,inventario:[{...n.inventario[0],nome:'Adulterado'}]},c),/diverge/);
 const s=api.adicionar(state(),c,p,n),old=api.adicionar(state(),c,p,f);
 assert.deepEqual(s.motor,old.motor);assert.equal(api.resumo(s,c).combatentes[0].inventario_ficha[0].quantidade,3);
 assert.equal(Object.hasOwn(old.dados[0],'inventario_ficha'),false);
 const alterado=registrarItemInventario(n,c,{...i,quantidade:'5'});assert.equal(alterado.inventario[0].quantidade,5);assert.equal(api.resumo(s,c).combatentes[0].inventario_ficha[0].quantidade,3);
 assert.throws(()=>api.adicionar(state(),c,{...p,inventario_ficha:[]},n));
 assert.equal(api.resumo(api.acao(s,c,{type:'start'}),c).combatentes[0].inventario_ficha[0].quantidade,3);
});

test('recursos da ficha são snapshot consultivo, não alteram o motor nem a revisão fonte',()=>{
 const f=novaFicha(scope,'Ficha com recursos'),p={...base(),origem:'ficha',papel:'Jogador'},v={id:'rec-1',nome:'Contador fictício',atual:'0',maximo:'3'};
 const n=registrarRecurso(f,c,v),s=api.adicionar(state(),c,p,n),old=api.adicionar(state(),c,p,f);
 assert.deepEqual(s.motor,old.motor);assert.equal(Object.hasOwn(old.dados[0],'recursos_ficha'),false);
 assert.deepEqual(api.resumo(s,c).combatentes[0].recursos_ficha,n.recursos);
 const later=registrarRecurso(n,c,{...v,atual:'2'});assert.equal(later.recursos[0].atual,2);
 let a=api.acao(s,c,{type:'start'});a=api.acao(a,c,{type:'pv_informado',id:1,valor:7});
 assert.equal(api.resumo(a,c).combatentes[0].recursos_ficha[0].atual,0);
 assert.throws(()=>api.acao(a,c,{type:'consumir_recurso'}),/bloqueada/);
 assert.throws(()=>api.adicionar(state(),c,{...p,recursos_ficha:[]},n));
 assert.throws(()=>api.adicionar(state(),c,p,{...n,recursos:[{...n.recursos[0],atual:4}]}));
 assert.equal(api.resumo(api.acao(s,c,{type:'undo'}),c).combatentes.length,0);
 assert.equal(api.resumo(s,c).bloquear_importacao,true);
});

test('ajuste manual de recursos preserva origem, motor, PV e histórico independente',()=>{
 const f=registrarRecurso(registrarRecurso(novaFicha(scope,'Ficha'),c,{id:'r1',nome:'Contador A',atual:'2',maximo:'3'}),c,{id:'r2',nome:'Contador B',atual:'0',maximo:'1'});
 const p={...base(),origem:'ficha',papel:'Jogador'},inicial=api.adicionar(state(),c,p,f);
 const edit=(a,recurso,esperado,valor)=>api.acao(a,c,{type:'recurso_informado',id:1,recurso,esperado,valor});
 assert.throws(()=>edit(inicial,'r1',2,1),/Inicie/);
 let a=api.acao(inicial,c,{type:'start'});const motor=structuredClone(a.motor);
 a=edit(a,'r1',2,0);a=edit(a,'r2',0,1);assert.deepEqual(a.motor,motor);
 const atual=()=>api.resumo(a,c).combatentes[0];
 assert.deepEqual(atual().recursos_ficha,f.recursos);assert.deepEqual(atual().recursos_combate.map(r=>r.atual),[0,1]);
 assert.equal(atual().pode_desfazer_recurso,true);assert.equal(atual().ajustes_recursos.length,2);
 for(const v of [-1,4,1.5,'1',true])assert.throws(()=>edit(a,'r1',0,v));
 assert.throws(()=>edit(a,'r1',2,1),/desatualizado/);assert.throws(()=>edit(a,'r1',0,0),/sem alteração/);assert.throws(()=>edit(a,'ausente',0,1),/ausente/);
 assert.throws(()=>api.acao(a,c,{type:'recurso_informado',id:1,recurso:'r1',esperado:0,valor:1,maximo:10}));
 a=api.acao(a,c,{type:'pv_informado',id:1,valor:7});a=api.acao(a,c,{type:'undo'});assert.equal(atual().pv_atual,13);assert.deepEqual(atual().recursos_combate.map(r=>r.atual),[0,1]);
 a=api.acao(a,c,{type:'desfazer_recurso',id:1});assert.deepEqual(atual().recursos_combate.map(r=>r.atual),[0,0]);
 a=api.acao(a,c,{type:'desfazer_recurso',id:1});assert.deepEqual(atual().recursos_combate.map(r=>r.atual),[2,0]);assert.equal(atual().pode_desfazer_recurso,false);
 assert.deepEqual(atual().ajustes_recursos.map(e=>e.tipo),['ajuste','ajuste','desfazer','desfazer']);assert.throws(()=>api.acao(a,c,{type:'desfazer_recurso',id:1}),/Nenhum ajuste/);
 assert.equal(f.recursos[0].atual,2);assert.equal(api.resumo(a,c).bloquear_importacao,true);assert.equal(api.resumo(a,c).homologado,false);
 const manual=api.acao(api.adicionar(state(),c,base()),c,{type:'start'});assert.throws(()=>edit(manual,'r1',0,1),/sem recursos/);
});

test('conjuração consultiva exige progressão M17 e recurso existentes; remoção e escopo preservados',()=>{
 const f=registrarRecurso(novaFicha(scope,'Ficha'),c,{id:'r',nome:'Contador',atual:'2',maximo:'3'});
 const prog=(f,id,modulo)=>registrarProgressaoVinculada(f,c,{id,patamar:'Informado',notas:'Sem efeito',referencia:ref(modulo)});
 const n=prog(prog(f,'p','m17'),'talento','m06'),v={progressao_id:'p',recurso_id:'r'};
 const a=registrarConjuracao(n,c,v),r=validarFicha(a,c);
 assert.deepEqual(r.conjuracao,[{...v,origem:'informado',magia:'Magia fictícia',referencia:ref('m17')}]);assert.equal(Object.hasOwn(n,'conjuracao'),false);
 assert.throws(()=>registrarConjuracao(a,c,v),/duplicada/);assert.throws(()=>registrarConjuracao(n,c,{...v,progressao_id:'talento'}),/M17/);
 assert.throws(()=>registrarConjuracao(n,c,{...v,recurso_id:'ausente'}),/ausente/);
 assert.throws(()=>registrarConjuracao(n,c,{...v,custo:1}));
 assert.throws(()=>validarFicha({...a,conjuracao:[{...a.conjuracao[0],origem:'automatico'}]},c),/automática/);
 assert.throws(()=>validarFicha({...a,conjuracao:[{...a.conjuracao[0],magia:'Forjada'}]},c));
 assert.throws(()=>validarFicha({...a,progressao:[]},c),/M17/);assert.throws(()=>removerRecurso(a,c,'r'),/remova a associação/);
 assert.throws(()=>validarFicha({...a,progressao:a.progressao.map(p=>p.id==='p'?{...p,referencia:{...p.referencia,revisao:'0'.repeat(64)}}:p)},c),/desatualizada/);
 assert.deepEqual(removerConjuracao(a,c,v),n);
});
test('conjuração fixada na transferência usa o saldo local sem alterar motor nem origem',()=>{
 const f=registrarRecurso(novaFicha(scope,'Ficha'),c,{id:'r',nome:'Contador',atual:'2',maximo:'3'});
 const n=registrarProgressaoVinculada(f,c,{id:'p',patamar:'Informado',notas:'Sem efeito',referencia:ref('m17')});
 const a=registrarConjuracao(n,c,{progressao_id:'p',recurso_id:'r'}),p={...base(),origem:'ficha',papel:'Jogador'};
 const s=api.adicionar(state(),c,p,a),old=api.adicionar(state(),c,p,n);
 assert.deepEqual(s.motor,old.motor);assert.equal(Object.hasOwn(old.dados[0],'conjuracao_ficha'),false);
 const u=api.resumo(s,c).combatentes[0];assert.deepEqual(u.conjuracao_ficha,validarFicha(a,c).conjuracao);
 let b=api.acao(s,c,{type:'start'});b=api.acao(b,c,{type:'recurso_informado',id:1,recurso:'r',esperado:2,valor:0});
 const atual=api.resumo(b,c).combatentes[0];assert.deepEqual(atual.conjuracao_ficha,u.conjuracao_ficha);assert.equal(atual.recursos_combate[0].atual,0);assert.equal(a.recursos[0].atual,2);
 assert.throws(()=>api.acao(b,c,{type:'conjurar'}),/bloqueada/);assert.throws(()=>api.adicionar(state(),c,{...p,conjuracao_ficha:[]},a));
});

test('multiclasse informada soma níveis e associa referências e contadores sem efeitos',()=>{
 const f=registrarRecurso(novaFicha(scope,'Ficha'),c,{id:'r',nome:'Contador',atual:'2',maximo:'3'});
 const refs=nome=>{const i=c.itens.find(x=>x.nome===nome&&x.edicao==='2024');return {id:i.id,revisao:i.revisao}};
 const prog=(f,id,referencia)=>registrarProgressaoVinculada(f,c,{id,patamar:'Informado',notas:'Sem efeito',referencia});
 const n=prog(prog(prog(prog(f,'a',refs('Classe fictícia A')),'b',refs('Classe fictícia B')),'s',ref('m03')),'t',ref('m06'));
 const v={classe_id:'a',nivel:'3',subclasse_id:'s',talentos_ids:['t'],recursos_ids:['r']};
 let a=registrarTrilha(n,c,v);a=registrarTrilha(a,c,{classe_id:'b',nivel:'2',subclasse_id:null,talentos_ids:[],recursos_ids:['r']});
 const r=validarFicha(a,c);assert.equal(r.total_niveis_informados,5);assert.equal(r.trilhas[0].classe.nome,'Classe fictícia A');assert.equal(r.trilhas[0].subclasse.nome,'Subclasse fictícia');assert.equal(r.trilhas[0].talentos[0].referencia.id,ref('m06').id);assert.equal(r.trilhas[1].recursos_ids[0],'r');assert.equal(Object.hasOwn(n,'trilhas'),false);
 assert.equal(validarFicha(registrarTrilha(a,c,{...v,nivel:'4'}),c).total_niveis_informados,6);
 for(const bad of [{nivel:'0'},{nivel:'1.2'},{nivel:'10000'},{nivel:2},{classe_id:'s'},{subclasse_id:'t'},{talentos_ids:['s']},{recursos_ids:['ausente']},{talentos_ids:['t','t']},{recursos_ids:['r','r']},{efeito:true}])assert.throws(()=>registrarTrilha(a,c,{...v,...bad}));
 assert.throws(()=>registrarTrilha(a,c,{...v,classe_id:'b'}),/Subclasse duplicada/);
 const dup=prog(a,'a2',refs('Classe fictícia A'));assert.throws(()=>registrarTrilha(dup,c,{...v,classe_id:'a2',subclasse_id:null}),/Classe duplicada/);
 assert.throws(()=>validarFicha({...a,progressao:a.progressao.filter(p=>p.id!=='t')},c),/M06/);assert.throws(()=>removerRecurso(a,c,'r'),/remova o vínculo/);
 assert.throws(()=>validarFicha({...a,trilhas:[{...a.trilhas[0],origem:'automatico'}]},c),/automática/);
 assert.throws(()=>validarFicha({...a,trilhas:[{...a.trilhas[0],classe:{nome:'Forjada'}}]},c));
 assert.deepEqual(removerTrilha(removerTrilha(a,c,'a'),c,'b'),n);
 const p={...base(),origem:'ficha',papel:'Jogador'},s=api.adicionar(state(),c,p,a),old=api.adicionar(state(),c,p,n);
 assert.deepEqual(s.motor,old.motor);assert.equal(Object.hasOwn(old.dados[0],'trilhas_ficha'),false);
 const u=api.resumo(s,c).combatentes[0];assert.deepEqual(u.trilhas_ficha,r.trilhas);
 let b=api.acao(s,c,{type:'start'});b=api.acao(b,c,{type:'recurso_informado',id:1,recurso:'r',esperado:2,valor:0});assert.deepEqual(api.resumo(b,c).combatentes[0].trilhas_ficha,r.trilhas);assert.equal(api.resumo(b,c).combatentes[0].recursos_combate[0].atual,0);assert.equal(a.recursos[0].atual,2);
 assert.throws(()=>api.adicionar(state(),c,{...p,trilhas_ficha:[]},a));assert.throws(()=>api.acao(b,c,{type:'subir_nivel'}),/bloqueada/);
});

test('condições e efeitos adjudicados preservam ficha fonte, motor e histórico',()=>{
 const f=novaFicha(scope,'Ficha'),m={id:'m1',nome:'Condição fictícia',tipo:'condicao',descricao:'Anotação de mesa'},n=registrarMarcador(f,c,m);
 assert.deepEqual(removerMarcador(n,c,'m1'),f); assert.equal(validarFicha(n,c).marcadores[0].origem,'informado');
 for(const bad of [{tipo:'automatico'},{descricao:''},{bonus:2},{origem:'automatico'}])assert.throws(()=>registrarMarcador(f,c,{...m,...bad}));
 assert.throws(()=>validarFicha({...n,marcadores:[n.marcadores[0],n.marcadores[0]]},c));
 const p={...base(),origem:'ficha',papel:'Jogador'},s=api.adicionar(state(),c,p,n),old=api.adicionar(state(),c,p,f);assert.deepEqual(s.motor,old.motor);
 const ac={type:'marcador_informado',id:1,marcador:{id:'m2',nome:'Efeito fictício',tipo:'efeito',descricao:'Sem cálculo'}};
 assert.throws(()=>api.acao(s,c,ac),/Inicie/);let b=api.acao(s,c,{type:'start'});const motor=structuredClone(b.motor);
 b=api.acao(b,c,ac);assert.throws(()=>api.acao(b,c,ac),/duplicado/);assert.throws(()=>api.acao(b,c,{...ac,marcador:{...ac.marcador,id:'m3',dano:2}}));
 b=api.acao(b,c,{type:'retirar_marcador',id:1,marcador_id:'m1'});const u=api.resumo(b,c).combatentes[0];
 assert.deepEqual(b.motor,motor);assert.deepEqual(u.marcadores_ficha,n.marcadores);assert.deepEqual(u.marcadores_combate.map(v=>v.id),['m2']);assert.equal(u.ajustes_marcadores.length,2);
 assert.throws(()=>api.acao(b,c,{type:'retirar_marcador',id:1,marcador_id:'m1'}),/ausente/);assert.throws(()=>api.acao(b,c,{type:'aplicar_efeito'}),/bloqueada/);
});
test('recuperação positiva manual limitada à capacidade e reversível na sessão',()=>{
 const f=registrarRecurso(novaFicha(scope,'Ficha'),c,{id:'r',nome:'Contador',atual:'1',maximo:'3'});
 const v={id:'r',esperado:1,quantidade:'1'};const n=recuperarRecursoFicha(f,c,v);assert.equal(n.recursos[0].atual,2);assert.equal(f.recursos[0].atual,1);
 for(const bad of [{quantidade:'0'},{quantidade:'3'},{esperado:0},{quantidade:'1.5'},{automatica:true}])assert.throws(()=>recuperarRecursoFicha(f,c,{...v,...bad}));
 const p={...base(),origem:'ficha',papel:'Jogador'},s=api.adicionar(state(),c,p,n);
 let b=api.acao(api.acao(s,c,{type:'start'}),c,{type:'end'});const motor=structuredClone(b.motor);
 const ac={type:'recuperar_recurso_informado',id:1,recurso:'r',esperado:2,quantidade:1,motivo:'Decisão de mesa'};
 for(const bad of [{quantidade:0},{quantidade:2},{esperado:1},{motivo:''},{descanso:true}])assert.throws(()=>api.acao(b,c,{...ac,...bad}));
 b=api.acao(b,c,ac);const u=api.resumo(b,c).combatentes[0];assert.equal(u.recursos_combate[0].atual,3);assert.equal(u.ajustes_recursos[0].motivo,'Decisão de mesa');assert.equal(u.recursos_ficha[0].atual,2);assert.deepEqual(b.motor,motor);
 b=api.acao(b,c,{type:'desfazer_recurso',id:1});assert.equal(api.resumo(b,c).combatentes[0].recursos_combate[0].atual,2);assert.deepEqual(b.motor,motor);
});
