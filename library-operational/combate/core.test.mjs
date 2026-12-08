import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {S} from '../../extractor-pinned/organizador-combate/src/schema.js';
import {E} from '../../extractor-pinned/organizador-combate/src/engine.js';
import {novaFicha,validarFicha,entidadesDisponiveis,escopos,registrarItemInventario,itensInventarioDisponiveis,registrarRecurso,registrarProgressaoVinculada,registrarConjuracao,removerConjuracao,removerRecurso} from '../personagens/core.mjs';
import {abrirBiblioteca} from '../livros/store.mjs';
import {criarOrganizador} from './core.mjs';
import {pacoteCombate} from './fixture.mjs';
const root=mkdtempSync(join(tmpdir(),'combate-livros-')),fixture=join(root,'fixture');
const run=spawnSync('python3',['extractor-pinned/contrato-livros/gerar_fixture.py',fixture],{encoding:'utf8'});assert.equal(run.status,0,run.stderr);
const raw=readFileSync(join(fixture,'pacote.json')),p=JSON.parse(raw),docs=new Map(p.fontes.map(f=>[f.id,readFileSync(join(fixture,f.id+'.bin'))])),db=abrirBiblioteca(join(root,'db'),{criar:true});db.registrar(pacoteCombate(raw,{conjuracao:true}),docs,0);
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
