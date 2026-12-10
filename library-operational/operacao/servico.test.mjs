import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {S} from '../../extractor-pinned/organizador-combate/src/schema.js';
import {E} from '../../extractor-pinned/organizador-combate/src/engine.js';
import {canonico,revisao} from '../../contrato-livros/validar.mjs';
import {abrirBiblioteca} from '../livros/store.mjs';
import {pacoteCombate} from '../combate/fixture.mjs';
import {novaFicha,escopos} from '../personagens/core.mjs';
import {abrirOperacao} from './servico.mjs';
const root=mkdtempSync(join(tmpdir(),'operacao-')),fixture=join(root,'fixture');
const run=spawnSync('python3',['extractor-pinned/contrato-livros/gerar_fixture.py',fixture],{encoding:'utf8'});assert.equal(run.status,0,run.stderr);
const raw=readFileSync(join(fixture,'pacote.json')),p=JSON.parse(raw),docs=new Map(p.fontes.map(f=>[f.id,readFileSync(join(fixture,f.id+'.bin'))]));
const bytes=pacoteCombate(raw),pkg=JSON.parse(bytes),A='teste-campanha-a',B='teste-campanha-b';let seq=0;
function env(){const dir=join(root,'db-'+(++seq)),path=join(root,'op-'+seq),biblioteca=abrirBiblioteca(dir,{criar:true});biblioteca.registrar(bytes,docs,0);const c=biblioteca.catalogoCriacao(),e=escopos(c).find(x=>x.edicao==='2024');const op=abrirOperacao(path,{biblioteca,S,E,criar:true}),dm=op.sessaoFixture('teste-mestre'),pa=op.sessaoFixture('teste-jogador-a'),pb=op.sessaoFixture('teste-jogador-b');return {path,biblioteca,c,e,op,dm,pa,pb}}
const send=(x,cmd,token=x.dm,camp=A)=>x.op.executar(token,camp,x.op.consultarEstado(token,camp).geracao,cmd);
const state=(x,token=x.dm,camp=A)=>x.op.consultarEstado(token,camp);
const context=(x,id='ctx',camp=A)=>send(x,{tipo:'contexto',id,escopo:x.e},x.dm,camp);
const ref=(c,m)=>{const i=c.itens.find(x=>x.modulo===m&&x.edicao==='2024');return {id:i.id,revisao:i.revisao}};
const ficha=x=>{const f=novaFicha(x.e,'Ficha fictícia');f.entidades=[ref(x.c,'m06')];return f};
const save=(x,f=ficha(x),rev=0,ctx='ctx')=>send(x,{tipo:'ficha',id:'ficha',contexto:ctx,revisao_esperada:rev,ficha:f},x.pa);
const base=()=>({origem:'manual',nome:'Combatente fictício',papel:'Inimigo',criatura:null,tamanho:'',deslocamento:'',iniciativa:12,pv_total:20,pv_atual:13,atributos:'',armas:[],equipamentos:[],habilidades:'',condicoes:'',recursos:''});
const session=x=>send(x,{tipo:'sessao',id:'combate',contexto:'ctx'});
const include=(x,fr=null)=>send(x,{tipo:'incluir',sessao:'combate',combatente:fr?{...base(),origem:'ficha',papel:'Jogador'}:base(),ficha_ref:fr});
const act=(x,type)=>send(x,{tipo:'acao',sessao:'combate',acao:{type}});
function rule(x){send(x,{tipo:'regra',contexto:'ctx',acao:{tipo:'cadastrar',geracao:0,id:'regra',escopo:{campanha:A,...x.e},dados:{titulo:'Regra fictícia',texto:'Sem efeito',prioridade:1,alvo:'teste',referencia:ref(x.c,'m06'),origem:'fixture_sintetica',aplicada:false}}});send(x,{tipo:'regra',contexto:'ctx',acao:{tipo:'ativar',geracao:1,id:'regra',revisao:1}})}
function revise(x){const q=structuredClone(pkg),i=q.itens.find(i=>i.identidade.id===ref(x.c,'m06').id);i.identidade.nome='Revisão fictícia';i.identidade.revisao_sha256=revisao(i);x.biblioteca.registrar(canonico(q),docs,1)}
test.after(()=>rmSync(root,{recursive:true,force:true}));
test('catálogo único e acesso por vínculo, não por papel fornecido',()=>{const x=env();assert.equal(x.op.consultarCatalogo(x.pa,A).total,7);assert.throws(()=>x.op.consultarCatalogo(x.pb,A),/Vínculo/);assert.throws(()=>x.op.consultarEstado('dm',A),/Sessão/);assert.throws(()=>x.op.sessaoFixture('real'));assert.throws(()=>x.op.consultarCatalogo(x.pa,A,{camada:'regras_da_casa'}));assert.throws(()=>send(x,{tipo:'contexto',id:'ctx',escopo:x.e},x.pa),/Vínculo/)});
test('fluxo persistente: contexto, regra, ficha, sessão e transferência por revisão',()=>{const x=env();context(x);rule(x);save(x);session(x);include(x,{id:'ficha',revisao:1});act(x,'start');const before=state(x),b=before.sessoes[0];assert.equal(b.regras.regras.length,1);assert.equal(b.regras.aplicacao_bloqueada,true);assert.equal(b.transferencias[0].revisao,1);assert.equal(b.resumo.combatentes[0].pv_atual,13);const reopen=abrirOperacao(x.path,{biblioteca:x.biblioteca,S,E});assert.throws(()=>reopen.consultarEstado(x.dm,A),/Sessão/);assert.deepEqual(reopen.consultarEstado(reopen.sessaoFixture('teste-mestre'),A),before)});
test('isolamento entre campanhas, fichas privadas e sessões administrativas',()=>{const x=env();context(x);context(x,'ctx',B);save(x);session(x);assert.equal(state(x,x.pb,B).fichas.length,0);assert.equal(state(x,x.pa).sessoes.length,0);assert.throws(()=>send(x,{tipo:'sessao',id:'x',contexto:'ctx'},x.pa),/Vínculo/);assert.equal(state(x,x.pa).fichas.length,1);assert.equal(state(x,x.pb,B).contextos.length,1)});
test('revogação persistida invalida sessão já emitida',()=>{const x=env();context(x);save(x);send(x,{tipo:'revogar',uid:'teste-jogador-a'});assert.throws(()=>state(x,x.pa),/Vínculo/);assert.throws(()=>x.op.executar(x.pa,A,3,{tipo:'ficha'}),/Vínculo/);session(x);assert.throws(()=>include(x,{id:'ficha',revisao:1}),/Vínculo/);const op=abrirOperacao(x.path,{biblioteca:x.biblioteca,S,E});assert.throws(()=>op.consultarCatalogo(op.sessaoFixture('teste-jogador-a'),A),/Vínculo/)});
test('CAS e revisão imutável sem gravação em falha',()=>{const x=env();context(x);save(x);const f=ficha(x);f.nome='Ficha revisada';save(x,f,1);assert.throws(()=>save(x,f,1),/Revisão/);assert.throws(()=>x.op.executar(x.pa,A,1,{tipo:'ficha'}),/geração/);const a=state(x).fichas[0];assert.equal(a.revisoes.length,2);assert.equal(a.revisoes[0].ficha.nome,'Ficha fictícia');assert.equal(a.revisoes[1].ficha.nome,'Ficha revisada')});
test('mudança de catálogo preserva histórico e bloqueia nova escrita no contexto anterior',()=>{const x=env();context(x);rule(x);save(x);session(x);include(x,{id:'ficha',revisao:1});revise(x);assert.equal(state(x).contextos[0].desatualizado,true);assert.equal(state(x).fichas[0].revisoes[0].meta.geracao_catalogo,1);assert.throws(()=>act(x,'start'),/Catálogo/);assert.throws(()=>save(x,ficha(x),1),/Catálogo/);context(x,'ctx-novo');assert.equal(state(x).contextos.length,2);assert.equal(state(x).contextos[1].regras.length,0);const f=ficha(x);f.entidades=[ref(x.biblioteca.catalogoCriacao(),'m06')];save(x,f,1,'ctx-novo');assert.equal(state(x).fichas[0].revisoes[1].meta.geracao_catalogo,2)});
test('sessão em andamento termina no snapshot fixado, sem reinício obsoleto',()=>{const x=env();context(x);session(x);include(x);act(x,'start');revise(x);act(x,'next');act(x,'end');assert.throws(()=>act(x,'start'),/Catálogo/);assert.equal(state(x).sessoes[0].meta.geracao_catalogo,1)});
test('nova revisão de Regra da Casa impede transferência e início obsoletos',()=>{const x=env();context(x);rule(x);save(x);session(x);include(x,{id:'ficha',revisao:1});send(x,{tipo:'regra',contexto:'ctx',acao:{tipo:'desativar',geracao:2,id:'regra',revisao:1}});assert.throws(()=>act(x,'start'),/Regras da Casa/);assert.throws(()=>include(x,{id:'ficha',revisao:1}),/Regras da Casa/);assert.equal(state(x).sessoes[0].regras.regras.length,1);assert.equal(state(x).contextos[0].meta.geracao_regras,3)});
test('carga arbitrária, efeitos e promoção bloqueados',()=>{const x=env();assert.throws(()=>send(x,{tipo:'contexto',id:'ctx',escopo:x.e,catalogo:x.c}),/Campos/);context(x);assert.throws(()=>save(x,{...ficha(x),homologado:true}));session(x);include(x);assert.throws(()=>act(x,'damage'),/bloqueada/);assert.throws(()=>send(x,{tipo:'importar'}),/bloqueada/);assert.equal(state(x).homologado,false)});
test('adulteração de arquivo detectada sem reparo silencioso',()=>{const x=env();context(x);const path=join(x.path,'operacao.json'),v=JSON.parse(readFileSync(path));v.eventos[0].cmd.id='adulterado';writeFileSync(path,JSON.stringify(v));assert.throws(()=>abrirOperacao(x.path,{biblioteca:x.biblioteca,S,E}),/Integridade/)});

const reconc=(x,over={})=>({tipo:'reconciliar',sessao:'combate',combatente:1,revisao_esperada:1,geracao_previa:state(x).geracao,confirmado:true,...over});
test('reconciliação explícita cria revisão imutável com PV, saldo, inclusão e retirada de marcadores',()=>{
 const x=env();context(x);const f=ficha(x);f.atributos=[{id:'mesa-iniciativa',nome:'Iniciativa de mesa',valor:'7',origem:'informado'},{id:'mesa-ca-informada',nome:'CA de mesa',valor:'12',origem:'informado'}];
 f.recursos=[{id:'r1',nome:'Contador',atual:2,maximo:4,origem:'informado'}];
 f.marcadores=[{id:'m1',nome:'Condição fictícia',tipo:'condicao',descricao:'Nota',origem:'informado'}];
 save(x,f);session(x);include(x,{id:'ficha',revisao:1});
 assert.throws(()=>send(x,reconc(x)),/Encerre/);act(x,'start');assert.throws(()=>send(x,reconc(x)),/Encerre/);
 const a=acao=>send(x,{tipo:'acao',sessao:'combate',acao});
 a({type:'pv_informado',id:1,valor:8});a({type:'recurso_informado',id:1,recurso:'r1',esperado:2,valor:0});a({type:'retirar_marcador',id:1,marcador_id:'m1'});a({type:'marcador_informado',id:1,marcador:{id:'m2',nome:'Efeito fictício',tipo:'efeito',descricao:'Adjudicado'}});
 act(x,'end');const old=state(x),p=old.sessoes[0].previas_reconciliacao[0];assert.equal(p.alteracoes.length,5);assert.equal(p.geracao,old.geracao);
 assert.throws(()=>send(x,reconc(x,{confirmado:false})),/Confirmação/);assert.throws(()=>send(x,reconc(x,{geracao_previa:p.geracao-1})),/Prévia/);assert.throws(()=>send(x,reconc(x,{revisao_esperada:2})),/Revisão/);assert.throws(()=>send(x,reconc(x,{ficha:f})),/Campos/);assert.throws(()=>send(x,reconc(x),x.pa),/Vínculo/);assert.deepEqual(state(x),old);
 send(x,reconc(x));const d=state(x),b=d.sessoes[0],rs=d.fichas[0].revisoes;
 assert.equal(rs.length,2);assert.deepEqual(rs[0].ficha,f);assert.deepEqual(rs[1].ficha,{...f,atributos:[...f.atributos,{id:'mesa-pv-total',nome:'PV total de mesa',valor:'20',origem:'informado'},{id:'mesa-pv-atual',nome:'PV atual de mesa',valor:'8',origem:'informado'}],recursos:[{...f.recursos[0],atual:0}],marcadores:[{id:'m2',nome:'Efeito fictício',tipo:'efeito',descricao:'Adjudicado',origem:'informado'}]});
 assert.deepEqual(b.estado,old.sessoes[0].estado);assert.deepEqual(b.transferencias,old.sessoes[0].transferencias);
 assert.deepEqual(b.reconciliacoes,[{combatente:1,ficha:'ficha',revisao_origem:1,revisao_resultante:2}]);assert.throws(()=>send(x,reconc(x)),/já reconciliado/);assert.throws(()=>act(x,'undo'),/Sessão reconciliada/);assert.throws(()=>act(x,'start'),/Sessão reconciliada/);
 const op=abrirOperacao(x.path,{biblioteca:x.biblioteca,S,E});assert.deepEqual(op.consultarEstado(op.sessaoFixture('teste-mestre'),A),d);
});
test('reconciliação recusa ficha concorrente, vínculo duplicado, sessão reaberta e catálogo obsoleto',()=>{
 const x=env();context(x);save(x);session(x);include(x,{id:'ficha',revisao:1});act(x,'start');act(x,'end');const p=state(x).sessoes[0].previas_reconciliacao[0];
 act(x,'undo');assert.throws(()=>send(x,reconc(x)),/Encerre/);act(x,'end');assert.throws(()=>send(x,reconc(x,{geracao_previa:p.geracao})),/Prévia/);
 save(x,{...ficha(x),nome:'Edição concorrente'},1);assert.throws(()=>send(x,reconc(x)),/Revisão/);assert.equal(state(x).fichas[0].revisoes.length,2);
 const y=env();context(y);save(y);session(y);include(y,{id:'ficha',revisao:1});const old=state(y);assert.throws(()=>include(y,{id:'ficha',revisao:1}),/duplicada/);assert.deepEqual(state(y),old);
 // Reproduzir um histórico legado que continha duplicidade: leitura permanece possível, reconciliação continua negada.
 const path=join(y.path,'operacao.json'),legacy=JSON.parse(readFileSync(path,'utf8'));legacy.eventos.push(structuredClone(legacy.eventos.at(-1)));legacy.sha256=createHash('sha256').update(JSON.stringify(legacy.eventos)).digest('hex');writeFileSync(path,JSON.stringify(legacy));
 assert.equal(state(y).sessoes[0].transferencias.length,2);act(y,'start');act(y,'end');assert.throws(()=>send(y,reconc(y)),/mais de um/);
 const z=env();context(z);save(z);session(z);include(z,{id:'ficha',revisao:1});act(z,'start');act(z,'end');revise(z);assert.throws(()=>send(z,reconc(z)),/Catálogo/);
});

test('reconciliação sem alterações não grava, e revogação ou regras revisadas impedem a escrita',()=>{
 const x=env();context(x);const f=ficha(x);f.atributos=[{id:'mesa-pv-total',nome:'PV total de mesa',valor:'20',origem:'informado'},{id:'mesa-pv-atual',nome:'PV atual de mesa',valor:'13',origem:'informado'}];
 save(x,f);session(x);include(x,{id:'ficha',revisao:1});act(x,'start');act(x,'end');const d=state(x);assert.throws(()=>send(x,reconc(x)),/Nenhuma alteração/);assert.deepEqual(state(x),d);
 send(x,{tipo:'revogar',uid:'teste-jogador-a'});assert.throws(()=>send(x,reconc(x)),/Vínculo/);
 const y=env();context(y);save(y);session(y);include(y,{id:'ficha',revisao:1});act(y,'start');act(y,'end');rule(y);assert.throws(()=>send(y,reconc(y)),/Regras da Casa/);
});

test('oráculo independente de contagem manual: conservação, limites, recuperação, desfazer e reconciliação',()=>{
 const x=env();context(x);const f=ficha(x);f.recursos=[{id:'r',nome:'Contador fictício',atual:3,maximo:5,origem:'informado'}];save(x,f);session(x);include(x,{id:'ficha',revisao:1});act(x,'start');
 const a=acao=>send(x,{tipo:'acao',sessao:'combate',acao}),saldo=()=>{const u=state(x).sessoes[0].resumo.combatentes[0];return (u.recursos_combate??u.recursos_ficha)[0].atual};
 const rejeitar=acao=>{const before=state(x);assert.throws(()=>a(acao));assert.deepEqual(state(x),before)};
 assert.equal(saldo(),3);
 for(const [esperado,valor] of [[3,0],[0,5],[5,2]]){
  a({type:'recurso_informado',id:1,recurso:'r',esperado,valor});assert.equal(saldo(),valor);
 }
 for(const valor of [-1,6,2,1.5])rejeitar({type:'recurso_informado',id:1,recurso:'r',esperado:2,valor});
 rejeitar({type:'recurso_informado',id:1,recurso:'r',esperado:3,valor:1});
 a({type:'desfazer_recurso',id:1});assert.equal(saldo(),5);
 a({type:'desfazer_recurso',id:1});assert.equal(saldo(),0);
 a({type:'recuperar_recurso_informado',id:1,recurso:'r',esperado:0,quantidade:4,motivo:'Oráculo manual'});assert.equal(saldo(),4);
 rejeitar({type:'recuperar_recurso_informado',id:1,recurso:'r',esperado:4,quantidade:2,motivo:'Excede capacidade'});
 assert.equal(state(x).fichas[0].revisoes[0].ficha.recursos[0].atual,3);
 act(x,'end');send(x,reconc(x));const revisoes=state(x).fichas[0].revisoes;assert.equal(revisoes[0].ficha.recursos[0].atual,3);assert.equal(revisoes[1].ficha.recursos[0].atual,4);
});

test('oráculo independente de PV informado: limites, isolamento da revisão e reconciliação',()=>{
 const x=env();context(x);const f=ficha(x);save(x,f);session(x);include(x,{id:'ficha',revisao:1});act(x,'start');
 const a=valor=>send(x,{tipo:'acao',sessao:'combate',acao:{type:'pv_informado',id:1,valor}});
 const pv=()=>state(x).sessoes[0].resumo.combatentes[0].pv_atual;
 assert.equal(pv(),13);
 for(const value of [0,20,7]){a(value);assert.equal(pv(),value)}
 for(const value of [-1,21,1.5]){const before=state(x);assert.throws(()=>a(value));assert.deepEqual(state(x),before)}
 assert.deepEqual(state(x).fichas[0].revisoes[0].ficha,f);
 act(x,'end');send(x,reconc(x));const rs=state(x).fichas[0].revisoes;
 assert.deepEqual(rs[0].ficha,f);assert.deepEqual(rs[1].ficha,{...f,atributos:[...f.atributos,{id:'mesa-pv-total',nome:'PV total de mesa',valor:'20',origem:'informado'},{id:'mesa-pv-atual',nome:'PV atual de mesa',valor:'7',origem:'informado'}]});
});
