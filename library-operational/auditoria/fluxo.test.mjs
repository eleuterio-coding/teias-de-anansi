// Auditoria integrada: testes de garantias e caracterização explícita de limites.
// Não representa homologação de conteúdo, segurança de produção ou aceitação de lacunas.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {S} from '../../extractor-pinned/organizador-combate/src/schema.js';
import {E} from '../../extractor-pinned/organizador-combate/src/engine.js';
import {canonico,revisao,validarPacote} from '../../contrato-livros/validar.mjs';
import {abrirBiblioteca} from '../livros/store.mjs';
import {pacoteCombate} from '../combate/fixture.mjs';
import {criarOrganizador} from '../combate/core.mjs';
import {novaFicha,validarFicha,entidadesDisponiveis,escopos} from '../personagens/core.mjs';
import {novo,alterar,vinculoConsultivo,consultar} from '../casa/core.mjs';
const root=mkdtempSync(join(tmpdir(),'auditoria-hub-')),fixture=join(root,'fixture');
const run=spawnSync('python3',['extractor-pinned/contrato-livros/gerar_fixture.py',fixture],{encoding:'utf8'});assert.equal(run.status,0,run.stderr);
const raw=readFileSync(join(fixture,'pacote.json')),p=JSON.parse(raw),docs=new Map(p.fontes.map(f=>[f.id,readFileSync(join(fixture,f.id+'.bin'))]));
const bytes=pacoteCombate(raw),pkg=JSON.parse(bytes);
let seq=0;
function ambiente(){const dir=join(root,'db-'+(++seq)),db=abrirBiblioteca(dir,{criar:true});db.registrar(bytes,docs,0);const c=abrirBiblioteca(dir).catalogoCriacao(),e=escopos(c).find(x=>x.edicao==='2024');return {db,c,e}}
const api=criarOrganizador(S,E,validarFicha,entidadesDisponiveis,escopos);
const ref=(c,m)=>{const i=c.itens.find(x=>x.modulo===m&&x.edicao==='2024');return {id:i.id,revisao:i.revisao}};
const base=()=>({origem:'manual',nome:'Combatente fictício',papel:'Inimigo',criatura:null,tamanho:'',deslocamento:'',iniciativa:12,pv_total:20,pv_atual:13,atributos:'',armas:[],equipamentos:[],habilidades:'',condicoes:'',recursos:''});
const esc=e=>({campanha:'teste-campanha-a',...e});
function casa(c,e,r){let s=alterar(novo(),c,{tipo:'cadastrar',geracao:0,id:'regra-teste',escopo:esc(e),dados:{titulo:'Exemplo fictício',texto:'Sem efeito',prioridade:1,alvo:'teste',referencia:r,origem:'fixture_sintetica',aplicada:false}},'dm');return alterar(s,c,{tipo:'ativar',geracao:1,id:'regra-teste',revisao:1},'dm')}
function revisar(db,r){const q=structuredClone(pkg),i=q.itens.find(i=>i.identidade.id===r.id);i.identidade.nome='Revisão fictícia';i.identidade.revisao_sha256=revisao(i);db.registrar(canonico(q),docs,1);return db.catalogoCriacao()}
test.after(()=>rmSync(root,{recursive:true,force:true}));
test('GARANTIA: cadeia Python, contrato, persistência, ficha, combate e contexto consultivo sem efeitos',()=>{const {db,c,e}=ambiente();assert.equal(c.itens.length,7);assert.equal(db.consulta().total,7);const f=novaFicha(e,'Ficha fictícia');f.entidades=[ref(c,'m06')];f.atributos=[{id:'teste',nome:'Valor fictício',valor:'99',origem:'informado'}];const v=validarFicha(f,c);assert.equal(v.completo,false);let s=api.adicionar(api.iniciar(c,e),c,{...base(),origem:'ficha',papel:'Jogador'},f);s=api.adicionar(s,c,{...base(),origem:'criatura',criatura:ref(c,'m08')});const before=structuredClone(s),rule=casa(c,e,ref(c,'m06'));const link=vinculoConsultivo(rule,c,esc(e),e);assert.equal(link.regras.length,1);assert.equal(link.aplicacao_bloqueada,true);assert.deepEqual(s,before);assert.equal(api.resumo(s,c).combatentes.length,2);assert.equal(api.resumo(s,c).bloquear_importacao,true)});
test('GARANTIA: admissão real e promoção continuam negadas em contrato e persistência',()=>{const {db}=ambiente();for(const q of [{...pkg,modo:'diagnostico_livros'},{...pkg,bloquear_importacao:false},{...pkg,homologado:true}]){const b=canonico(q);assert.throws(()=>validarPacote(b,docs));assert.throws(()=>db.registrar(b,docs,1));}assert.equal(db.consulta().geracao,1)});
test('LIMITE DOCUMENTADO: revisão oficial invalida ficha e histórico consultivo; reversão recupera versão anterior',()=>{const {db,c,e}=ambiente(),r=ref(c,'m06'),f=novaFicha(e,'Ficha fictícia');f.entidades=[r];const rules=casa(c,e,r),next=revisar(db,r);assert.throws(()=>validarFicha(f,next),/desatualizada/);assert.throws(()=>consultar(rules,next,esc(e)),/Referência/);db.reverter('biblioteca',2,db.consulta().ultimo_digest);const restored=db.catalogoCriacao();assert.equal(validarFicha(f,restored).completo,false);assert.equal(consultar(rules,restored,esc(e))[0].ativa,true)});
test('LIMITE DOCUMENTADO: combatente já preparado mantém referência antiga após revisão do catálogo',()=>{const {db,c,e}=ambiente(),r=ref(c,'m08');let s=api.adicionar(api.iniciar(c,e),c,{...base(),origem:'criatura',criatura:r});const next=revisar(db,r);assert.notEqual(ref(next,'m08').revisao,r.revisao);assert.equal(api.resumo(s,next).combatentes[0].vinculo.revisao,r.revisao);assert.throws(()=>api.adicionar(api.iniciar(next,e),next,{...base(),origem:'criatura',criatura:r}),/incompatível/);assert.equal(api.resumo(api.acao(s,next,{type:'start'}),next).rodada,1)});
test('LIMITE DOCUMENTADO: contexto por campanha não é vínculo fixado na ficha/sessão',()=>{const {c,e}=ambiente(),f=novaFicha(e,'Ficha fictícia'),s=api.iniciar(c,e),rule=casa(c,e,ref(c,'m06'));assert.equal(vinculoConsultivo(rule,c,esc(e),f.escopo).regras.length,1);assert.equal(vinculoConsultivo(rule,c,{...esc(e),campanha:'teste-campanha-b'},s.escopo).regras.length,0);assert.equal(Object.hasOwn(f.escopo,'campanha'),false);assert.equal(Object.hasOwn(s.escopo,'campanha'),false)});
