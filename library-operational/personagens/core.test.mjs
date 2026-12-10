import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {abrirBiblioteca} from '../livros/store.mjs';
import {canonico,revisao} from '../../contrato-livros/validar.mjs';
import {novaFicha,validarFicha,escopos,entidadesDisponiveis,guardarRascunho,recuperarRascunho,descartarRascunho,lerValoresMesa,registrarValoresMesa,prepararValoresMesa,validarValoresMesa,atributosRC03,registrarEscolhaRC03,lerEscolhaRC03,removerEscolhaRC03,preverDistribuicaoRC03,registrarItemInventario,removerItemInventario,itensInventarioDisponiveis,registrarProgressaoVinculada,entidadesProgressaoDisponiveis,registrarRecurso,removerRecurso} from './core.mjs';
const root=mkdtempSync(join(tmpdir(),'ficha-fixture-')),dest=join(root,'fixture');
const p=spawnSync('python3',['contrato-livros/gerar_fixture.py',dest],{encoding:'utf8'});assert.equal(p.status,0,p.stderr);
const b=readFileSync(join(dest,'pacote.json')),pkg=JSON.parse(b),docs=new Map(pkg.fontes.map(f=>[f.id,readFileSync(join(dest,f.id+'.bin'))]));
const s=abrirBiblioteca(join(root,'store'),{criar:true});s.registrar(b,docs,0);const c=s.catalogoCriacao();
const scope=escopos(c).find(x=>x.edicao==='2024'),available=entidadesDisponiveis(c,scope),link=i=>({id:i.id,revisao:i.revisao});
const base=()=>novaFicha(scope,'Ficha fictícia');
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test.after(()=>rmSync(root,{recursive:true,force:true}));
test('catálogo recuperado com três escopos e referências por revisão',()=>{assert.equal(c.itens.length,4);assert.equal(escopos(c).length,3);assert.equal(available.length,2);const f=base();f.entidades=available.map(link);const r=validarFicha(f,c);assert.equal(r.entidades.length,2);assert.equal(r.completo,false);assert.equal(r.homologado,false)});
test('outro sistema e edição preservados, nunca misturados',()=>{for(const i of c.itens.filter(i=>i.edicao!=='2024')){const f=base();f.entidades=[link(i)];assert.throws(()=>validarFicha(f,c),/outro sistema/)}const q=escopos(c).find(x=>x.sistema==='sistema-ficticio');assert.equal(validarFicha(novaFicha(q,'Outro teste'),c).valido_estruturalmente,true)});
test('duplicata e revisão obsoleta rejeitadas',()=>{const f=base(),a=link(available[0]);f.entidades=[a,a];assert.throws(()=>validarFicha(f,c),/duplicada/);f.entidades=[{...a,revisao:'0'.repeat(64)}];assert.throws(()=>validarFicha(f,c),/desatualizada/)});
test('relações documentais preservadas sem inferir escolha obrigatória',()=>{const f=base(),i=available.find(i=>i.relacoes.length);f.entidades=[link(i)];const r=validarFicha(f,c);assert.equal(r.entidades[0].dependencias.length,2);assert.equal(r.entidades[0].dependencias[0].alvo_selecionado,false);assert.ok(r.pendencias.some(p=>p.includes('Referência documental pendente')))});
test('atributos manuais sem regras ou cálculo',()=>{const f=base();f.atributos=[{id:'a',nome:'Medida fictícia',valor:'texto ou 999',origem:'informado'}];assert.equal(validarFicha(f,c).atributos[0].valor,'texto ou 999');f.atributos[0].origem='calculado';assert.throws(()=>validarFicha(f,c),/calculados/)});
test('escolhas declaradas e respostas inválidas',()=>{const f=base();f.escolhas=[{id:'e',nome:'Opção de teste',opcoes:['A','B'],selecionada:null,origem:'informado'}];assert.ok(validarFicha(f,c).pendencias.some(p=>p.includes('Escolha não preenchida')));f.escolhas[0].selecionada='B';assert.equal(validarFicha(f,c).escolhas[0].selecionada,'B');f.escolhas[0].selecionada='C';assert.throws(()=>validarFicha(f,c),/fora das opções/)});
test('progressão é anotação manual, sem concessões',()=>{const f=base();f.progressao=[{id:'p',nome:'Marco fictício',patamar:'etapa azul',notas:'Sem efeito',origem:'informado'}];assert.equal(validarFicha(f,c).progressao[0].patamar,'etapa azul');f.progressao[0].origem='automatico';assert.throws(()=>validarFicha(f,c),/automática/)});
test('Regras da Casa não aplicam efeitos nem alteram dados',()=>{const f=base();f.regras_da_casa=[{id:'r',nome:'Nota',texto:'Fictícia',aplicada:false}];const r=validarFicha(f,c);assert.equal(r.regras_da_casa[0].aplicada,false);assert.deepEqual(r.atributos,[]);f.regras_da_casa[0].aplicada=true;assert.throws(()=>validarFicha(f,c),/bloqueada/)});
test('salvar, recuperar, descartar e adulteração de rascunho',()=>{const f=base(),m=storage();guardarRascunho(m,f,c);assert.deepEqual(recuperarRascunho(m,c),f);m.setItem('hub-ficha-fixture-v1',JSON.stringify({...f,homologado:true}));assert.throws(()=>recuperarRascunho(m,c),/escopo/);descartarRascunho(m);assert.equal(recuperarRascunho(m,c),null)});
test('mudança de revisão na Biblioteca invalida rascunho antigo, sem substituição silenciosa',()=>{const f=base(),m=storage();f.entidades=[link(available[0])];guardarRascunho(m,f,c);const q=structuredClone(pkg),i=q.itens.find(i=>i.identidade.id===available[0].id);i.identidade.nome='Revisão fictícia';i.identidade.revisao_sha256=revisao(i);s.registrar(canonico(q),docs,1);assert.throws(()=>recuperarRascunho(m,s.catalogoCriacao()),/desatualizada/)});
test('flags, campos de execução e catálogo não sintético bloqueados',()=>{for(const f of [{...base(),bloquear_importacao:false},{...base(),calculo:'arbitrário'}])assert.throws(()=>validarFicha(f,c));assert.throws(()=>validarFicha(base(),{...c,modo:'diagnostico_livros'}))});

const mesa={iniciativa:'-2',pv_total:'20',pv_atual:'13'};
test('valores adjudicados: gravação explícita, sem modificar original ou homologar',()=>{
 const f=base(),b=structuredClone(f),n=registrarValoresMesa(f,c,mesa);
 assert.deepEqual(f,b);assert.deepEqual(lerValoresMesa(n),mesa);assert.deepEqual(prepararValoresMesa(n,c),mesa);
 assert.equal(n.homologado,false);assert.equal(n.bloquear_importacao,true);
 assert.ok(n.atributos.every(a=>a.origem==='informado'));
 const atualizado=registrarValoresMesa(n,c,{...mesa,pv_atual:'0'});
 assert.equal(atualizado.atributos.length,3);assert.equal(prepararValoresMesa(atualizado,c).pv_atual,'0');
});
test('valores adjudicados: ausência, limites, tipo, campos extras e PV incoerentes bloqueados',()=>{
 assert.throws(()=>prepararValoresMesa(base(),c));
 for(const v of [{...mesa,iniciativa:''},{...mesa,iniciativa:'1000'},{...mesa,iniciativa:'1.5'},{...mesa,iniciativa:true},{...mesa,pv_total:'0'},{...mesa,pv_atual:'21'},{...mesa,pv_atual:'-1'},{...mesa,pv_total:'1000000'},{...mesa,ca:'10'}])assert.throws(()=>validarValoresMesa(v));
 assert.deepEqual(validarValoresMesa({iniciativa:'-999',pv_total:'999999',pv_atual:'999999'}),{iniciativa:'-999',pv_total:'999999',pv_atual:'999999'});
});
test('valores adjudicados não contornam bloqueios de catálogo, revisão ou anotações',()=>{
 const f=registrarValoresMesa(base(),c,mesa);
 assert.throws(()=>prepararValoresMesa({...f,homologado:true},c));
 assert.throws(()=>prepararValoresMesa(f,{...c,modo:'diagnostico_livros'}));
 assert.throws(()=>prepararValoresMesa({...f,entidades:[{id:available[0].id,revisao:'0'.repeat(64)}]},c));
 assert.throws(()=>prepararValoresMesa({...f,regras_da_casa:[{id:'r',nome:'Nota',texto:'Fictícia',aplicada:false}]},c));
});

test('RC03: 30 escolhas ordenadas distintas, sem modificar atributos nem aplicar regra',()=>{
 let count=0;const f=base(),original=structuredClone(f);
 for(const a of atributosRC03)for(const b of atributosRC03)if(a!==b){
  const n=registrarEscolhaRC03(f,c,{mais2:a,mais1:b});
  assert.deepEqual(lerEscolhaRC03(n),{mais2:a,mais1:b});assert.deepEqual(n.atributos,f.atributos);assert.equal(n.homologado,false);assert.equal(n.bloquear_importacao,true);
  assert.deepEqual(removerEscolhaRC03(n,c),f);count++;
 }assert.equal(count,30);assert.deepEqual(f,original);
});
test('RC03: rejeita mesmo atributo, escolha extra, perfil alheio e adulteração persistida',()=>{
 const f=base();for(const v of [{mais2:'Força',mais1:'Força'},{mais2:'Força',mais1:'Fictício'},{mais2:'Força',mais1:'Destreza',mais3:'Carisma'}])assert.throws(()=>registrarEscolhaRC03(f,c,v));
 const outro=novaFicha(escopos(c).find(x=>x.edicao==='2014'),'Outra edição');assert.throws(()=>registrarEscolhaRC03(outro,c,{mais2:'Força',mais1:'Destreza'}));
 const n=registrarEscolhaRC03(f,c,{mais2:'Força',mais1:'Destreza'}),m=storage();guardarRascunho(m,n,c);assert.deepEqual(recuperarRascunho(m,c),n);
 for(const bad of [n.escolhas.slice(0,1),n.escolhas.map(e=>({...e,selecionada:'Força'})),n.escolhas.map(e=>({...e,opcoes:['Força','Destreza']}))])assert.throws(()=>validarFicha({...n,escolhas:bad},c));
});

test('CA manual opcional: preserva fichas antigas, aceita zero, rejeita valores inválidos e remove explicitamente',()=>{
 const f=registrarValoresMesa(base(),c,mesa),n=registrarValoresMesa(f,c,{...mesa,ca_informada:'017'});
 assert.deepEqual(lerValoresMesa(f),mesa);assert.equal(prepararValoresMesa(n,c).ca_informada,'17');
 assert.equal(prepararValoresMesa(registrarValoresMesa(n,c,{...mesa,ca_informada:'0'}),c).ca_informada,'0');
 assert.equal(prepararValoresMesa(registrarValoresMesa(n,c,mesa),c).ca_informada,'17');
 assert.deepEqual(registrarValoresMesa(n,c,{...mesa,ca_informada:''}),f);
 for(const v of ['1.5','1000000','-1000000',true,null])assert.throws(()=>registrarValoresMesa(f,c,{...mesa,ca_informada:v}));
 const bad=structuredClone(n);bad.atributos.find(a=>a.id==='mesa-ca-informada').valor='inválido';assert.throws(()=>validarFicha(bad,c),/CA de mesa/);
 assert.equal(n.homologado,false);assert.equal(n.bloquear_importacao,true);
});

test('RC03: prévia aritmética usa bases explícitas, não altera ficha nem acumula efeitos',()=>{
 const f=base();
 for(const a of atributosRC03)for(const b of atributosRC03)if(a!==b){
  const n=registrarEscolhaRC03(f,c,{mais2:a,mais1:b}),original=structuredClone(n);
  const esperado=[{atributo:a,base:10,bonus:2,total:12},{atributo:b,base:8,bonus:1,total:9}];
  assert.deepEqual(preverDistribuicaoRC03(n,c,{mais2:'10',mais1:'8'}),esperado);
  assert.deepEqual(preverDistribuicaoRC03(n,c,{mais2:'10',mais1:'8'}),esperado);
  assert.deepEqual(n,original);assert.deepEqual(n.atributos,[]);assert.equal(n.homologado,false);assert.equal(n.bloquear_importacao,true);
 }
 assert.throws(()=>preverDistribuicaoRC03(f,c,{mais2:'10',mais1:'8'}),/Registre/);
 const n=registrarEscolhaRC03(f,c,{mais2:'Força',mais1:'Destreza'});
 for(const bases of [{mais2:'',mais1:'8'},{mais2:'1.5',mais1:'8'},{mais2:10,mais1:'8'},{mais2:'1000000',mais1:'8'},{mais2:'10',mais1:'8',mais3:'6'}])assert.throws(()=>preverDistribuicaoRC03(n,c,bases));
 assert.throws(()=>preverDistribuicaoRC03({...n,homologado:true},c,{mais2:'10',mais1:'8'}));
});

test('inventário manual: adicionar, alterar, guardar e remover sem modificar ficha anterior',()=>{
 const f=base(),item={id:'item-a',nome:'Objeto fictício',quantidade:'2',referencia:null};
 const n=registrarItemInventario(f,c,item);
 assert.equal(Object.hasOwn(f,'inventario'),false);assert.equal(validarFicha(n,c).inventario[0].quantidade,2);assert.equal(validarFicha(n,c).inventario[0].fonte,null);
 const v=registrarItemInventario(n,c,{...item,quantidade:'4'});assert.equal(v.inventario.length,1);assert.equal(v.inventario[0].quantidade,4);assert.equal(n.inventario[0].quantidade,2);
 const m=storage();guardarRascunho(m,v,c);assert.deepEqual(recuperarRascunho(m,c),v);
 assert.deepEqual(removerItemInventario(v,c,'item-a'),f);assert.equal(v.homologado,false);assert.equal(v.bloquear_importacao,true);
});
test('inventário rejeita quantidade, campos extras, origem automática, referência e edição inválidas',()=>{
 const f=base(),item={id:'item-a',nome:'Objeto fictício',quantidade:'2',referencia:null};
 for(const q of ['0','-1','1.5','1000000','',2])assert.throws(()=>registrarItemInventario(f,c,{...item,quantidade:q}));
 for(const extra of [{efeito:true},{origem:'automatico'}])assert.throws(()=>registrarItemInventario(f,c,{...item,...extra}));
 assert.throws(()=>registrarItemInventario(f,c,{...item,referencia:link(available[0])}),/módulo incompatível/);
 const n=registrarItemInventario(f,c,item);
 for(const bad of [{...n.inventario[0],quantidade:0},{...n.inventario[0],origem:'automatico'},{...n.inventario[0],efeito:'aplicado'}])assert.throws(()=>validarFicha({...n,inventario:[bad]},c));
 assert.throws(()=>validarFicha({...n,inventario:[n.inventario[0],n.inventario[0]]},c),/duplicada/);
 const outro=novaFicha(escopos(c).find(x=>x.edicao==='2014'),'Outra edição');
 assert.throws(()=>registrarItemInventario(outro,c,{...item,referencia:link(available[0])}));
 assert.equal(itensInventarioDisponiveis(c,scope).length,0);
});

test('progressão vinculada registra referência e patamar informado, sem concessão',()=>{
 const f=base(),i=available.find(i=>i.modulo==='m06');
 assert.ok(i);assert.ok(entidadesProgressaoDisponiveis(c,scope).some(v=>v.id===i.id));
 const v={id:'p-vinc',patamar:'3 informado',notas:'Registro fictício',referencia:link(i)};
 const n=registrarProgressaoVinculada(f,c,v),res=validarFicha(n,c);
 assert.deepEqual(f.progressao,[]);assert.equal(res.progressao[0].nome,i.nome);assert.equal(res.progressao[0].fonte.revisao,i.revisao);assert.equal(res.progressao[0].origem,'informado');
 assert.deepEqual(n.entidades,[]);assert.deepEqual(n.atributos,[]);assert.equal(res.completo,false);assert.equal(res.homologado,false);
 assert.throws(()=>registrarProgressaoVinculada(n,c,v),/duplicada/);
 assert.throws(()=>registrarProgressaoVinculada(f,c,{...v,referencia:{...link(i),revisao:'0'.repeat(64)}}),/desatualizada/);
 assert.throws(()=>registrarProgressaoVinculada(f,c,{...v,beneficio:true}));
 assert.throws(()=>validarFicha({...n,progressao:[{...n.progressao[0],nome:'Forjado'}]},c),/diverge/);
 assert.throws(()=>validarFicha({...n,progressao:[{...n.progressao[0],origem:'automatico'}]},c),/automática/);
 const outra=novaFicha(escopos(c).find(x=>x.edicao==='2014'),'Outra edição');assert.throws(()=>registrarProgressaoVinculada(outra,c,v),/outro escopo/);
 const m=storage();guardarRascunho(m,n,c);assert.deepEqual(recuperarRascunho(m,c),n);
});

test('recursos manuais: saldo zero, edição, persistência e remoção preservam ficha antiga',()=>{
 const f=base(),v={id:'recurso-a',nome:'Contador fictício',atual:'0',maximo:'3'};
 const n=registrarRecurso(f,c,v);
 assert.equal(Object.hasOwn(f,'recursos'),false);
 assert.deepEqual(validarFicha(n,c).recursos,[{id:v.id,nome:v.nome,atual:0,maximo:3,origem:'informado'}]);
 const z=registrarRecurso(n,c,{...v,atual:'2',maximo:'2'});
 assert.equal(z.recursos.length,1);assert.equal(z.recursos[0].atual,2);assert.equal(n.recursos[0].atual,0);
 assert.equal(registrarRecurso(f,c,{...v,maximo:'0'}).recursos[0].maximo,0);
 const m=storage();guardarRascunho(m,z,c);assert.deepEqual(recuperarRascunho(m,c),z);
 assert.deepEqual(removerRecurso(z,c,v.id),f);assert.throws(()=>removerRecurso(f,c,v.id),/ausente/);
 assert.deepEqual(z.atributos,[]);assert.deepEqual(z.progressao,[]);assert.equal(z.homologado,false);assert.equal(z.bloquear_importacao,true);
});
test('recursos rejeitam saldo acima da capacidade, campos extras, origem automática e duplicata',()=>{
 const f=base(),v={id:'recurso-a',nome:'Contador fictício',atual:'2',maximo:'3'};
 for(const bad of [{atual:'4'},{atual:'-1'},{atual:'1.5'},{atual:2},{maximo:''},{maximo:'1000000'},{maximo:'-1'},{origem:'automatico'},{descanso:true}])assert.throws(()=>registrarRecurso(f,c,{...v,...bad}));
 const n=registrarRecurso(f,c,v),r=n.recursos[0];
 for(const bad of [{atual:4},{atual:'2'},{maximo:-1},{origem:'automatico'},{efeito:true}])assert.throws(()=>validarFicha({...n,recursos:[{...r,...bad}]},c));
 assert.throws(()=>validarFicha({...n,recursos:[r,r]},c),/duplicada/);
 assert.throws(()=>validarFicha({...n,recursos:Array.from({length:101},(_,i)=>({...r,id:'r'+i}))},c),/Lista inválida/);
});
